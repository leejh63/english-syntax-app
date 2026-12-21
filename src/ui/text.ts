import type { Item, Role } from '../core/index.ts'

export const ROLE_NAME: Record<Role, string> = { S: '주어', V: '동사', O: '목적어', C: '보어', M: '수식어' }

/** 단어 범위를 글자로. max보다 길면 앞 네 단어와 뒤 세 단어만 보여 준다. */
export function words(item: Item, s: number, e: number, max = 0): string {
  const w = item.tokens.slice(s, e + 1)
  return max && w.length > max ? w.slice(0, 4).join(' ') + ' … ' + w.slice(-3).join(' ') : w.join(' ')
}

/** 시각을 2026-12-21 22:30 모양으로. */
export function stamp(at: number, seconds = false): string {
  const d = new Date(at)
  const two = (n: number) => String(n).padStart(2, '0')
  const day = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
  return `${day} ${two(d.getHours())}:${two(d.getMinutes())}` + (seconds ? ':' + two(d.getSeconds()) : '')
}

/** 떨어져 있는 단어 번호들을 글자로. 이어지지 않는 곳에 …를 넣는다. */
export function pick(item: Item, idxs: number[]): string {
  let out = ''
  let prev: number | null = null
  for (const i of idxs) {
    out += (prev === null ? '' : i === prev + 1 ? ' ' : ' … ') + item.tokens[i]
    prev = i
  }
  return out
}
