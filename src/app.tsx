import { useEffect, useState } from 'preact/hooks'
import seed from './seed/starter.jsonl?raw'
import { parsePackText } from './core/index.ts'
import { ScreenInfo } from './ui/ScreenInfo.tsx'
import { Solve } from './ui/Solve.tsx'

const loaded = parsePackText(seed)
for (const s of loaded.skipped) console.warn('내장 문장 건너뜀', s.at, s.id, s.reason)
const ITEMS = loaded.items

const FONT_SIZES = ['18px', '20px', '23px']

/** 문장의 마지막 채점 결과. ok는 정답, try는 풀어 봤지만 정답이 아님. */
type Done = Record<string, 'ok' | 'try'>

export function App() {
  const [idx, setIdx] = useState(0)
  // 같은 문장을 다시 풀 때 풀이 화면을 새로 만들기 위한 번호다.
  const [round, setRound] = useState(0)
  const [font, setFont] = useState(1)
  const [done, setDone] = useState<Done>({})
  const item = ITEMS[idx]

  useEffect(() => {
    document.documentElement.style.setProperty('--fs', FONT_SIZES[font])
  }, [font])

  const go = (next: number) => {
    setIdx((next + ITEMS.length) % ITEMS.length)
    setRound((r) => r + 1)
  }

  return (
    <div class="app">
      <header class="top">
        <h1 class="brand">구문 분석</h1>
        <ScreenInfo />
        <button type="button" class="fontbtn" aria-label="글자 크기 바꾸기" onClick={() => setFont((f) => (f + 1) % FONT_SIZES.length)}>
          가
        </button>
        <nav class="levels" aria-label="문장">
          {ITEMS.map((it, i) => {
            const d = done[it.id]
            return (
              <button
                type="button"
                class="lv"
                key={it.id}
                aria-current={i === idx ? 'true' : undefined}
                data-done={d}
                aria-label={'레벨 ' + it.level + (d === 'ok' ? ', 정답' : d ? ', 풀어 봄' : '')}
                onClick={() => go(i)}
              >
                {it.level}
              </button>
            )
          })}
        </nav>
      </header>

      <Solve
        key={item.id + ':' + round}
        item={item}
        meta={'레벨 ' + item.level + ' · 문장 ' + (idx + 1) + ' / ' + ITEMS.length}
        onGraded={(perfect) => setDone((d) => (perfect ? { ...d, [item.id]: 'ok' } : d[item.id] === 'ok' ? d : { ...d, [item.id]: 'try' }))}
        onRetry={() => setRound((r) => r + 1)}
        onNext={() => go(idx + 1)}
      />
    </div>
  )
}
