import { prepare } from './parse.ts'
import type { Item, RawItem } from './types.ts'

/** 건너뛴 문장. at은 줄 번호(줄 단위 파일) 또는 항목 번호(JSON 배열)다. */
export interface Skipped {
  at: number
  id?: string
  reason: string
}

/** 원문만 있고 정답 구조가 없어 풀이에 넣지 않은 문장. */
export interface Pending {
  at: number
  id: string
  level: number
  text: string
}

export interface LoadResult {
  items: Item[]
  pending: Pending[]
  skipped: Skipped[]
  /** at이 세는 것. 줄 단위 파일이면 line, JSON 값 하나로 된 파일이면 item이다. */
  unit: 'line' | 'item'
}

/**
 * 파일의 내용을 항목으로 나눠 하나씩 넘긴다. 세 가지 모양을 받는다.
 * - 한 줄에 항목 하나(JSONL). 기본 형식이다.
 * - 항목 객체의 JSON 배열.
 * - { "items": [...] } 객체.
 * @param onBroken JSON으로 읽을 수 없는 줄
 * @returns at이 세는 것. 줄 단위 파일이면 line, JSON 값 하나로 된 파일이면 item
 */
export function eachRecord(text: string, onRecord: (raw: unknown, at: number) => void, onBroken: (at: number) => void): LoadResult['unit'] {
  const trimmed = text.trim()
  if (!trimmed) return 'line'

  // 파일 전체가 JSON 값 하나인 경우
  let whole: unknown
  let isWhole = false
  try {
    whole = JSON.parse(trimmed)
    isWhole = true
  } catch {
    // 줄 단위 파일이다. 아래에서 읽는다.
  }
  if (isWhole) {
    const list = Array.isArray(whole)
      ? whole
      : typeof whole === 'object' && whole !== null && Array.isArray((whole as { items?: unknown }).items)
        ? (whole as { items: unknown[] }).items
        : [whole]
    list.forEach((x, k) => onRecord(x, k + 1))
    return 'item'
  }

  text.split(/\r?\n/).forEach((line, k) => {
    const t = line.trim()
    if (!t) return
    let raw: unknown
    try {
      raw = JSON.parse(t)
    } catch {
      onBroken(k + 1)
      return
    }
    onRecord(raw, k + 1)
  })
  return 'line'
}

/** 문장 파일의 내용을 읽는다. 문제가 있는 문장은 이유와 함께 skipped에 넣고 나머지는 계속 읽는다. */
export function parsePackText(text: string): LoadResult {
  const res: LoadResult = { items: [], pending: [], skipped: [], unit: 'line' }
  const seen = new Set<string>()
  res.unit = eachRecord(
    text,
    (raw, at) => {
      const p = prepare(raw)
      if (p.kind === 'error') {
        res.skipped.push({ at, id: p.id, reason: p.error })
        return
      }
      const id = p.kind === 'item' ? p.item.id : p.id
      if (seen.has(id)) {
        res.skipped.push({ at, id, reason: '같은 id가 앞에 있음' })
        return
      }
      seen.add(id)
      if (p.kind === 'item') res.items.push(p.item)
      else res.pending.push({ at, id: p.id, level: p.level, text: p.text })
    },
    (at) => res.skipped.push({ at, reason: 'JSON 문법 오류' }),
  )
  return res
}

/** 검증하면서 붙인 값을 떼고 팩에 적힌 원본만 남긴다. 저장할 때 쓴다. */
export function toRaw(item: Item): RawItem {
  const { id, level, text, parse, ko, chunks, points, notes, traps, alts } = item
  return { id, level, text, parse, ko, chunks, points, notes, traps, alts }
}
