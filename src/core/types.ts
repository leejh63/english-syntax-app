/** 문장 성분 기호. */
export type Role = 'S' | 'V' | 'O' | 'C' | 'M'

/** 단어 번호 범위. s와 e를 모두 포함한다. */
export interface Span {
  s: number
  e: number
}

/** 역할이 붙은 범위. 정답 성분과 사용자가 지정한 성분이 같은 모양이다. */
export interface Part extends Span {
  r: Role
}

/** 성분 안의 덩어리. m은 앞말을 꾸미는 ( ), e는 꾸미는 말이 아닌 안긴 절 { }. */
export interface Group extends Span {
  k: 'm' | 'e'
}

/** 흔한 오답. on의 단어를 as로 지정하면 say를 보여 준다. */
export interface Trap {
  on: string
  as: Role
  say: string
}

/** 팩 파일의 한 줄, 곧 문장 하나. docs/NOTATION.md의 형식과 같다. */
export interface RawItem {
  id: string
  level: number
  text: string
  parse: string
  ko: string
  chunks?: [string, string][]
  points?: string[]
  notes?: string[]
  traps?: Trap[]
  alts?: string[]
}

/** 검증을 통과해 풀이에 쓸 수 있는 문장. */
export interface Item extends RawItem {
  tokens: string[]
  parts: Part[]
  groups: Group[]
  altParts: Part[][]
}

/** 성분 하나의 판정. ref는 채점 없이 정답만 보여 줄 때 쓴다. */
export type CardStatus = 'exact' | 'split' | 'role' | 'range' | 'missing' | 'ref'

export interface Card extends Part {
  status: CardStatus
  /** 이 성분과 맞춰 본 사용자의 조각(여러 개면 첫 조각). */
  user?: Part
  /** range일 때, 이 성분에 걸친 같은 역할 조각의 수. */
  pieces?: number
  /** range일 때, 빠뜨린 단어 번호. */
  lost?: number[]
  /** range일 때, 더 들어간 단어 번호. */
  added?: number[]
}

/** 정답의 어느 성분과도 맞춰지지 않은 사용자의 조각. */
export interface Extra extends Part {
  actual: Role[]
}

export interface Grade {
  cards: Card[]
  extras: Extra[]
  /** 정답으로 인정된 사용자의 조각. */
  ok: Set<Part>
  exact: number
  total: number
  perfect: boolean
  /** alt면 허용 대안(alts)으로 정답 처리된 경우다. */
  via: 'alt' | null
  traps: Trap[]
  revealed: boolean
}

/** 문장의 상태. 마지막으로 채점한 결과다. 정답 보기로 연 문장은 wrong이다. */
export type Status = 'ok' | 'wrong'

export interface Progress {
  itemId: string
  status: Status
  attempts: number
  /** 마지막으로 채점한 시각(ms). */
  lastAt: number
}
