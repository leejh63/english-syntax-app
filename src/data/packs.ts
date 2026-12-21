import { parsePackText, toRaw } from '../core/index.ts'
import type { AppDb, FileRecord, SourceRecord } from './db.ts'
import { planImport, sourceViews } from './plan.ts'
import type { FileReport, SourceView } from './plan.ts'

/** 문장 저장소에서 받은 문장의 출처. */
const GITHUB: Omit<SourceRecord, 'files'> = { id: 'github', kind: 'github', name: 'GitHub' }

/** 문장 저장소에서 받아 둔 파일. */
export async function storedFiles(db: AppDb): Promise<FileRecord[]> {
  return (await db.get('sources', GITHUB.id))?.files ?? []
}

/**
 * 문장 저장소에서 받은 파일 하나의 내용을 읽어 저장한다. 같은 id의 문장이 이미 있으면 이번 것으로 바꾼다.
 * 진도는 문장 id에 묶여 있으므로 건드리지 않는다.
 * @param meta 받은 시각과 변경 식별값
 */
export async function importFile(db: AppDb, file: string, text: string, meta: { at: number; sha: string }): Promise<FileReport> {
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
    const files = ((await sources.get(GITHUB.id))?.files ?? []).filter((f) => f.path !== file)
    await sources.put({ ...GITHUB, files: [...files, { path: file, skipped: loaded.skipped.length, ...meta }] })
  }
  await tx.done
  return plan.report
}

/** 문장 저장소에서 사라진 파일의 문장을 지운다. 진도 기록은 남긴다. */
export async function removeFile(db: AppDb, file: string): Promise<void> {
  const tx = db.transaction(['sources', 'items', 'pending'], 'readwrite')
  const sources = tx.objectStore('sources')
  const items = tx.objectStore('items')
  const pending = tx.objectStore('pending')
  for (const r of await items.index('sourceId').getAll(GITHUB.id)) if (r.file === file) await items.delete(r.id)
  for (const r of await pending.index('sourceId').getAll(GITHUB.id)) if (r.file === file) await pending.delete(r.id)
  const left = ((await sources.get(GITHUB.id))?.files ?? []).filter((f) => f.path !== file)
  if (left.length) await sources.put({ ...GITHUB, files: left })
  else await sources.delete(GITHUB.id)
  await tx.done
}

export async function listSources(db: AppDb): Promise<SourceView[]> {
  const [sources, items, pending] = await Promise.all([db.getAll('sources'), db.getAll('items'), db.getAll('pending')])
  return sourceViews(sources, items, pending)
}
