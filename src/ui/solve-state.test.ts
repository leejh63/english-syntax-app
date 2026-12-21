import { describe, expect, it } from 'vitest'
import seed from '../seed/starter.jsonl?raw'
import { parsePackText } from '../core/index.ts'
import { initSolve, solveReducer } from './solve-state.ts'
import type { SolveAction, SolveState } from './solve-state.ts'

const item = parsePackText(seed).items.find((x) => x.id === 'L03-4')!
const run = (acts: SolveAction[], from: SolveState = initSolve()) => acts.reduce(solveReducer, from)
const tap = (i: number): SolveAction => ({ type: 'tap', i })

describe('풀이 상태', () => {
  it('첫 탭이 시작, 둘째 탭이 끝이다. 거꾸로 탭해도 같은 범위가 된다', () => {
    expect(run([tap(2)]).sel).toEqual({ a: 2, b: 2, open: true })
    expect(run([tap(2), tap(5)]).sel).toEqual({ a: 2, b: 5, open: false })
    expect(run([tap(5), tap(2), { type: 'assign', r: 'M' }]).user).toEqual([{ r: 'M', s: 2, e: 5 }])
  })

  it('시작 단어를 다시 탭하면 선택이 풀리고, 범위를 잡은 뒤 다른 단어를 탭하면 새로 시작한다', () => {
    expect(run([tap(2), tap(2)]).sel).toBeNull()
    expect(run([tap(2), tap(5), tap(7)]).sel).toEqual({ a: 7, b: 7, open: true })
  })

  it('역할을 붙이면 성분이 되고 시작 단어 순으로 정렬된다', () => {
    const st = run([tap(9), { type: 'assign', r: 'V' }, tap(0), tap(8), { type: 'assign', r: 'S' }])
    expect(st.user).toEqual([
      { r: 'S', s: 0, e: 8 },
      { r: 'V', s: 9, e: 9 },
    ])
    expect(st.sel).toBeNull()
  })

  it('새 범위와 겹치는 기존 성분은 새 성분으로 바뀐다', () => {
    const st = run([tap(0), tap(4), { type: 'assign', r: 'S' }, tap(9), tap(3), { type: 'assign', r: 'M' }])
    expect(st.user).toEqual([{ r: 'M', s: 3, e: 9 }])
  })

  it('지정한 성분을 탭하면 역할을 바꾸거나 지울 수 있다', () => {
    const base = run([tap(0), tap(8), { type: 'assign', r: 'O' }, tap(9), { type: 'assign', r: 'V' }])
    const picked = run([tap(4)], base)
    expect(picked.edit).toBe(0)
    expect(run([{ type: 'assign', r: 'S' }], picked).user[0]).toEqual({ r: 'S', s: 0, e: 8 })
    expect(run([{ type: 'clear' }], picked).user).toEqual([{ r: 'V', s: 9, e: 9 }])
    expect(run([tap(4)], picked).edit).toBe(-1)
  })

  it('고른 성분이 없을 때 지우기는 전부 지운다', () => {
    const st = run([tap(0), { type: 'assign', r: 'S' }, tap(9), { type: 'assign', r: 'V' }, { type: 'clear' }])
    expect(st.user).toEqual([])
  })

  it('되돌리기는 바뀌기 직전으로 한 단계씩 돌아간다', () => {
    const st = run([tap(0), { type: 'assign', r: 'S' }, tap(9), { type: 'assign', r: 'V' }, { type: 'clear' }])
    const back1 = run([{ type: 'undo' }], st)
    expect(back1.user).toHaveLength(2)
    const back2 = run([{ type: 'undo' }], back1)
    expect(back2.user).toEqual([{ r: 'S', s: 0, e: 0 }])
    expect(run([{ type: 'undo' }, { type: 'undo' }], back2).user).toEqual([])
  })

  it('저장해 둔 성분에서 이어서 시작할 수 있다', () => {
    const st = run([tap(9), { type: 'assign', r: 'V' }], initSolve([{ r: 'S', s: 0, e: 8 }]))
    expect(st.user).toEqual([
      { r: 'S', s: 0, e: 8 },
      { r: 'V', s: 9, e: 9 },
    ])
  })

  it('채점하면 결과가 생기고 그 뒤의 조작은 무시된다', () => {
    const st = run([
      tap(0),
      tap(8),
      { type: 'assign', r: 'S' },
      tap(9),
      { type: 'assign', r: 'V' },
      tap(10),
      tap(12),
      { type: 'assign', r: 'O' },
      { type: 'grade', item, revealed: false },
    ])
    expect(st.res?.perfect).toBe(true)
    expect(st.res?.ok.size).toBe(3)
    expect(run([tap(3), { type: 'clear' }, { type: 'undo' }], st)).toBe(st)
  })
})
