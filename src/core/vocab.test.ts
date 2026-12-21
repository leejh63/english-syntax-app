import { describe, expect, it } from 'vitest'
import { findPhrase, parseMarked, parseVocabText, prepareVocab, splitPunct } from './index.ts'

const word = { id: 'V01-03', level: 1, kind: 'word', term: 'turn', pos: '동사', ko: '~해지다', from: 'L01-3', in: 'turned', note: 'turn + 형용사' }
const phrase = { id: 'V03-04', level: 3, kind: 'phrase', term: 'prevent A from ~ing', ko: 'A가 ~하지 못하게 하다', from: 'L03-2', in: 'prevents us from' }

describe('단어장 항목 검증', () => {
  it('단어와 표현을 파일에 적힌 모양 그대로 받는다', () => {
    expect(prepareVocab(word)).toEqual({ kind: 'entry', entry: word })
    expect(prepareVocab(phrase)).toEqual({ kind: 'entry', entry: phrase })
  })

  it('필수 필드가 없거나 틀리면 이유를 돌려준다', () => {
    const bad = (patch: Record<string, unknown>) => {
      const p = prepareVocab({ ...word, ...patch })
      return p.kind === 'error' ? p.error : 'ok'
    }
    expect(bad({ id: '' })).toBe('id 필드가 없음')
    expect(bad({ level: 13 })).toBe('level이 1에서 12 사이의 정수가 아님')
    expect(bad({ kind: 'idiom' })).toBe('kind가 word나 phrase가 아님')
    expect(bad({ term: ' ' })).toBe('term 필드가 없음')
    expect(bad({ ko: undefined })).toBe('ko 필드가 없음')
    expect(bad({ from: undefined })).toBe('from 필드가 없음')
    expect(bad({ pos: undefined })).toBe('word에 pos가 없음')
    expect(bad({ in: 3 })).toBe('in이 문자열이 아님')
    expect(prepareVocab('turn').kind).toBe('error')
  })

  it('표현은 pos가 없어도 되고, 오류에는 id를 함께 담는다', () => {
    expect(prepareVocab({ ...phrase, in: undefined }).kind).toBe('entry')
    expect(prepareVocab({ ...phrase, ko: '' })).toEqual({ kind: 'error', id: 'V03-04', error: 'ko 필드가 없음' })
  })
})

describe('단어장 파일 읽기', () => {
  it('문제가 있는 줄만 건너뛰고 나머지는 읽는다', () => {
    const text = [
      JSON.stringify(word),
      '{"id": "V01-04", "level": 1,', // JSON 문법 오류
      JSON.stringify({ ...phrase, kind: 'pattern' }),
      '',
      JSON.stringify(word), // 같은 id
      JSON.stringify(phrase),
    ].join('\n')
    const r = parseVocabText(text)
    expect(r.entries.map((e) => e.id)).toEqual(['V01-03', 'V03-04'])
    expect(r.skipped).toEqual([
      { at: 2, reason: 'JSON 문법 오류' },
      { at: 3, id: 'V03-04', reason: 'kind가 word나 phrase가 아님' },
      { at: 5, id: 'V01-03', reason: '같은 id가 앞에 있음' },
    ])
    expect(r.unit).toBe('line')
  })

  it('빈 파일은 항목이 없다', () => {
    expect(parseVocabText('')).toEqual({ entries: [], skipped: [], unit: 'line' })
  })
})

describe('예문에서 강조할 단어', () => {
  const tokens = parseMarked('[S The amount (of time)] [V prevents] [O us] [M from enjoying the present].').tokens

  it('in에 적힌 형태를 문장에서 찾는다', () => {
    expect(findPhrase(tokens, 'prevents us from')).toEqual([4, 6])
    // 문장 끝의 마침표는 무시한다.
    expect(findPhrase(tokens, 'present')).toEqual([9, 9])
  })

  it('문장에 없는 형태는 찾지 못한다', () => {
    expect(findPhrase(tokens, 'prevent us from')).toBeNull()
  })

  it('강조에서 뺄 앞뒤 문장부호를 떼어 낸다', () => {
    expect(splitPunct('over time.')).toEqual(['', 'over time', '.'])
    expect(splitPunct('“a second chance,”')).toEqual(['“', 'a second chance', ',”'])
    expect(splitPunct("father's")).toEqual(['', "father's", ''])
    expect(splitPunct('—')).toEqual(['—', '', ''])
  })
})
