import seed from './seed/starter.jsonl?raw'
import { parsePackText } from './core/index.ts'

// 뼈대 확인용 화면이다. 내장 시범 문장이 엔진을 통과하는지만 보여 준다.
// 실제 화면은 docs/SPEC-MVP.md의 순서대로 prototype/index.html을 옮겨 만든다.
const loaded = parsePackText(seed)

export function App() {
  return (
    <main class="skeleton">
      <h1>구문 분석</h1>
      <p>
        뼈대 상태: 시범 문장 {loaded.items.length}개 로드, 건너뜀 {loaded.skipped.length}개, 주석 대기 {loaded.pending.length}개
      </p>
      <ol>
        {loaded.items.map((it) => (
          <li key={it.id}>
            레벨 {it.level} · {it.tokens.length}단어 · 성분 {it.parts.map((p) => p.r).join(' ')}
          </li>
        ))}
      </ol>
    </main>
  )
}
