import { useRef, useState } from 'preact/hooks'
import { exportBackup, readBackup, restoreBackup } from '../data/backup.ts'
import type { AppDb } from '../data/db.ts'
import { stamp } from './text.ts'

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
  /** 백업을 복원한 뒤에 부른다. 끝나면 화면의 진도와 글자 크기가 저장된 값으로 바뀌어 있다. */
  onRestored: () => Promise<void>
}

/** 백업. 내려받기로 파일을 만들고, 복원할 때는 파일 입력으로 고른다. */
export function BackupPanel({ db, onRestored }: Props) {
  const [busy, setBusy] = useState(false)
  // 백업이나 복원의 결과.
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const picker = useRef<HTMLInputElement>(null)

  const run = async (work: () => Promise<void>) => {
    setBusy(true)
    try {
      await work()
    } catch (err) {
      setNote({ ok: false, text: '처리하지 못했습니다. (' + (err instanceof Error ? err.message : String(err)) + ')' })
    }
    setBusy(false)
  }

  const backup = () =>
    run(async () => {
      const b = await exportBackup(db)
      const name = 'syntax-backup-' + stamp(b.exportedAt).slice(0, 10) + '.json'
      download(name, JSON.stringify(b))
      setNote({ ok: true, text: `진도 ${b.progress.length}개와 풀이 기록 ${b.attempts.length}개를 ${name}으로 내려받았습니다.` })
    })

  const restore = (input: HTMLInputElement) => {
    const file = input.files?.[0]
    // 같은 파일을 다시 골라도 change가 나오게 비운다.
    input.value = ''
    if (!file) return
    void run(async () => {
      const read = readBackup(await file.text())
      if ('error' in read) {
        setNote({ ok: false, text: read.error })
        return
      }
      const r = await restoreBackup(db, read.backup)
      await onRestored()
      setNote({
        ok: true,
        text:
          `진도 ${r.progress}개와 풀이 기록 ${r.attempts}개를 복원했습니다.` +
          (r.kept ? ` 이 기기의 기록이 같거나 더 새로운 진도 ${r.kept}개는 그대로 두었습니다.` : '') +
          (read.skipped ? ` 읽지 못한 기록 ${read.skipped}개는 뺐습니다.` : ''),
      })
    })
  }

  return (
    <section class="panel" aria-label="백업">
      <h2>백업</h2>
      <p class="level-count">정답과 틀림 표시, 풀이 기록, 글자 크기를 파일로 내려받습니다. 문장과 단어장은 넣지 않습니다.</p>
      <p class="level-count">파일 하나에 기록 전체가 들어가므로 가장 최근 파일만 남기면 됩니다.</p>
      {/* accept를 두지 않는다. Android의 파일 선택기는 파일의 종류를 다르게 알고 있으면 고를 수 없게 막는다. */}
      <input ref={picker} type="file" hidden onChange={(e) => restore(e.currentTarget)} />
      <div class="acts">
        <button type="button" class="tb" disabled={busy} onClick={() => void backup()}>
          백업
        </button>
        <button type="button" class="tb" disabled={busy} onClick={() => picker.current?.click()}>
          복원
        </button>
      </div>
      {note && <p class={'summary' + (note.ok ? '' : ' bad')}>{note.text}</p>}
    </section>
  )
}
