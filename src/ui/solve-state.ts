import { gradeItem } from '../core/index.ts'
import type { Grade, Item, Part, Role } from '../core/index.ts'

/** 고르는 중인 범위. open이면 시작 단어만 찍은 상태다. */
export interface Sel {
  a: number
  b: number
  open: boolean
}

/** 문장 하나를 푸는 동안의 상태. */
export interface SolveState {
  /** 지정한 성분. 시작 단어 순으로 정렬되어 있다. */
  user: Part[]
  sel: Sel | null
  /** 고치려고 고른 성분의 번호. 없으면 -1. */
  edit: number
  /** 되돌리기용. 바뀌기 직전의 user를 쌓는다. */
  hist: Part[][]
  /** 채점 결과. 있으면 풀이가 잠긴다. */
  res: Grade | null
}

export type SolveAction =
  | { type: 'tap'; i: number }
  | { type: 'assign'; r: Role }
  /** 고른 성분이 있으면 그것만 지우고, 없으면 전부 지운다. */
  | { type: 'clear' }
  | { type: 'undo' }
  | { type: 'grade'; item: Item; revealed: boolean }

/** user는 이어서 풀 때 되살릴 성분이다. */
export const initSolve = (user: Part[] = []): SolveState => ({ user, sel: null, edit: -1, hist: [], res: null })

export function solveReducer(st: SolveState, act: SolveAction): SolveState {
  // 채점 뒤에는 바뀌지 않는다. 다시 풀 때는 화면이 상태를 새로 만든다.
  if (st.res) return st
  switch (act.type) {
    case 'tap': {
      const i = act.i
      const ci = st.user.findIndex((c) => i >= c.s && i <= c.e)
      if (ci >= 0 && !st.sel) return { ...st, edit: st.edit === ci ? -1 : ci }
      if (!st.sel) return { ...st, edit: -1, sel: { a: i, b: i, open: true } }
      if (st.sel.open && i === st.sel.a) return { ...st, edit: -1, sel: null }
      if (st.sel.open) return { ...st, edit: -1, sel: { a: st.sel.a, b: i, open: false } }
      return { ...st, edit: -1, sel: { a: i, b: i, open: true } }
    }
    case 'assign': {
      if (st.edit >= 0) {
        if (st.user[st.edit].r === act.r) return { ...st, edit: -1 }
        const user = st.user.map((c, k) => (k === st.edit ? { ...c, r: act.r } : c))
        return { ...st, user, edit: -1, hist: [...st.hist, st.user] }
      }
      if (!st.sel) return st
      const s = Math.min(st.sel.a, st.sel.b)
      const e = Math.max(st.sel.a, st.sel.b)
      // 새 범위와 겹치는 기존 성분은 새 성분으로 바뀐다.
      const kept = st.user.filter((c) => c.e < s || c.s > e)
      const user = [...kept, { r: act.r, s, e }].sort((x, y) => x.s - y.s)
      return { ...st, user, sel: null, hist: [...st.hist, st.user] }
    }
    case 'clear': {
      if (st.edit >= 0) {
        const user = st.user.filter((_, k) => k !== st.edit)
        return { ...st, user, edit: -1, sel: null, hist: [...st.hist, st.user] }
      }
      if (!st.user.length) return { ...st, sel: null }
      return { ...st, user: [], sel: null, hist: [...st.hist, st.user] }
    }
    case 'undo': {
      if (!st.hist.length) return st
      return { ...st, user: st.hist[st.hist.length - 1], hist: st.hist.slice(0, -1), sel: null, edit: -1 }
    }
    case 'grade':
      return { ...st, sel: null, edit: -1, res: gradeItem(act.item, st.user, act.revealed) }
  }
}
