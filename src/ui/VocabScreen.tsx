import { useState } from 'preact/hooks'
import { findPhrase, splitPunct } from '../core/index.ts'
import type { Item, VocabEntry } from '../core/index.ts'

type Filter = 'all' | VocabEntry['kind']
const FILTERS: Filter[] = ['all', 'word', 'phrase']
const FILTER_LABEL: Record<Filter, string> = { all: '전체', word: '단어', phrase: '표현' }

interface Props {
  /** 이 레벨의 단어장 항목. 파일에 적힌 순서다. */
  entries: VocabEntry[]
  /** 예문으로 쓸 문장. 문장 id로 찾는다. */
  items: ReadonlyMap<string, Item>
}

/** 예문. 항목이 문장에 나온 형태를 강조한다. 문장에서 찾지 못하면 강조 없이 보여 준다. */
function Example({ item, entry }: { item: Item; entry: VocabEntry }) {
  const hit = entry.in ? findPhrase(item.tokens, entry.in) : null
  if (!hit) return <span class="vex">{item.text}</span>
  const [s, e] = hit
  const before = item.tokens.slice(0, s).join(' ')
  const after = item.tokens.slice(e + 1).join(' ')
  // 쉼표나 마침표는 강조에 넣지 않는다.
  const [lead, core, tail] = splitPunct(item.tokens.slice(s, e + 1).join(' '))
  return (
    <span class="vex">
      {before && before + ' '}
      {lead}
      <mark>{core}</mark>
      {tail}
      {after && ' ' + after}
    </span>
  )
}

/** 단어장. 레벨의 문장에 나온 단어와 표현을 보여 준다. */
export function VocabScreen({ entries, items }: Props) {
  const [filter, setFilter] = useState<Filter>('all')
  // 뜻 가리기. 켜면 누른 항목의 뜻만 보인다.
  const [hide, setHide] = useState(false)
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set())
  const count = (f: Filter) => (f === 'all' ? entries.length : entries.filter((e) => e.kind === f).length)
  const shown = filter === 'all' ? entries : entries.filter((e) => e.kind === filter)

  const toggle = (id: string) => {
    const next = new Set(opened)
    if (!next.delete(id)) next.add(id)
    setOpened(next)
  }

  return (
    <main class="page">
      <div class="acts">
        {FILTERS.map((f) => (
          <button type="button" class="tb" key={f} aria-pressed={f === filter} disabled={!count(f)} onClick={() => setFilter(f)}>
            {FILTER_LABEL[f]} {count(f)}
          </button>
        ))}
        <button
          type="button"
          class="tb"
          aria-pressed={hide}
          onClick={() => {
            setHide(!hide)
            setOpened(new Set())
          }}
        >
          뜻 가리기
        </button>
      </div>

      <ul class="vlist">
        {shown.map((e) => {
          const item = items.get(e.from)
          const open = !hide || opened.has(e.id)
          const body = (
            <>
              <span class="vterm">
                {e.term}
                {e.pos && <em class="vpos">{e.pos}</em>}
              </span>
              {open ? (
                <>
                  <span class="vko">{e.ko}</span>
                  {e.note && <span class="vnote">{e.note}</span>}
                </>
              ) : (
                <span class="vnote">눌러서 뜻 보기</span>
              )}
              {item && <Example item={item} entry={e} />}
            </>
          )
          return (
            <li key={e.id}>
              {hide ? (
                <button type="button" class="vcard" aria-expanded={open} onClick={() => toggle(e.id)}>
                  {body}
                </button>
              ) : (
                <div class="vcard">{body}</div>
              )}
            </li>
          )
        })}
      </ul>
    </main>
  )
}
