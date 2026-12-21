import { useRef, useState } from 'preact/hooks'
import { exportBackup, readBackup, restoreBackup } from '../data/backup.ts'
import type { AppDb } from '../data/db.ts'
import { PACKS } from '../data/sync.ts'
import { ScreenInfo } from './ScreenInfo.tsx'
import { stamp } from './text.ts'

const FONT_LABEL = ['작게', '보통', '크게']

/** 글을 파일로 내려받게 한다. */
function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  // 바로 지우면 브라우저가 내려받기를 시작하기 전에 주소가 사라질 수 있다.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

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
}

/** 설정. 글자 크기, 전체 기록 초기화, 백업, 앱 정보. */
export function SettingsScreen({ db, font, onFont, marked, onResetAll, onRestored }: Props) {
  const [asking, setAsking] = useState(false)
  // 내보내기나 복원의 결과.
  const [backup, setBackup] = useState<{ ok: boolean; text: string } | null>(null)
  const picker = useRef<HTMLInputElement>(null)

  const fail = (err: unknown) => setBackup({ ok: false, text: '처리하지 못했습니다. (' + (err instanceof Error ? err.message : String(err)) + ')' })

  const exportFile = async () => {
    try {
      const b = await exportBackup(db)
      download('syntax-backup-' + stamp(b.exportedAt).slice(0, 10) + '.json', JSON.stringify(b))
      setBackup({ ok: true, text: `진도 ${b.progress.length}개와 풀이 기록 ${b.attempts.length}개를 내보냈습니다.` })
    } catch (err) {
      fail(err)
    }
  }

  const restoreFile = async (input: HTMLInputElement) => {
    const file = input.files?.[0]
    // 같은 파일을 다시 골라도 change가 나오게 비운다.
    input.value = ''
    if (!file) return
    try {
      const read = readBackup(await file.text())
      if ('error' in read) {
        setBackup({ ok: false, text: read.error })
        return
      }
      const r = await restoreBackup(db, read.backup)
      await onRestored()
      setBackup({
        ok: true,
        text:
          `진도 ${r.progress}개와 풀이 기록 ${r.attempts}개를 복원했습니다.` +
          (r.kept ? ` 이 기기의 기록이 같거나 더 새로운 진도 ${r.kept}개는 그대로 두었습니다.` : '') +
          (read.skipped ? ` 읽지 못한 기록 ${read.skipped}개는 뺐습니다.` : ''),
      })
    } catch (err) {
      fail(err)
    }
  }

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
        <section class="panel" aria-label="백업">
          <h2>백업</h2>
          <p class="level-count">정답과 틀림 표시, 풀이 기록, 글자 크기를 파일로 저장합니다. 문장과 단어장은 넣지 않습니다.</p>
          {/* accept를 두지 않는다. Android의 파일 선택기는 파일의 종류를 다르게 알고 있으면 고를 수 없게 막는다. */}
          <input ref={picker} type="file" hidden onChange={(e) => void restoreFile(e.currentTarget)} />
          <div class="acts">
            <button type="button" class="tb" onClick={() => void exportFile()}>
              내보내기
            </button>
            <button type="button" class="tb" onClick={() => picker.current?.click()}>
              복원
            </button>
          </div>
          {backup && <p class={'summary' + (backup.ok ? '' : ' bad')}>{backup.text}</p>}
        </section>

        <section class="panel" aria-label="앱 정보">
          <h2>앱 정보</h2>
          <p class="level-count">버전 {__APP_VERSION__}</p>
          <p class="level-count">
            문장 저장소 {PACKS.repo} · {PACKS.branch}
          </p>
          <ScreenInfo />
        </section>
      </div>
    </main>
  )
}
