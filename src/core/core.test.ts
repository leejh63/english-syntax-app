import { describe, expect, it } from 'vitest'
import seed from '../seed/starter.jsonl?raw'
import { findPhrase, gradeItem, parseMarked, parsePackText, prepare } from './index.ts'
import type { Item, Part, Role } from './index.ts'

const loaded = parsePackText(seed)
const byId = (id: string): Item => {
  const it = loaded.items.find((x) => x.id === id)
  if (!it) throw new Error('시범 문장이 없음: ' + id)
  return it
}
const P = (r: Role, s: number, e: number): Part => ({ r, s, e })
const statuses = (id: string, user: Part[]) =>
  gradeItem(byId(id), user)
    .cards.map((c) => c.r + ':' + c.status)
    .join(' ')

describe('시범 문장', () => {
  it('12개가 모두 검증을 통과한다', () => {
    expect(loaded.items).toHaveLength(12)
    expect(loaded.skipped).toEqual([])
    expect(loaded.pending).toEqual([])
  })

  it('정답을 그대로 넣으면 정답 처리된다', () => {
    for (const item of loaded.items) {
      const g = gradeItem(
        item,
        item.parts.map((p) => ({ ...p })),
      )
      expect(g.perfect, item.id).toBe(true)
      expect(g.via, item.id).toBeNull()
    }
  })

  it('끊어 읽기 조각을 이으면 원문이 된다', () => {
    for (const item of loaded.items) {
      expect((item.chunks ?? []).map((c) => c[0]).join(' '), item.id).toBe(item.text)
    }
  })

  it('함정에 적힌 단어를 그 역할로 지정하면 함정 설명이 나온다', () => {
    for (const item of loaded.items) {
      for (const t of item.traps ?? []) {
        const rng = findPhrase(item.tokens, t.on)
        expect(rng, item.id + ' ' + t.on).not.toBeNull()
        const g = gradeItem(item, [P(t.as, rng![0], rng![1])])
        expect(g.traps, item.id + ' ' + t.on).toContain(t)
      }
    }
  })

  it('허용 대안은 정답으로 인정하고 via가 alt가 된다', () => {
    const item = byId('L06-2')
    expect(item.altParts).toHaveLength(1)
    const g = gradeItem(
      item,
      item.altParts[0].map((p) => ({ ...p })),
    )
    expect(g.perfect).toBe(true)
    expect(g.via).toBe('alt')
  })
})

describe('표기 해석', () => {
  it('성분과 덩어리의 단어 범위를 구한다', () => {
    const p = parseMarked('[S The results (of the survey (conducted earlier this year))] [V revealed] [O several unexpected trends].')
    expect(p.text).toBe('The results of the survey conducted earlier this year revealed several unexpected trends.')
    expect(p.parts).toEqual([P('S', 0, 8), P('V', 9, 9), P('O', 10, 12)])
    expect(p.groups).toEqual([
      { k: 'm', s: 5, e: 8 },
      { k: 'm', s: 2, e: 8 },
    ])
  })

  it('{ }는 수식 덩어리와 구별한다', () => {
    const p = parseMarked('[C the ability (to recognize {when their assumptions are wrong})].')
    expect(p.groups).toEqual([
      { k: 'e', s: 4, e: 8 },
      { k: 'm', s: 2, e: 8 },
    ])
  })

  it('잘못된 표기는 이유를 담아 throw한다', () => {
    expect(() => parseMarked('[S A b] [V c.')).toThrow('괄호가 닫히지 않음')
    expect(() => parseMarked('[S A (b] [V c].')).toThrow()
    expect(() => parseMarked('[X A b] [V c].')).toThrow('모르는 역할 기호')
    expect(() => parseMarked('[S A (b}] [V c].')).toThrow('짝이 없는')
  })
})

describe('채점: 기본 판정', () => {
  it('주어를 짧게 잡고 분사를 동사로 고른 경우', () => {
    const g = gradeItem(byId('L03-4'), [P('S', 0, 4), P('V', 5, 5), P('O', 10, 12)])
    expect(g.cards.map((c) => c.status)).toEqual(['range', 'missing', 'exact'])
    expect(g.cards[0].lost).toEqual([5, 6, 7, 8])
    expect(g.extras).toHaveLength(1)
    expect(g.extras[0].actual).toEqual(['S'])
    expect(g.traps).toHaveLength(1)
    expect(g.exact).toBe(1)
    expect(g.perfect).toBe(false)
  })

  it('범위는 맞고 역할이 다른 경우', () => {
    const g = gradeItem(byId('L01-3'), [P('S', 0, 1), P('V', 2, 2), P('O', 3, 3), P('M', 4, 4)])
    expect(g.cards.map((c) => c.status)).toEqual(['exact', 'exact', 'role', 'exact'])
    expect(g.traps).toHaveLength(1)
  })

  it('같은 역할의 조각 여러 개는 모아서 한 번에 비교한다', () => {
    // has와 challenged를 따로 V로 잡고 been을 빠뜨린 경우
    const g = gradeItem(byId('L05-5'), [P('S', 0, 2), P('S', 3, 6), P('S', 7, 10), P('V', 11, 11), P('V', 13, 13)])
    const v = g.cards[1]
    expect(g.cards[0].status).toBe('split')
    expect(v.status).toBe('range')
    expect(v.pieces).toBe(2)
    expect(v.lost).toEqual([12])
    expect(v.added).toEqual([])
    expect(g.extras).toEqual([])
  })

  it('정답 보기는 채점하지 않고 기준 구조만 돌려준다', () => {
    const g = gradeItem(byId('L02-4'), [], true)
    expect(g.revealed).toBe(true)
    expect(g.cards.every((c) => c.status === 'ref')).toBe(true)
    expect(g.perfect).toBe(false)
  })
})

