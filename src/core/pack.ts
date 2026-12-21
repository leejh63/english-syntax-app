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
 * 팩 파일의 내용을 읽는다. 세 가지 모양을 받는다.
 * - 한 줄에 문장 하나(JSONL). 기본 형식이다.
 * - 문장 객체의 JSON 배열.
 * - { "items": [...] } 객체.
 * 문제가 있는 문장은 이유와 함께 skipped에 넣고 나머지는 계속 읽는다.
 */
export function parsePackText(text: string): LoadResult {
  const res: LoadResult = { items: [], pending: [], skipped: [], unit: 'line' }
  const seen = new Set<string>()
  const take = (raw: unknown, at: number) => {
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
  }

  const trimmed = text.trim()
  if (!trimmed) return res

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
    res.unit = 'item'
    list.forEach((x, k) => take(x, k + 1))
    return res
  }

  text.split(/\r?\n/).forEach((line, k) => {
    const t = line.trim()
    if (!t) return
    let raw: unknown
    try {
      raw = JSON.parse(t)
    } catch {
      res.skipped.push({ at: k + 1, reason: 'JSON 문법 오류' })
      return
    }
    take(raw, k + 1)
  })
  return res
}

/** 검증하면서 붙인 값을 떼고 팩에 적힌 원본만 남긴다. 저장할 때 쓴다. */
export function toRaw(item: Item): RawItem {
  const { id, level, text, parse, ko, chunks, points, notes, traps, alts } = item
  return { id, level, text, parse, ko, chunks, points, notes, traps, alts }
}
