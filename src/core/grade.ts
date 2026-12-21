import { findPhrase } from './parse.ts'
import type { Card, Extra, Grade, Group, Item, Part } from './types.ts'

/**
 * 성분 하나를 여러 조각으로 나눠 잡은 답을 인정할지 본다. 인정 조건:
 * 조각들이 성분 범위를 빈틈없이 덮고, 각 조각이
 * (1) 그 성분과 같은 역할이거나,
 * (2) 수식 덩어리 ( ) 안에만 있고 양 끝이 ( )의 경계에 놓인 M이다.
 * 인정하면 그 조각들의 번호를 돌려준다.
 */
function trySplit(part: Part, user: Part[], used: boolean[], mods: Group[]): number[] | null {
  const idx: number[] = []
  user.forEach((u, j) => {
    if (!used[j] && u.s >= part.s && u.e <= part.e) idx.push(j)
  })
  if (idx.length < 2) return null
  idx.sort((x, y) => user[x].s - user[y].s)
  let pos = part.s
  for (const j of idx) {
    if (user[j].s !== pos) return null
    pos = user[j].e + 1
  }
  if (pos !== part.e + 1) return null
  const inMod = (i: number) => mods.some((g) => g.s <= i && g.e >= i)
  const edge = (i: number) => mods.some((g) => g.s === i || g.e === i - 1)
  for (const j of idx) {
    const u = user[j]
    if (u.r === part.r) continue
    if (u.r !== 'M') return null
    for (let i = u.s; i <= u.e; i++) if (!inMod(i)) return null
    if (!edge(u.s) || (u.e !== part.e && !edge(u.e + 1))) return null
  }
  return idx
}

type Compared = Pick<Grade, 'cards' | 'extras' | 'ok' | 'exact' | 'total' | 'perfect'>

/** 정답 성분(ans)과 사용자가 지정한 성분(user)을 비교한다. mods는 수식 덩어리 ( ) 목록이다. */
export function gradeChunks(ans: Part[], user: Part[], mods: Group[] = []): Compared {
  const cards: Card[] = ans.map((a) => ({ r: a.r, s: a.s, e: a.e, status: 'missing' }))
  const used = user.map(() => false)
  const okUsers: Part[] = []

  // 1. 범위가 똑같은 조각
  cards.forEach((c) => {
    const k = user.findIndex((u, j) => !used[j] && u.s === c.s && u.e === c.e)
    if (k < 0) return
    used[k] = true
    c.user = user[k]
    c.status = user[k].r === c.r ? 'exact' : 'role'
    if (c.status === 'exact') okUsers.push(user[k])
  })
  // 2. 나눠 잡은 답
  cards.forEach((c) => {
    if (c.status !== 'missing') return
    const idx = trySplit(c, user, used, mods)
    if (!idx) return
    idx.forEach((j) => {
      used[j] = true
      okUsers.push(user[j])
    })
    c.status = 'split'
  })
  // 3. 역할은 같고 범위가 다른 조각. 이 성분에 걸친 같은 역할 조각을 모두 모아 한꺼번에 비교한다.
  cards.forEach((c) => {
    if (c.status !== 'missing') return
    const idx: number[] = []
    user.forEach((u, j) => {
      if (!used[j] && u.r === c.r && u.s <= c.e && u.e >= c.s) idx.push(j)
    })
    if (!idx.length) return
    idx.forEach((j) => {
      used[j] = true
    })
    const covered = (i: number) => idx.some((j) => user[j].s <= i && user[j].e >= i)
    c.user = user[idx[0]]
    c.pieces = idx.length
    c.status = 'range'
    c.lost = []
    c.added = []
    for (let i = c.s; i <= c.e; i++) if (!covered(i)) c.lost.push(i)
    for (const j of idx) for (let i = user[j].s; i <= user[j].e; i++) if (i < c.s || i > c.e) c.added.push(i)
  })

  const extras: Extra[] = user
    .filter((_, j) => !used[j])
    .map((u) => ({
      r: u.r,
      s: u.s,
      e: u.e,
      actual: [...new Set(ans.filter((a) => a.s <= u.e && a.e >= u.s).map((a) => a.r))],
    }))
  const right = cards.filter((c) => c.status === 'exact' || c.status === 'split').length
  return { cards, extras, ok: new Set(okUsers), exact: right, total: cards.length, perfect: right === cards.length && extras.length === 0 }
}

/** 한 문장의 채점. revealed는 풀지 않고 정답을 연 경우다. */
export function gradeItem(it: Item, user: Part[], revealed = false): Grade {
  const ref = (): Card[] => it.parts.map((p) => ({ r: p.r, s: p.s, e: p.e, status: 'ref' }))
  if (revealed) {
    return { cards: ref(), extras: [], ok: new Set(), exact: 0, total: it.parts.length, perfect: false, via: null, traps: [], revealed: true }
  }
  let g = gradeChunks(
    it.parts,
    user,
    it.groups.filter((x) => x.k === 'm'),
  )
  let via: Grade['via'] = null
  if (!g.perfect) {
    for (const alt of it.altParts) {
      const ga = gradeChunks(alt, user)
      if (ga.perfect) {
        g = { ...ga, cards: ref() }
        via = 'alt'
        break
      }
    }
  }
  const traps = g.perfect
    ? []
    : (it.traps ?? []).filter((t) => {
        const rng = findPhrase(it.tokens, t.on)
        return rng !== null && user.some((u) => u.r === t.as && u.s <= rng[0] && u.e >= rng[1])
      })
  return { ...g, via, traps, revealed: false }
}
