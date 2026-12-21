import { parsePackText, toRaw } from '../core/index.ts'
import type { AppDb, SourceRecord } from './db.ts'
import { planImport, sourceViews } from './plan.ts'
import type { FileReport, SourceView } from './plan.ts'

type SourceHead = Omit<SourceRecord, 'files'>

/** 붙여넣기와 파일 열기로 들어온 문장의 출처. */
export const LOCAL: SourceHead = { id: 'local', kind: 'local', name: '붙여넣기와 파일' }
/** GitHub 문장 저장소에서 받은 문장의 출처. */
export const GITHUB: SourceHead = { id: 'github', kind: 'github', name: 'GitHub' }

/**
 * 파일 하나의 내용을 읽어 저장한다. 같은 id의 문장이 이미 있으면 이번 것으로 바꾼다.
 * 진도는 문장 id에 묶여 있으므로 건드리지 않는다.
 * @param meta 가져온 시각과, GitHub에서 받은 파일이면 변경 식별값
 */
export async function importText(db: AppDb, source: SourceHead, file: string, text: string, meta: { at: number; sha?: string }): Promise<FileReport> {
  const loaded = parsePackText(text)
  const tx = db.transaction(['sources', 'items', 'pending'], 'readwrite')
  const sources = tx.objectStore('sources')
  const items = tx.objectStore('items')
  const pending = tx.objectStore('pending')
  const inFile = (recs: { id: string; file: string }[]) => recs.filter((r) => r.file === file).map((r) => r.id)
  const owned = [...inFile(await items.index('sourceId').getAll(source.id)), ...inFile(await pending.index('sourceId').getAll(source.id))]
  const plan = planImport(file, loaded, new Set(await items.getAllKeys()), owned)
  if (plan.store) {
    for (const id of plan.remove) {
      await items.delete(id)
      await pending.delete(id)
    }
    // 한 id는 풀이 목록과 주석 대기 가운데 한 곳에만 둔다.
    for (const [line, it] of loaded.items.entries()) {
      await items.put({ id: it.id, sourceId: source.id, file, line, level: it.level, raw: toRaw(it) })
      await pending.delete(it.id)
    }
    for (const p of loaded.pending) {
      await pending.put({ id: p.id, sourceId: source.id, file, line: p.at, level: p.level, text: p.text })
      await items.delete(p.id)
    }
    const files = ((await sources.get(source.id))?.files ?? []).filter((f) => f.path !== file)
    await sources.put({ ...source, files: [...files, { path: file, skipped: loaded.skipped.length, ...meta }] })
  }
  await tx.done
  return plan.report
}

export async function listSources(db: AppDb): Promise<SourceView[]> {
  const [sources, items, pending] = await Promise.all([db.getAll('sources'), db.getAll('items'), db.getAll('pending')])
  return sourceViews(sources, items, pending)
}

/** 파일 하나에서 들어온 문장을 지운다. file이 없으면 출처 전체를 지운다. 진도 기록은 남긴다. */
export async function removePack(db: AppDb, sourceId: string, file?: string): Promise<void> {
  const tx = db.transaction(['sources', 'items', 'pending'], 'readwrite')
  const sources = tx.objectStore('sources')
  const items = tx.objectStore('items')
  const pending = tx.objectStore('pending')
  const hit = (r: { file: string }) => file === undefined || r.file === file
  for (const r of await items.index('sourceId').getAll(sourceId)) if (hit(r)) await items.delete(r.id)
  for (const r of await pending.index('sourceId').getAll(sourceId)) if (hit(r)) await pending.delete(r.id)
  const src = await sources.get(sourceId)
  const left = (src?.files ?? []).filter((f) => !hit({ file: f.path }))
  if (src && left.length) await sources.put({ ...src, files: left })
  else await sources.delete(sourceId)
  // 지운 팩이 GitHub에서 받은 문장을 덮어썼을 수 있다. 다음 업데이트 확인 때 모두 다시 받도록 변경 식별값을 지운다.
  const github = sourceId === GITHUB.id ? undefined : await sources.get(GITHUB.id)
  if (github) await sources.put({ ...github, files: github.files.map(({ path, at, skipped }) => ({ path, at, skipped })) })
  await tx.done
}
