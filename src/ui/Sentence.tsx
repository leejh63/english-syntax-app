import type { Item, Role } from '../core/index.ts'

/** 문장 위에 칠할 성분. tag는 첫 단어 위의 표시, cls는 덧붙일 클래스다. */
export interface ViewPart {
  r: Role
  s: number
  e: number
  tag?: string
  cls?: string
}

interface Props {
  item: Item
  parts: ViewPart[]
  /** 고르는 중인 범위. */
  sel?: [number, number] | null
  /** 수식 덩어리 ( )와 안긴 절 { }의 괄호를 보여 준다. */
  groups?: boolean
  /** 결과 화면용 작은 글씨. */
  small?: boolean
  /** 있으면 단어가 버튼이 된다. */
  onTap?: (i: number) => void
}

export function Sentence({ item, parts, sel = null, groups = false, small = false, onTap }: Props) {
  const n = item.tokens.length
  const at: (ViewPart | undefined)[] = new Array(n)
  for (const p of parts) for (let i = p.s; i <= p.e; i++) at[i] = p

  const opens: string[] = new Array(n).fill('')
  const closes: string[] = new Array(n).fill('')
  if (groups) {
    // 같은 단어에서 여러 괄호가 열리면 바깥 것부터, 닫히면 안쪽 것부터 적는다.
    const outerFirst = [...item.groups].sort((x, y) => y.e - x.e)
    const innerFirst = [...item.groups].sort((x, y) => y.s - x.s)
    for (const g of outerFirst) opens[g.s] += g.k === 'm' ? '(' : '{'
    for (const g of innerFirst) closes[g.e] += g.k === 'm' ? ')' : '}'
  }

  return (
    <div class={small ? 'sentence static' : 'sentence'}>
      {item.tokens.map((w, i) => {
        const p = at[i]
        const cls = ['tok']
        if (p && i === p.s) cls.push('first')
        if (p && i === p.e) cls.push('last')
        if (p?.cls) cls.push(p.cls)
        if (sel && i >= sel[0] && i <= sel[1]) cls.push('sel')
        // 닫는 괄호는 단어와 뒤따르는 문장부호 사이에 둔다.
        const m = /^(.*?)([,.;:!?]*)$/.exec(w)!
        const inner = (
          <>
            {opens[i] && <i class="paren">{opens[i]}</i>}
            {m[1]}
            {closes[i] && <i class="paren">{closes[i]}</i>}
            {m[2]}
          </>
        )
        const attrs = {
          class: cls.join(' '),
          'data-r': p?.r,
          'data-tag': p && i === p.s ? (p.tag ?? p.r) : undefined,
        }
        return onTap ? (
          <button type="button" key={i} {...attrs} onClick={() => onTap(i)}>
            {inner}
          </button>
        ) : (
          <span key={i} {...attrs}>
            {inner}
          </span>
        )
      })}
    </div>
  )
}
