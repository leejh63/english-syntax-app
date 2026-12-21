import { describe, expect, it } from 'vitest'
import { advance, applyAttempt, currentId, levelStats, recordResult, resetTargets, sessionSummary, startSession } from './index.ts'
import type { ProgressMap } from './index.ts'

const ids = ['a', 'b', 'c', 'd', 'e']
const progress: ProgressMap = {
  a: { itemId: 'a', status: 'ok', attempts: 1, lastAt: 1 },
  b: { itemId: 'b', status: 'wrong', attempts: 2, lastAt: 2 },
  d: { itemId: 'd', status: 'wrong', attempts: 1, lastAt: 3 },
}

describe('시작 방식', () => {
  it('순서대로는 1번부터 번호 순이다', () => {
    const s = startSession(3, 'seq', ids, progress)!
    expect(s.queue).toEqual(ids)
    expect(currentId(s)).toBe('a')
  })

  it('번호를 직접 누르면 그 문장부터 번호 순이다', () => {
    const s = startSession(3, 'seq', ids, progress, { from: 'c' })!
    expect(currentId(s)).toBe('c')
    expect(currentId(advance(s)!)).toBe('d')
  })

  it('무작위는 모든 문장이 한 번씩 나온다', () => {
    // 항상 0을 내는 난수로는 순서가 정해진다. 섞였는지와 빠진 문장이 없는지를 본다.
    const s = startSession(3, 'random', ids, progress, { rng: () => 0 })!
    expect(s.queue).not.toEqual(ids)
    expect([...s.queue].sort()).toEqual(ids)
  })

  it('틀린 문장 복습은 상태가 틀림인 문장만 번호 순으로 낸다', () => {
    expect(startSession(3, 'review', ids, progress)!.queue).toEqual(['b', 'd'])
  })

  it('풀 문장이 없으면 시작하지 않는다', () => {
    expect(startSession(3, 'review', ids, {})).toBeNull()
    expect(startSession(3, 'seq', [], progress)).toBeNull()
  })
})

describe('묶음 진행', () => {
  it('마지막 문장 다음은 없다', () => {
    let s = startSession(3, 'review', ids, progress)!
    s = advance(s)!
    expect(currentId(s)).toBe('d')
    expect(advance(s)).toBeNull()
  })

  it('요약은 문장 단위로 세고, 다시 푼 문장은 마지막 결과를 쓴다', () => {
    let s = startSession(3, 'seq', ids, progress)!
    s = recordResult(s, 'a', false)
    s = recordResult(s, 'a', true)
    s = recordResult(s, 'b', false)
    expect(sessionSummary(s)).toEqual({ solved: 2, correct: 1 })
  })
})

describe('진도', () => {
  it('상태는 마지막 채점 결과이고 시도 횟수가 쌓인다', () => {
    const first = applyAttempt(undefined, 'x', false, 10)
    expect(first).toEqual({ itemId: 'x', status: 'wrong', attempts: 1, lastAt: 10 })
    expect(applyAttempt(first, 'x', true, 20)).toEqual({ itemId: 'x', status: 'ok', attempts: 2, lastAt: 20 })
  })

  it('레벨의 문장 수, 정답 수, 틀림 수를 센다', () => {
    expect(levelStats(ids, progress)).toEqual({ total: 5, ok: 1, wrong: 2 })
  })

  it('기록 초기화는 범위에 맞는 문장만 고른다', () => {
    expect(resetTargets(ids, progress, 'all')).toEqual(['a', 'b', 'd'])
    expect(resetTargets(ids, progress, 'wrong')).toEqual(['b', 'd'])
    expect(resetTargets(ids, progress, 'ok')).toEqual(['a'])
  })
})
