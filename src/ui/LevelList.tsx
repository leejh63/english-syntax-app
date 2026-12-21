import { levelStats } from '../core/index.ts'
import type { ProgressMap } from '../core/index.ts'
import { UpdateNotice } from './UpdateNotice.tsx'

export const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]

interface Props {
  /** 레벨별 문장 id. 번호 순이다. */
  idsByLevel: ReadonlyMap<number, string[]>
  progress: ProgressMap
  onOpen: (level: number) => void
  onPacks: () => void
  onSettings: () => void
  /** 새 버전을 받아 두었을 때만 있다. */
  onUpdate?: () => void
}

/** 첫 화면. 레벨마다 문장 수, 정답 수, 틀림 수를 보여 준다. */
export function LevelList({ idsByLevel, progress, onOpen, onPacks, onSettings, onUpdate }: Props) {
  return (
    <main class="page">
      {onUpdate && <UpdateNotice onApply={onUpdate} />}
      <div class="acts">
        <button type="button" class="tb" onClick={onPacks}>
          팩 관리
        </button>
        <button type="button" class="tb" onClick={onSettings}>
          설정
        </button>
      </div>
      <ul class="level-list">
        {LEVELS.map((level) => {
          const st = levelStats(idsByLevel.get(level) ?? [], progress)
          return (
            <li key={level}>
              <button type="button" class="level-card" disabled={!st.total} onClick={() => onOpen(level)}>
                <span class="level-name">레벨 {level}</span>
                <span class="level-count">
                  {st.total ? `${st.total}문장 · 정답 ${st.ok} · 틀림 ${st.wrong}` : '문장 없음'}
                </span>
                <span class="level-bar" aria-hidden="true">
                  <i class="ok" style={{ width: st.total ? (st.ok / st.total) * 100 + '%' : '0' }} />
                  <i class="wrong" style={{ width: st.total ? (st.wrong / st.total) * 100 + '%' : '0' }} />
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </main>
  )
}
