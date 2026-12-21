import { useEffect, useState } from 'preact/hooks'
import type { AppDb } from '../data/db.ts'
import { getGithub, setGithub } from '../data/store.ts'
import { cleanConfig } from '../data/sync.ts'
import type { GithubConfig } from '../data/sync.ts'
import { ScreenInfo } from './ScreenInfo.tsx'

const FONT_LABEL = ['작게', '보통', '크게']

interface Props {
  db: AppDb
  /** 글자 크기 단계. 0부터다. */
  font: number
  onFont: (font: number) => void
  /** 상태 표시가 붙은 문장 수. */
  marked: number
  onResetAll: () => void
}

/** 설정. 글자 크기, GitHub 문장 저장소, 전체 기록 초기화, 화면 정보, 앱 버전. */
export function SettingsScreen({ db, font, onFont, marked, onResetAll }: Props) {
  const [cfg, setCfg] = useState<GithubConfig | null>(null)
  // 저장 결과. 저장했거나, 값이 틀려 저장하지 못한 이유다.
  const [saved, setSaved] = useState<{ ok: boolean; text: string } | null>(null)
  const [asking, setAsking] = useState(false)

  useEffect(() => {
    void getGithub(db).then(setCfg)
  }, [db])

  const field = (key: keyof GithubConfig, value: string) => {
    if (cfg) setCfg({ ...cfg, [key]: value })
    setSaved(null)
  }

  const save = async () => {
    if (!cfg) return
    const r = cleanConfig(cfg)
    if ('error' in r) {
      setSaved({ ok: false, text: r.error })
      return
    }
    await setGithub(db, r.cfg)
    setCfg(r.cfg)
    setSaved({ ok: true, text: '저장했습니다.' })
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

        <section class="panel" aria-label="앱 정보">
          <h2>앱 정보</h2>
          <ScreenInfo />
          <p class="level-count">버전 {__APP_VERSION__}</p>
        </section>
      </div>

      <section class="panel" aria-label="GitHub 문장 저장소">
        <h2>GitHub 문장 저장소</h2>
        {cfg && (
          <>
            <label class="field">
              <span>소유자/저장소</span>
              <input type="text" value={cfg.repo} autocapitalize="off" autocomplete="off" spellcheck={false} onInput={(e) => field('repo', e.currentTarget.value)} />
            </label>
            <label class="field">
              <span>브랜치</span>
              <input type="text" value={cfg.branch} autocapitalize="off" autocomplete="off" spellcheck={false} onInput={(e) => field('branch', e.currentTarget.value)} />
            </label>
            <label class="field">
              <span>폴더 경로 (루트면 비워 둡니다)</span>
              <input type="text" value={cfg.path} autocapitalize="off" autocomplete="off" spellcheck={false} onInput={(e) => field('path', e.currentTarget.value)} />
            </label>
            <label class="field">
              <span>토큰 (공개 저장소면 비워 둡니다)</span>
              <input type="password" value={cfg.token} autocomplete="off" onInput={(e) => field('token', e.currentTarget.value)} />
            </label>
            <p class="level-count">토큰은 이 기기에만 저장합니다.</p>
            <button type="button" class="start" onClick={() => void save()}>
              저장
            </button>
            {saved && <p class={'summary' + (saved.ok ? '' : ' bad')}>{saved.text}</p>}
          </>
        )}
      </section>
    </main>
  )
}
