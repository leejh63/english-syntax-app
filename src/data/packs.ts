import { parsePackText, parseVocabText, toRaw } from '../core/index.ts'
import type { AppDb, FileRecord, SourceRecord } from './db.ts'
import { planImport, sourceViews } from './plan.ts'
import type { FileReport, SourceView } from './plan.ts'

/** 문장 저장소에서 받은 문장과 단어장의 출처. */
const GITHUB: Omit<SourceRecord, 'files'> = { id: 'github', kind: 'github', name: 'GitHub' }

/** 받은 시각과 변경 식별값. */
interface Received {
  at: number
  sha: string
}

/** 문장 저장소에서 받아 둔 파일. */
export async function storedFiles(db: AppDb): Promise<FileRecord[]> {
  return (await db.get('sources', GITHUB.id))?.files ?? []
}

/** 받은 파일을 출처의 파일 목록에 적는다. 같은 파일이 있으면 바꾼다. */
const withFile = (files: FileRecord[], file: FileRecord): SourceRecord => ({ ...GITHUB, files: [...files.filter((f) => f.path !== file.path), file] })

/**
 * 문장 저장소에서 받은 문장 파일 하나의 내용을 읽어 저장한다. 같은 id의 문장이 이미 있으면 이번 것으로 바꾼다.
 * 진도는 문장 id에 묶여 있으므로 건드리지 않는다.
 */
export async function importFile(db: AppDb, file: string, text: string, meta: Received): Promise<FileReport> {
  const loaded = parsePackText(text)
  const tx = db.transaction(['sources', 'items', 'pending'], 'readwrite')
  const sources = tx.objectStore('sources')
  const items = tx.objectStore('items')
  const pending = tx.objectStore('pending')
  const inFile = (recs: { id: string; file: string }[]) => recs.filter((r) => r.file === file).map((r) => r.id)
  const owned = [...inFile(await items.index('sourceId').getAll(GITHUB.id)), ...inFile(await pending.index('sourceId').getAll(GITHUB.id))]
  const plan = planImport(file, loaded, new Set(await items.getAllKeys()), owned)
  if (plan.store) {
    for (const id of plan.remove) {
      await items.delete(id)
      await pending.delete(id)
    }
    // 한 id는 풀이 목록과 주석 대기 가운데 한 곳에만 둔다.
    for (const [line, it] of loaded.items.entries()) {
      await items.put({ id: it.id, sourceId: GITHUB.id, file, line, level: it.level, raw: toRaw(it) })
      await pending.delete(it.id)
    }
    for (const p of loaded.pending) {
      await pending.put({ id: p.id, sourceId: GITHUB.id, file, line: p.at, level: p.level, text: p.text })
      await items.delete(p.id)
    }
    await sources.put(withFile((await sources.get(GITHUB.id))?.files ?? [], { path: file, skipped: loaded.skipped.length, ...meta }))
  }
  await tx.done
  return plan.report
}

/** 문장 저장소에서 받은 단어장 파일 하나의 내용을 읽어 저장한다. 같은 id의 항목이 이미 있으면 이번 것으로 바꾼다. */
export async function importVocabFile(db: AppDb, file: string, text: string, meta: Received): Promise<FileReport> {
  const loaded = parseVocabText(text)
  const tx = db.transaction(['sources', 'vocab'], 'readwrite')
  const sources = tx.objectStore('sources')
  const vocab = tx.objectStore('vocab')
  const plan = planImport(
    file,
    { items: loaded.entries, pending: [], skipped: loaded.skipped, unit: loaded.unit },
    new Set(await vocab.getAllKeys()),
    await vocab.index('file').getAllKeys(file),
  )
  if (plan.store) {
    for (const id of plan.remove) await vocab.delete(id)
    for (const [line, e] of loaded.entries.entries()) await vocab.put({ id: e.id, file, line, level: e.level, raw: e })
    await sources.put(withFile((await sources.get(GITHUB.id))?.files ?? [], { path: file, skipped: loaded.skipped.length, ...meta }))
  }
  await tx.done
  return plan.report
}

/** 문장 저장소에서 사라진 파일의 문장과 단어장 항목을 지운다. 진도 기록은 남긴다. */
export async function removeFile(db: AppDb, file: string): Promise<void> {
  const tx = db.transaction(['sources', 'items', 'pending', 'vocab'], 'readwrite')
  const sources = tx.objectStore('sources')
  const items = tx.objectStore('items')
  const pending = tx.objectStore('pending')
  const vocab = tx.objectStore('vocab')
  for (const r of await items.index('sourceId').getAll(GITHUB.id)) if (r.file === file) await items.delete(r.id)
  for (const r of await pending.index('sourceId').getAll(GITHUB.id)) if (r.file === file) await pending.delete(r.id)
  for (const id of await vocab.index('file').getAllKeys(file)) await vocab.delete(id)
  const left = ((await sources.get(GITHUB.id))?.files ?? []).filter((f) => f.path !== file)
  if (left.length) await sources.put({ ...GITHUB, files: left })
  else await sources.delete(GITHUB.id)
  await tx.done
}

export async function listSources(db: AppDb): Promise<SourceView[]> {
  const [sources, items, pending, vocab] = await Promise.all([db.getAll('sources'), db.getAll('items'), db.getAll('pending'), db.getAll('vocab')])
  return sourceViews(
    sources,
    items,
    pending,
    vocab.map((v) => ({ sourceId: GITHUB.id, file: v.file })),
  )
}
