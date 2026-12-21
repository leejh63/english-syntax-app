import { parsePackText, prepare, toRaw } from '../core/index.ts'
import type { Item, Part, Progress, ProgressMap, Session } from '../core/index.ts'
import type { AppDb, AttemptRecord } from './db.ts'
import { DEFAULT_GITHUB } from './sync.ts'
import type { GithubConfig } from './sync.ts'

const SEED = 'seed'
const SEED_FILE = 'starter.jsonl'

/**
 * 내장 문장을 저장소에 맞춘다. 앱이 새 버전으로 바뀌면 내장 문장도 따라 바뀐다.
 * 다른 출처에서 같은 id로 들어온 문장은 건드리지 않는다.
 */
export async function syncSeed(db: AppDb, seedText: string): Promise<void> {
  const { items, skipped } = parsePackText(seedText)
  const tx = db.transaction(['sources', 'items'], 'readwrite')
  const store = tx.objectStore('items')
  await tx.objectStore('sources').put({ id: SEED, kind: 'seed', name: '내장 문장', files: [{ path: SEED_FILE, skipped: skipped.length }] })
  const keep = new Set(items.map((it) => it.id))
  for (const old of await store.index('sourceId').getAllKeys(SEED)) {
    if (!keep.has(old)) await store.delete(old)
  }
  for (const [line, it] of items.entries()) {
    const cur = await store.get(it.id)
    if (!cur || cur.sourceId === SEED) {
      await store.put({ id: it.id, sourceId: SEED, file: SEED_FILE, line, level: it.level, raw: toRaw(it) })
    }
  }
  await tx.done
}

/** 저장된 문장을 다시 검증해 풀이용으로 돌려준다. 순서가 레벨 화면의 번호가 된다. */
export async function loadItems(db: AppDb): Promise<Item[]> {
  const recs = await db.getAll('items')
  recs.sort((x, y) => x.file.localeCompare(y.file) || x.line - y.line || x.id.localeCompare(y.id))
  const out: Item[] = []
  for (const r of recs) {
    const p = prepare(r.raw)
    if (p.kind === 'item') out.push(p.item)
    else console.warn('저장된 문장을 쓸 수 없음', r.id, p.kind === 'error' ? p.error : '정답 구조 없음')
  }
  return out
}

export async function loadProgress(db: AppDb): Promise<ProgressMap> {
  const map: Record<string, Progress> = {}
  for (const p of await db.getAll('progress')) map[p.itemId] = p
  return map
}

/** 채점 한 번의 기록과 그 결과로 바뀐 진도를 함께 저장한다. */
export async function saveAttempt(db: AppDb, attempt: AttemptRecord, progress: Progress): Promise<void> {
  const tx = db.transaction(['attempts', 'progress'], 'readwrite')
  await tx.objectStore('attempts').add(attempt)
  await tx.objectStore('progress').put(progress)
  await tx.done
}

/** 문장의 상태 표시를 지운다. 풀이 기록(attempts)은 남긴다. */
export async function clearProgress(db: AppDb, ids: string[]): Promise<void> {
  const tx = db.transaction('progress', 'readwrite')
  for (const id of ids) await tx.store.delete(id)
  await tx.done
}

/** 모든 문장의 상태 표시를 지운다. 풀이 기록(attempts)은 남긴다. */
export const clearAllProgress = (db: AppDb) => db.clear('progress')

/** 풀고 있는 묶음과 지정해 둔 성분. 앱이 다시 열리면 여기서 이어서 푼다. */
export interface Draft {
  session: Session
  user: Part[]
}

export const getFont = async (db: AppDb): Promise<number | undefined> => (await db.get('settings', 'font')) as number | undefined
export const setFont = (db: AppDb, font: number) => db.put('settings', font, 'font')

export const getDraft = async (db: AppDb): Promise<Draft | undefined> => (await db.get('settings', 'draft')) as Draft | undefined
export const setDraft = (db: AppDb, draft: Draft) => db.put('settings', draft, 'draft')
export const clearDraft = (db: AppDb) => db.delete('settings', 'draft')

/** GitHub 문장 저장소 설정. 토큰이 들어 있으므로 이 기기에만 두고 백업에 넣지 않는다. */
export const getGithub = async (db: AppDb): Promise<GithubConfig> => ((await db.get('settings', 'github')) as GithubConfig | undefined) ?? DEFAULT_GITHUB
export const setGithub = (db: AppDb, cfg: GithubConfig) => db.put('settings', cfg, 'github')
