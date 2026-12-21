import type { Progress, Status } from './types.ts'

/** 시작 방식. seq는 번호 순, random은 섞은 순서, review는 틀린 문장만. */
export type Mode = 'seq' | 'random' | 'review'

/** 문장 id로 찾는 진도. */
export type ProgressMap = Readonly<Record<string, Progress>>

/** 한 번 시작해서 끝까지 푸는 묶음. 화면 이력과 저장소에 그대로 넣으므로 값만 담는다. */
export interface Session {
  level: number
  mode: Mode
  /** 풀 문장의 id. 이 순서대로 넘어간다. */
  queue: string[]
  pos: number
  /** 이번 묶음에서 채점한 문장의 정답 여부. 같은 문장을 다시 풀면 마지막 결과로 바뀐다. */
  results: Record<string, boolean>
}

function shuffle<T>(list: T[], rng: () => number): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * 묶음을 만든다. ids는 그 레벨의 문장 id를 번호 순으로 준다.
 * from은 번호를 직접 눌러 들어갈 때의 시작 문장이고 seq에서만 쓴다.
 * 풀 문장이 없으면 null이다.
 */
export function startSession(
  level: number,
  mode: Mode,
  ids: string[],
  progress: ProgressMap,
  opts: { from?: string; rng?: () => number } = {},
): Session | null {
  let queue = ids
  if (mode === 'random') queue = shuffle(ids, opts.rng ?? Math.random)
  if (mode === 'review') queue = ids.filter((id) => progress[id]?.status === 'wrong')
  if (!queue.length) return null
  const at = mode === 'seq' && opts.from ? queue.indexOf(opts.from) : 0
  return { level, mode, queue, pos: Math.max(at, 0), results: {} }
}

export const currentId = (s: Session): string => s.queue[s.pos]

/** 다음 문장으로 넘어간 묶음. 마지막 문장이었으면 null이다. */
export function advance(s: Session): Session | null {
  return s.pos + 1 < s.queue.length ? { ...s, pos: s.pos + 1 } : null
}

export function recordResult(s: Session, itemId: string, perfect: boolean): Session {
  return { ...s, results: { ...s.results, [itemId]: perfect } }
}

export function sessionSummary(s: Session): { solved: number; correct: number } {
  const all = Object.values(s.results)
  return { solved: all.length, correct: all.filter(Boolean).length }
}

/** 채점 한 번을 반영한 진도. */
export function applyAttempt(prev: Progress | undefined, itemId: string, perfect: boolean, at: number): Progress {
  return { itemId, status: perfect ? 'ok' : 'wrong', attempts: (prev?.attempts ?? 0) + 1, lastAt: at }
}

export function levelStats(ids: string[], progress: ProgressMap): { total: number; ok: number; wrong: number } {
  let ok = 0
  let wrong = 0
  for (const id of ids) {
    const st = progress[id]?.status
    if (st === 'ok') ok++
    else if (st === 'wrong') wrong++
  }
  return { total: ids.length, ok, wrong }
}

/** 기록 초기화의 범위. all은 전부, ok와 wrong은 그 표시만. */
export type ResetScope = 'all' | Status

/** 기록을 지울 문장의 id. */
export function resetTargets(ids: string[], progress: ProgressMap, scope: ResetScope): string[] {
  return ids.filter((id) => {
    const st = progress[id]?.status
    return st !== undefined && (scope === 'all' || st === scope)
  })
}
