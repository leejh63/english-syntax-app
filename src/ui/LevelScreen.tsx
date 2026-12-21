import { useState } from 'preact/hooks'
import { levelStats, resetTargets } from '../core/index.ts'
import type { Mode, ProgressMap, ResetScope } from '../core/index.ts'

const SCOPE_LABEL: Record<ResetScope, string> = { all: '전체', wrong: '틀린 표시만', ok: '맞은 표시만' }
const SCOPES: ResetScope[] = ['all', 'wrong', 'ok']

interface Props {
  /** 이 레벨의 문장 id. 번호 순이다. */
  ids: string[]
  progress: ProgressMap
  /** 방금 마친 묶음의 결과. 없으면 보여 주지 않는다. */
  summary: { solved: number; correct: number } | null
  onStart: (mode: Mode) => void
  /** 번호를 눌렀을 때. */
  onPick: (id: string) => void
  onReset: (scope: ResetScope) => void
  /** 이 레벨의 단어장 항목 수. */
  vocabCount: number
  onVocab: () => void
}

/** 문장 목록. 번호 격자 위에 시작 방식 세 가지와 단어장, 기록 초기화를 둔다. */
export function LevelScreen({ ids, progress, summary, onStart, onPick, onReset, vocabCount, onVocab }: Props) {
  // 기록 초기화는 범위를 고른 뒤 한 번 더 확인한다. null은 닫힘, 'pick'은 범위를 고르는 중이다.
  const [reset, setReset] = useState<null | 'pick' | ResetScope>(null)
  const st = levelStats(ids, progress)
  const count = (scope: ResetScope) => resetTargets(ids, progress, scope).length

  return (
    <main class="page">
      {summary && (
        <p class="summary">
          방금 푼 결과: {summary.solved}문장 중 {summary.correct}문장 정답
        </p>
      )}

      <p class="level-count">
        {st.total}문장 · 정답 {st.ok} · 틀림 {st.wrong}
      </p>

      <div class="starts">
        <button type="button" class="start" onClick={() => onStart('seq')}>
          순서대로
        </button>
        <button type="button" class="start" onClick={() => onStart('random')}>
          무작위
        </button>
        <button type="button" class="start" disabled={!st.wrong} onClick={() => onStart('review')}>
          틀린 문장 복습{st.wrong ? ` ${st.wrong}` : ''}
        </button>
      </div>

      <div class="acts">
        <button type="button" class="tb" disabled={!vocabCount} onClick={onVocab}>
          단어장{vocabCount ? ` ${vocabCount}` : ''}
        </button>
        <button type="button" class="tb" disabled={!count('all') || reset !== null} onClick={() => setReset('pick')}>
          기록 초기화
        </button>
      </div>

      {reset !== null && (
        <section class="reset" aria-label="기록 초기화">
          {reset === 'pick' && (
            <>
              <p>이 레벨에서 지울 표시를 고르세요. 풀이 기록은 남습니다.</p>
              <div class="acts">
                {SCOPES.map((scope) => (
                  <button type="button" class="tb" key={scope} disabled={!count(scope)} onClick={() => setReset(scope)}>
                    {SCOPE_LABEL[scope]} {count(scope)}
                  </button>
                ))}
                <button type="button" class="tb" onClick={() => setReset(null)}>
                  취소
                </button>
              </div>
            </>
          )}
          {reset !== 'pick' && (
            <>
              <p>
                {SCOPE_LABEL[reset]} {count(reset)}개를 지웁니다.
              </p>
              <div class="acts">
                <button
                  type="button"
                  class="tb danger"
                  onClick={() => {
                    onReset(reset)
                    setReset(null)
                  }}
                >
                  지우기
                </button>
                <button type="button" class="tb" onClick={() => setReset(null)}>
                  취소
                </button>
              </div>
            </>
          )}
        </section>
      )}

      <ol class="nums">
        {ids.map((id, k) => {
          const status = progress[id]?.status
          return (
            <li key={id}>
              <button
                type="button"
                class="num"
                data-status={status}
                aria-label={k + 1 + '번' + (status === 'ok' ? ', 정답' : status === 'wrong' ? ', 틀림' : '')}
                onClick={() => onPick(id)}
              >
                {k + 1}
              </button>
            </li>
          )
        })}
      </ol>
    </main>
  )
}
