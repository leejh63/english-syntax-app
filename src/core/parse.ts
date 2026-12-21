import type { Group, Item, Part, Role, Trap } from './types.ts'

export const ROLES: readonly Role[] = ['S', 'V', 'O', 'C', 'M']
const isRole = (x: unknown): x is Role => typeof x === 'string' && (ROLES as readonly string[]).includes(x)

export interface Parsed {
  text: string
  tokens: string[]
  parts: Part[]
  groups: Group[]
}

/**
 * parse 문자열에서 괄호와 역할 기호를 걷어 내고, 성분(parts)과 덩어리(groups)의 단어 범위를 구한다.
 * [S ...]는 주절 성분, ( )는 앞말을 꾸미는 덩어리, { }는 꾸미는 말이 아닌 안긴 절이다.
 * 표기가 잘못되었으면 이유를 담아 throw한다.
 */
export function parseMarked(src: string): Parsed {
  let out = ''
  const partMarks: { r: Role; a: number; b: number }[] = []
  const groupMarks: { k: 'm' | 'e'; a: number; b: number }[] = []
  const stack: { k: 'm' | 'e'; a: number }[] = []
  let open: { r: Role; a: number } | null = null
  let i = 0
  while (i < src.length) {
    const ch = src[i]
    if (ch === '[') {
      if (open) throw new Error('[ ] 안에 또 [ ]가 있음')
      const m = /^\[([A-Z]+)\s+/.exec(src.slice(i))
      if (!m) throw new Error('[ 뒤에 역할 기호가 없음')
      if (!isRole(m[1])) throw new Error('모르는 역할 기호: ' + m[1])
      open = { r: m[1], a: out.length }
      i += m[0].length
      continue
    }
    if (ch === ']') {
      if (!open) throw new Error('짝이 없는 ]')
      partMarks.push({ r: open.r, a: open.a, b: out.length })
      open = null
      i++
      continue
    }
    if (ch === '(' || ch === '{') {
      stack.push({ k: ch === '(' ? 'm' : 'e', a: out.length })
      i++
      continue
    }
    if (ch === ')' || ch === '}') {
      const g = stack.pop()
      if (!g || g.k !== (ch === ')' ? 'm' : 'e')) throw new Error('짝이 없는 ' + ch)
      groupMarks.push({ k: g.k, a: g.a, b: out.length })
      i++
      continue
    }
    out += ch
    i++
  }
  if (open || stack.length) throw new Error('괄호가 닫히지 않음')

  const toks: { w: string; a: number }[] = []
  const re = /\S+/g
  let m: RegExpExecArray | null
  while ((m = re.exec(out))) toks.push({ w: m[0], a: m.index })
  const span = (a: number, b: number) => {
    const s = toks.findIndex((t) => t.a >= a)
    let e = -1
    toks.forEach((t, j) => {
      if (t.a < b) e = j
    })
    if (s < 0 || e < s) throw new Error('빈 괄호')
    return { s, e }
  }
  return {
    text: out.replace(/\s+/g, ' ').trim(),
    tokens: toks.map((t) => t.w),
    parts: partMarks.map((mk) => ({ r: mk.r, ...span(mk.a, mk.b) })),
    groups: groupMarks.map((mk) => ({ k: mk.k, ...span(mk.a, mk.b) })),
  }
}

/** 글의 앞뒤에 붙은 문장부호를 떼어 [앞, 가운데, 뒤]로 나눈다. */
export function splitPunct(s: string): [string, string, string] {
  const lead = /^[^A-Za-z0-9']*/.exec(s)?.[0] ?? ''
  const rest = s.slice(lead.length)
  const tail = /[^A-Za-z0-9']*$/.exec(rest)?.[0] ?? ''
  return [lead, rest.slice(0, rest.length - tail.length), tail]
}

const bare = (w: string) => splitPunct(w)[1]

/** 문장에서 구(phrase)가 처음 나오는 단어 범위. 앞뒤 문장부호는 무시한다. */
export function findPhrase(tokens: string[], phrase: string): [number, number] | null {
  const ws = phrase.trim().split(/\s+/)
  for (let i = 0; i + ws.length <= tokens.length; i++) {
    if (ws.every((w, k) => bare(tokens[i + k]) === w)) return [i, i + ws.length - 1]
  }
  return null
}

export type Prepared =
  | { kind: 'item'; item: Item }
  /** 원문만 있고 정답 구조가 없는 문장. 풀이 목록에 넣지 않고 주석 대기로 둔다. */
  | { kind: 'pending'; id: string; level: number; text: string }
  | { kind: 'error'; id?: string; error: string }

const isStrings = (x: unknown): x is string[] => Array.isArray(x) && x.every((v) => typeof v === 'string')

/**
 * 팩에서 읽은 값 하나를 검사해 풀이용 문장으로 바꾼다.
 * 형식이 틀리면 throw하지 않고 error를 돌려준다. 호출한 쪽은 그 문장만 건너뛴다.
 */
export function prepare(d: unknown): Prepared {
  if (typeof d !== 'object' || d === null || Array.isArray(d)) return { kind: 'error', error: '문장 항목이 객체가 아님' }
  const o = d as Record<string, unknown>
  const id = typeof o.id === 'string' && o.id.trim() ? o.id : undefined
  try {
    if (!id) throw new Error('id 필드가 없음')
    const level = o.level
    if (typeof level !== 'number' || !Number.isInteger(level) || level < 1 || level > 12) {
      throw new Error('level이 1에서 12 사이의 정수가 아님')
    }
    const text = o.text
    if (typeof text !== 'string' || !text.trim()) throw new Error('text 필드가 없음')
    if (o.parse === undefined || o.parse === null || o.parse === '') return { kind: 'pending', id, level, text }
    if (typeof o.parse !== 'string') throw new Error('parse가 문자열이 아님')
    if (typeof o.ko !== 'string' || !o.ko.trim()) throw new Error('ko 필드가 없음')

    const p = parseMarked(o.parse)
    if (p.text !== text) throw new Error('parse에서 괄호를 걷어 낸 결과가 text와 다름')
    if (!p.parts.length) throw new Error('parse에 성분이 하나도 없음')

    if (o.notes !== undefined) {
      if (!isStrings(o.notes)) throw new Error('notes가 문자열 목록이 아님')
      if (o.notes.length !== p.parts.length) throw new Error('notes의 개수가 parse의 성분 수와 다름')
    }
    if (o.points !== undefined && !isStrings(o.points)) throw new Error('points가 문자열 목록이 아님')
    if (o.chunks !== undefined) {
      const okChunks = Array.isArray(o.chunks) && o.chunks.every((c) => isStrings(c) && c.length === 2)
      if (!okChunks) throw new Error('chunks가 [영어, 해석] 쌍의 목록이 아님')
    }
    const traps: Trap[] = []
    if (o.traps !== undefined) {
      if (!Array.isArray(o.traps)) throw new Error('traps가 목록이 아님')
      for (const t of o.traps as Record<string, unknown>[]) {
        if (typeof t?.on !== 'string' || !isRole(t.as) || typeof t.say !== 'string') throw new Error('traps 항목의 on, as, say가 올바르지 않음')
        if (!findPhrase(p.tokens, t.on)) throw new Error('traps의 on을 문장에서 찾을 수 없음: ' + t.on)
        traps.push({ on: t.on, as: t.as, say: t.say })
      }
    }
    const altParts: Part[][] = []
    if (o.alts !== undefined) {
      if (!isStrings(o.alts)) throw new Error('alts가 문자열 목록이 아님')
      for (const a of o.alts) {
        const q = parseMarked(a)
        if (q.text !== text) throw new Error('alts의 문장이 text와 다름')
        altParts.push(q.parts)
      }
    }
    const item: Item = {
      id,
      level,
      text,
      parse: o.parse,
      ko: o.ko,
      chunks: o.chunks as [string, string][] | undefined,
      points: o.points as string[] | undefined,
      notes: o.notes as string[] | undefined,
      traps: o.traps === undefined ? undefined : traps,
      alts: o.alts as string[] | undefined,
      tokens: p.tokens,
      parts: p.parts,
      groups: p.groups,
      altParts,
    }
    return { kind: 'item', item }
  } catch (err) {
    return { kind: 'error', id, error: err instanceof Error ? err.message : String(err) }
  }
}
