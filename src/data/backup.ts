import { ROLES } from '../core/index.ts'
import type { Progress } from '../core/index.ts'
import type { AppDb, AttemptRecord } from './db.ts'
import { FONT_STEPS, getFont } from './store.ts'

/** 풀이 기록 한 건. 기기마다 다른 자동 번호는 뺀다. */
export type BackupAttempt = Omit<AttemptRecord, 'id'>

/** 백업 파일의 내용. 문장과 단어장은 넣지 않는다. 문장 저장소에서 다시 받는다. */
export interface Backup {
  app: 'english-syntax-app'
  format: 1
  /** 내보낸 시각(ms). */
  exportedAt: number
  progress: Progress[]
  attempts: BackupAttempt[]
  settings: { font?: number }
}

export function buildBackup(progress: Progress[], attempts: BackupAttempt[], font: number | undefined, at: number): Backup {
  return { app: 'english-syntax-app', format: 1, exportedAt: at, progress, attempts, settings: font === undefined ? {} : { font } }
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const isCount = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0
const isTime = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0

function isProgress(x: unknown): x is Progress {
  return isObject(x) && typeof x.itemId === 'string' && x.itemId !== '' && (x.status === 'ok' || x.status === 'wrong') && isCount(x.attempts) && isTime(x.lastAt)
}

function isAttempt(x: unknown): x is BackupAttempt {
  if (!isObject(x) || typeof x.itemId !== 'string' || x.itemId === '' || !isTime(x.at) || !Array.isArray(x.user)) return false
  const parts = x.user.every((p: unknown) => isObject(p) && (ROLES as readonly unknown[]).includes(p.r) && isCount(p.s) && isCount(p.e))
  return parts && isCount(x.exact) && isCount(x.total) && typeof x.perfect === 'boolean' && typeof x.revealed === 'boolean' && isTime(x.ms)
}

/**
 * 백업 파일의 글을 읽는다. 이 앱의 백업이 아니면 이유를 돌려준다.
 * 모양이 틀린 기록은 그 건만 빼고 skipped에 센다.
 */
export function readBackup(text: string): { backup: Backup; skipped: number } | { error: string } {
  let d: unknown
  try {
    d = JSON.parse(text)
  } catch {
    return { error: '백업 파일이 아닙니다.' }
  }
  if (!isObject(d) || d.app !== 'english-syntax-app' || !Array.isArray(d.progress) || !Array.isArray(d.attempts)) return { error: '백업 파일이 아닙니다.' }
  if (d.format !== 1) return { error: '이 앱이 읽을 수 없는 판의 백업 파일입니다.' }
  const progress = d.progress.filter(isProgress)
  const attempts = d.attempts.filter(isAttempt)
  const font = isObject(d.settings) ? d.settings.font : undefined
  return {
    backup: buildBackup(progress, attempts, isCount(font) && font < FONT_STEPS ? font : undefined, isTime(d.exportedAt) ? d.exportedAt : 0),
    skipped: d.progress.length - progress.length + (d.attempts.length - attempts.length),
  }
}

/**
 * 백업의 진도를 이 기기의 진도와 합친다. 같은 문장은 마지막으로 푼 시각이 더 늦은 쪽을 쓴다.
 * @returns put은 이 기기에 덮어쓸 진도, kept는 이 기기의 것이 같거나 더 새로워 그대로 둔 수
 */
export function mergeProgress(current: readonly Progress[], incoming: readonly Progress[]): { put: Progress[]; kept: number } {
  const have = new Map(current.map((p) => [p.itemId, p.lastAt]))
  const put = incoming.filter((p) => p.lastAt > (have.get(p.itemId) ?? -1))
  return { put, kept: incoming.length - put.length }
}

/** 백업의 풀이 기록 가운데 이 기기에 없는 것. 같은 문장을 같은 시각에 채점한 기록은 같은 건으로 본다. */
export function newAttempts(current: readonly { itemId: string; at: number }[], incoming: readonly BackupAttempt[]): BackupAttempt[] {
  const key = (a: { itemId: string; at: number }) => a.itemId + '\n' + a.at
  const have = new Set(current.map(key))
  const out: BackupAttempt[] = []
  for (const a of incoming) {
    if (have.has(key(a))) continue
    have.add(key(a))
    out.push(a)
  }
  return out
}

export async function exportBackup(db: AppDb): Promise<Backup> {
  const [progress, attempts, font] = await Promise.all([db.getAll('progress'), db.getAll('attempts'), getFont(db)])
  return buildBackup(
    progress,
    attempts.map(({ id: _, ...rest }) => rest),
    font,
    Date.now(),
  )
}

export interface RestoreReport {
  /** 복원한 진도 수. */
  progress: number
  /** 이 기기의 기록이 같거나 더 새로워 그대로 둔 진도 수. */
  kept: number
  /** 더한 풀이 기록 수. */
  attempts: number
}

/** 백업을 이 기기의 기록에 합친다. 글자 크기는 백업의 값으로 바꾼다. */
export async function restoreBackup(db: AppDb, backup: Backup): Promise<RestoreReport> {
  const tx = db.transaction(['progress', 'attempts', 'settings'], 'readwrite')
  const progress = tx.objectStore('progress')
  const attempts = tx.objectStore('attempts')
  const merged = mergeProgress(await progress.getAll(), backup.progress)
  for (const p of merged.put) await progress.put(p)
  const fresh = newAttempts(await attempts.getAll(), backup.attempts)
  for (const a of fresh) await attempts.add(a)
  if (backup.settings.font !== undefined) await tx.objectStore('settings').put(backup.settings.font, 'font')
  await tx.done
  return { progress: merged.put.length, kept: merged.kept, attempts: fresh.length }
}
