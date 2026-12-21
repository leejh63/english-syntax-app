import { useState } from 'preact/hooks'
import type { AppDb } from '../data/db.ts'
import { PACKS } from '../data/sync.ts'
import { BackupPanel } from './BackupPanel.tsx'
import { OfflineInfo } from './OfflineInfo.tsx'
import { ScreenInfo } from './ScreenInfo.tsx'
import { UpdateNotice } from './UpdateNotice.tsx'

const FONT_LABEL = ['작게', '보통', '크게']

interface Props {
  db: AppDb
  /** 글자 크기 단계. 0부터다. */
  font: number
  onFont: (font: number) => void
  /** 상태 표시가 붙은 문장 수. */
  marked: number
  onResetAll: () => void
  /** 백업을 복원한 뒤에 부른다. 끝나면 화면의 진도와 글자 크기가 저장된 값으로 바뀌어 있다. */
  onRestored: () => Promise<void>
  /** 새 버전을 받아 두었을 때만 있다. */
  onUpdate?: () => void
}

/** 설정. 글자 크기, 전체 기록 초기화, 백업, 앱 정보. */
export function SettingsScreen({ db, font, onFont, marked, onResetAll, onRestored, onUpdate }: Props) {
  const [asking, setAsking] = useState(false)

  return (
    <main class="page split">
      <div class="col">
        <section class="panel" aria-label="글자 크기">
          <h2>글자 크기</h2>
          <div class="acts">
            {FONT_LABEL.map((label, k) => (
              <button type="button" class="tb" key={label} aria-pressed={k === font} onClick={() => onFont(k)}>
                {label}
              </button>
            ))}
          </div>
        </section>

        <section class="panel" aria-label="기록 초기화">
          <h2>기록 초기화</h2>
          {asking ? (
            <div class="reset">
              <p>모든 레벨의 정답과 틀림 표시 {marked}개를 지웁니다. 풀이 기록은 남습니다.</p>
              <div class="acts">
                <button
                  type="button"
                  class="tb danger"
                  onClick={() => {
                    onResetAll()
                    setAsking(false)
                  }}
                >
                  지우기
                </button>
                <button type="button" class="tb" onClick={() => setAsking(false)}>
                  취소
                </button>
              </div>
            </div>
          ) : (
            <div class="acts">
              <button type="button" class="tb" disabled={!marked} onClick={() => setAsking(true)}>
                모든 레벨의 기록 초기화
              </button>
            </div>
          )}
        </section>
      </div>

      <div class="col">
        <BackupPanel db={db} onRestored={onRestored} />

        <section class="panel" aria-label="앱 정보">
          <h2>앱 정보</h2>
          <p class="level-count">버전 {__APP_VERSION__}</p>
          {onUpdate && <UpdateNotice onApply={onUpdate} />}
          <p class="level-count">
            문장 저장소 {PACKS.repo} · {PACKS.branch}
          </p>
          <ScreenInfo />
          <OfflineInfo />
        </section>
      </div>
    </main>
  )
}
