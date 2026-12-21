import { eachRecord } from './pack.ts'
import type { LoadResult, Skipped } from './pack.ts'

/** 단어장 항목. 파일에 적힌 모양 그대로다. */
export interface VocabEntry {
  id: string
  level: number
  /** word는 단어, phrase는 구동사·관용 표현·문형. */
  kind: 'word' | 'phrase'
  /** 표제어 */
  term: string
  /** 품사. word에만 있다. */
  pos?: string
  ko: string
  /** 이 항목이 나온 문장의 id. */
  from: string
  /** 그 문장에 적힌 형태. 예문에서 강조할 단어다. */
  in?: string
  note?: string
}

export type PreparedVocab = { kind: 'entry'; entry: VocabEntry } | { kind: 'error'; id?: string; error: string }

const filled = (x: unknown): x is string => typeof x === 'string' && x.trim() !== ''

/**
 * 단어장 파일에서 읽은 값 하나를 검사한다.
 * 형식이 틀리면 throw하지 않고 error를 돌려준다. 호출한 쪽은 그 항목만 건너뛴다.
 * from 문장이 있는지, in이 그 문장에 있는지는 보지 않는다. 화면에서 예문이나 강조만 뺀다.
 */
export function prepareVocab(d: unknown): PreparedVocab {
  if (typeof d !== 'object' || d === null || Array.isArray(d)) return { kind: 'error', error: '단어장 항목이 객체가 아님' }
  const o = d as Record<string, unknown>
  const id = filled(o.id) ? o.id : undefined
  const fail = (error: string): PreparedVocab => ({ kind: 'error', id, error })
  if (!id) return fail('id 필드가 없음')
  const level = o.level
  if (typeof level !== 'number' || !Number.isInteger(level) || level < 1 || level > 12) return fail('level이 1에서 12 사이의 정수가 아님')
  if (o.kind !== 'word' && o.kind !== 'phrase') return fail('kind가 word나 phrase가 아님')
  if (!filled(o.term)) return fail('term 필드가 없음')
  if (!filled(o.ko)) return fail('ko 필드가 없음')
  if (!filled(o.from)) return fail('from 필드가 없음')
  if (o.kind === 'word' && !filled(o.pos)) return fail('word에 pos가 없음')
  for (const key of ['pos', 'in', 'note']) {
    if (o[key] !== undefined && typeof o[key] !== 'string') return fail(key + '이 문자열이 아님')
  }
  const entry: VocabEntry = { id, level, kind: o.kind, term: o.term, ko: o.ko, from: o.from }
  if (filled(o.pos)) entry.pos = o.pos
  if (filled(o.in)) entry.in = o.in
  if (filled(o.note)) entry.note = o.note
  return { kind: 'entry', entry }
}

export interface VocabLoad {
  entries: VocabEntry[]
  skipped: Skipped[]
  unit: LoadResult['unit']
}

/** 단어장 파일의 내용을 읽는다. 문제가 있는 항목은 이유와 함께 skipped에 넣고 나머지는 계속 읽는다. */
export function parseVocabText(text: string): VocabLoad {
  const res: VocabLoad = { entries: [], skipped: [], unit: 'line' }
  const seen = new Set<string>()
  res.unit = eachRecord(
    text,
    (raw, at) => {
      const p = prepareVocab(raw)
      if (p.kind === 'error') {
        res.skipped.push({ at, id: p.id, reason: p.error })
        return
      }
      if (seen.has(p.entry.id)) {
        res.skipped.push({ at, id: p.entry.id, reason: '같은 id가 앞에 있음' })
        return
      }
      seen.add(p.entry.id)
      res.entries.push(p.entry)
    },
    (at) => res.skipped.push({ at, reason: 'JSON 문법 오류' }),
  )
  return res
}
