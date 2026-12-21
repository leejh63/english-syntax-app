import { useEffect, useReducer, useRef } from 'preact/hooks'
import { ROLES } from '../core/index.ts'
import type { Grade, Item, Part, VocabEntry } from '../core/index.ts'
import { Result } from './Result.tsx'
import { Sentence } from './Sentence.tsx'
import type { ViewPart } from './Sentence.tsx'
import { initSolve, solveReducer } from './solve-state.ts'
import { ROLE_NAME, words } from './text.ts'

/** 이 폭부터 두 단이다. styles.css의 미디어 쿼리와 같은 값이어야 한다. */
export const WIDE_QUERY = '(min-width:600px)'

interface Props {
  item: Item
  /** 이 문장에서 나온 단어장 항목. 채점 뒤에 보여 준다. */
  vocab: VocabEntry[]
  /** 문장 위에 적는 위치 표시. 예: 순서대로 · 3 / 12 */
  meta: string
  /** 이어서 풀 때 되살릴 성분. */
  initialUser: Part[]
  /** 다음으로 넘어가는 버튼의 글자. 마지막 문장에서는 마치기다. */
  nextLabel: string
  /** 지정한 성분이 바뀔 때마다. 풀던 상태를 저장하는 데 쓴다. */
  onDraft: (user: Part[]) => void
  /** 채점하거나 정답을 열었을 때. ms는 문장이 나온 뒤 걸린 시간이다. */
  onGraded: (grade: Grade, user: Part[], ms: number) => void
  onRetry: () => void
  onNext: () => void
}

/** 문장 하나의 풀이 화면. 문장이 바뀌거나 다시 풀 때는 key를 바꿔 새로 만든다. */
export function Solve({ item, vocab, meta, initialUser, nextLabel, onDraft, onGraded, onRetry, onNext }: Props) {
  const [st, dispatch] = useReducer(solveReducer, initialUser, initSolve)
  const sideRef = useRef<HTMLElement>(null)
  const startedAt = useRef(Date.now())
  const res = st.res

  useEffect(() => {
    // 처음 그릴 때의 성분은 이미 저장된 것이므로 다시 알리지 않는다.
    if (st.user !== initialUser && !res) onDraft(st.user)
    // 성분이 바뀔 때만 알린다.
  }, [st.user])

  useEffect(() => {
    if (!res) return
    onGraded(res, st.user, Date.now() - startedAt.current)
    const side = sideRef.current
    if (!side) return
    // 두 단에서는 결과 칸의 맨 위로, 한 단에서는 결과가 시작하는 곳으로 옮긴다.
    if (matchMedia(WIDE_QUERY).matches) side.scrollTop = 0
    else side.scrollIntoView({ block: 'start', behavior: 'smooth' })
    // onGraded는 채점 순간에 한 번만 부른다. 그래서 res만 지켜본다.
  }, [res])

  const parts: ViewPart[] = st.user.map((c, k) => {
    if (!res) return { ...c, cls: k === st.edit ? 'edit' : undefined }
    if (res.revealed) return { ...c }
    const good = res.ok.has(c)
    return { ...c, tag: c.r + (good ? ' ✓' : ' ✕'), cls: good ? undefined : 'off' }
  })
  const sel: [number, number] | null = st.sel ? [Math.min(st.sel.a, st.sel.b), Math.max(st.sel.a, st.sel.b)] : null
  const editing = st.edit >= 0 ? st.user[st.edit] : null
  const canAssign = st.sel !== null || editing !== null

  let hint
  if (editing) {
    hint = (
      <>
        <b>{words(item, editing.s, editing.e, 9)}</b> · 역할을 바꾸거나 지울 수 있습니다.
      </>
    )
  } else if (st.sel?.open) {
    hint = (
      <>
        <b>{item.tokens[st.sel.a]}</b> · 끝 단어를 탭하거나 역할을 고르세요.
      </>
    )
  } else if (sel) {
    hint = (
      <>
        <b>{words(item, sel[0], sel[1], 9)}</b> · 역할을 고르세요.
      </>
    )
  } else {
    hint = st.user.length ? '다음 성분의 첫 단어를 탭하세요.' : '성분의 첫 단어를 탭하세요.'
  }

  return (
    <>
      <main class="work">
        <section class="stage" aria-label="풀이">
          <p class="meta">
            {meta} · {item.tokens.length}단어
          </p>
          <Sentence item={item} parts={parts} sel={sel} onTap={res ? undefined : (i) => dispatch({ type: 'tap', i })} />
        </section>

        <aside class="side" ref={sideRef} aria-label="지정한 성분과 결과">
          {res ? (
            <Result item={item} res={res} vocab={vocab} />
          ) : (
            <>
              <div class="only-wide">
                <h2>지정한 성분</h2>
                {st.user.length ? (
                  <ol class="picked">
                    {st.user.map((c) => (
                      <li key={c.s}>
                        <b class="role" data-r={c.r}>
                          {c.r}
                        </b>
                        <span class="words">{words(item, c.s, c.e, 9)}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p class="empty">아직 지정한 성분이 없습니다.</p>
                )}
              </div>
              {!st.user.length && (
                <>
                  <h2>푸는 방법</h2>
                  <ol class="howto">
                    <li>성분의 첫 단어와 끝 단어를 차례로 탭합니다.</li>
                    <li>아래에서 역할(S·V·O·C·M)을 고릅니다.</li>
                    <li>모두 지정했으면 채점을 누릅니다.</li>
                    <li>긴 성분은 통째로 잡아도 되고, 핵심어와 꾸미는 덩어리(M)로 나눠 잡아도 됩니다.</li>
                  </ol>
                </>
              )}
            </>
          )}
        </aside>
      </main>

      <footer class="bar">
        {res ? (
          <div class="acts">
            <button type="button" class="tb" onClick={onRetry}>
              다시 풀기
            </button>
            <button type="button" class="go" onClick={onNext}>
              {nextLabel}
            </button>
          </div>
        ) : (
          <>
            <p class="hint">{hint}</p>
            <div class="palette">
              {ROLES.map((r) => (
                <button type="button" class="rb" key={r} data-r={r} disabled={!canAssign} onClick={() => dispatch({ type: 'assign', r })}>
                  <b>{r}</b>
                  <span>{ROLE_NAME[r]}</span>
                </button>
              ))}
            </div>
            <div class="acts">
              <button type="button" class="tb" disabled={!st.hist.length} onClick={() => dispatch({ type: 'undo' })}>
                되돌리기
              </button>
              <button type="button" class="tb" disabled={!editing && !st.user.length} onClick={() => dispatch({ type: 'clear' })}>
                {editing ? '지우기' : '초기화'}
              </button>
              <button type="button" class="tb" onClick={() => dispatch({ type: 'grade', item, revealed: true })}>
                정답 보기
              </button>
              <button type="button" class="go" disabled={!st.user.length} onClick={() => dispatch({ type: 'grade', item, revealed: false })}>
                채점
              </button>
            </div>
          </>
        )}
      </footer>
    </>
  )
}