describe('채점: 나눠 잡은 답', () => {
  const rest = [P('V', 9, 9), P('O', 10, 12)]

  it('핵심어는 S, 꾸미는 덩어리는 M으로 나누면 인정한다', () => {
    expect(gradeItem(byId('L03-4'), [P('S', 0, 1), P('M', 2, 4), P('M', 5, 8), ...rest]).perfect).toBe(true)
    expect(gradeItem(byId('L03-4'), [P('S', 0, 1), P('M', 2, 8), ...rest]).perfect).toBe(true)
    expect(statuses('L03-4', [P('S', 0, 1), P('M', 2, 8), ...rest])).toBe('S:split V:exact O:exact')
  })

  it('같은 역할로 나누면 끊는 자리와 상관없이 인정한다', () => {
    expect(gradeItem(byId('L03-4'), [P('S', 0, 4), P('S', 5, 8), ...rest]).perfect).toBe(true)
    expect(gradeItem(byId('L05-5'), [P('S', 0, 10), P('V', 11, 13), P('M', 14, 16), P('M', 17, 21)]).perfect).toBe(true)
  })

  it('성분 가운데에 낀 수식 덩어리도 M으로 떼어 낼 수 있다', () => {
    const user = [P('S', 0, 8), P('M', 9, 13), P('S', 14, 23), P('V', 24, 24), P('C', 25, 31)]
    expect(gradeItem(byId('L07-5'), user).perfect).toBe(true)
  })

  it('M 조각이 ( ) 경계에서 끊기지 않으면 인정하지 않는다', () => {
    expect(gradeItem(byId('L03-4'), [P('S', 0, 2), P('M', 3, 8), ...rest]).perfect).toBe(false)
  })

  it('핵심어를 M으로 잡으면 인정하지 않는다', () => {
    expect(gradeItem(byId('L03-4'), [P('M', 0, 1), P('S', 2, 8), ...rest]).perfect).toBe(false)
  })

  it('조각 사이에 빈틈이 있으면 인정하지 않는다', () => {
    expect(gradeItem(byId('L03-4'), [P('S', 0, 1), P('M', 5, 8), ...rest]).perfect).toBe(false)
  })

  it('절 안의 단어를 V로 잡으면 인정하지 않는다', () => {
    expect(gradeItem(byId('L03-4'), [P('S', 0, 4), P('V', 5, 8), ...rest]).perfect).toBe(false)
  })

  it('{ } 절은 M으로 떼어 낼 수 없다', () => {
    const head = [P('S', 0, 9), P('V', 10, 10), P('C', 11, 12)]
    expect(gradeItem(byId('L04-4'), [...head, P('M', 13, 19)]).perfect).toBe(true)
    expect(gradeItem(byId('L04-4'), [...head, P('M', 13, 14), P('M', 15, 19)]).perfect).toBe(false)
  })
})

describe('팩 읽기: 건너뛰는 규칙', () => {
  const good = (id: string) => JSON.stringify({ id, level: 3, text: 'A b c.', parse: '[S A] [V b] [O c].', ko: '가' })

  it('문제가 있는 줄만 건너뛰고 나머지는 읽는다', () => {
    const text = [
      good('a1'),
      '{"id": "broken", "level": 3,', // JSON 문법 오류
      JSON.stringify({ id: 'a3', level: 3, text: 'A b c.', parse: '[S A] [V c].', ko: '가' }), // text와 다름
      JSON.stringify({ id: 'a4', level: 3, text: 'A b c.', parse: '[S A b] [V c.', ko: '가' }), // 괄호
      JSON.stringify({ id: 'a5', level: 99, text: 'A b c.', parse: '[S A] [V b] [O c].', ko: '가' }), // level
      JSON.stringify({ id: 'a6', level: 3, text: 'A b c.', parse: '[S A] [V b] [O c].' }), // ko 없음
      '',
      good('a1'), // 같은 id
      good('a8'),
    ].join('\n')
    const r = parsePackText(text)
    expect(r.items.map((x) => x.id)).toEqual(['a1', 'a8'])
    expect(r.skipped.map((x) => x.at)).toEqual([2, 3, 4, 5, 6, 8])
    expect(r.skipped[0].reason).toBe('JSON 문법 오류')
    expect(r.skipped[5].reason).toBe('같은 id가 앞에 있음')
  })

  it('원문만 있는 문장은 주석 대기로 분류한다', () => {
    const r = parsePackText(JSON.stringify({ id: 'p1', level: 2, text: 'Only the sentence.' }))
    expect(r.items).toEqual([])
    expect(r.pending).toEqual([{ at: 1, id: 'p1', level: 2, text: 'Only the sentence.' }])
  })

  it('JSON 배열과 { items } 객체도 읽는다', () => {
    expect(parsePackText('[' + good('b1') + ',' + good('b2') + ']').items).toHaveLength(2)
    expect(parsePackText('{"format":1,"items":[' + good('c1') + ']}').items).toHaveLength(1)
  })

  it('notes의 개수가 성분 수와 다르면 건너뛴다', () => {
    const p = prepare({ id: 'n1', level: 1, text: 'A b.', parse: '[S A] [V b].', ko: '가', notes: ['하나'] })
    expect(p.kind).toBe('error')
  })
})
