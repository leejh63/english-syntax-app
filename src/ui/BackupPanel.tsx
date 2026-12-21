import { useEffect, useRef, useState } from 'preact/hooks'
import { canLinkFile, clearLink, getLink, pickExistingFile, pickNewFile, readFromFile, saveToFile, setLink } from '../data/backup-file.ts'
import type { BackupLink } from '../data/backup-file.ts'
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

/**
 * 백업. 브라우저가 지원하면 백업 파일 하나를 정해 두고 그 파일에 덮어쓰고 그 파일에서 복원한다.
 * 지원하지 않으면 백업할 때마다 파일을 내려받고, 복원할 때 파일을 고른다.
 */
export function BackupPanel({ db, onRestored }: Props) {
  const linkable = canLinkFile()
  const [link, setLinkState] = useState<BackupLink | null>(null)
  const [busy, setBusy] = useState(false)
  // 백업이나 복원의 결과.
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const picker = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (linkable) void getLink(db).then((l) => setLinkState(l ?? null))
  }, [db, linkable])

  const run = async (work: () => Promise<void>) => {
    setBusy(true)
    try {
      await work()
    } catch (err) {
      setNote({ ok: false, text: '처리하지 못했습니다. (' + (err instanceof Error ? err.message : String(err)) + ')' })
    }
    setBusy(false)
  }

  /** 백업 파일의 글을 이 기기의 기록에 합친다. 백업 파일이 아니면 false다. */
  const restoreText = async (text: string): Promise<boolean> => {
    const read = readBackup(text)
    if ('error' in read) {
      setNote({ ok: false, text: read.error })
      return false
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
    return true
  }

  const saveTo = async (handle: FileSystemFileHandle) => {
    const r = await saveToFile(db, handle)
    setLinkState(r.link)
    setNote({ ok: true, text: `${handle.name}에 진도 ${r.backup.progress.length}개와 풀이 기록 ${r.backup.attempts.length}개를 백업했습니다.` })
  }

  const createFile = () =>
    run(async () => {
      const handle = await pickNewFile()
      if (handle) await saveTo(handle)
    })

  // 고른 파일이 백업 파일일 때만 정해 둔다.
  const openFile = () =>
    run(async () => {
      const handle = await pickExistingFile()
      if (!handle || !(await restoreText(await readFromFile(handle)))) return
      const next: BackupLink = { handle }
      await setLink(db, next)
      setLinkState(next)
    })

  const forget = () =>
    run(async () => {
      await clearLink(db)
      setLinkState(null)
      setNote(null)
    })

  const exportFile = () =>
    run(async () => {
      const b = await exportBackup(db)
      download('syntax-backup-' + stamp(b.exportedAt).slice(0, 10) + '.json', JSON.stringify(b))
      setNote({ ok: true, text: `진도 ${b.progress.length}개와 풀이 기록 ${b.attempts.length}개를 내보냈습니다.` })
    })

  const restorePicked = (input: HTMLInputElement) => {
    const file = input.files?.[0]
    // 같은 파일을 다시 골라도 change가 나오게 비운다.
    input.value = ''
    if (file) void run(async () => void (await restoreText(await file.text())))
  }

  return (
    <section class="panel" aria-label="백업">
      <h2>백업</h2>
      <p class="level-count">정답과 틀림 표시, 풀이 기록, 글자 크기를 파일로 저장합니다. 문장과 단어장은 넣지 않습니다.</p>

      {linkable && link && (
        <>
          <p class="level-count">
            백업 파일 {link.handle.name} · {link.savedAt === undefined ? '이 기기에서 아직 백업하지 않음' : '마지막 백업 ' + stamp(link.savedAt)}
          </p>
          <div class="acts">
            <button type="button" class="tb" disabled={busy} onClick={() => void run(() => saveTo(link.handle))}>
              지금 백업
            </button>
            <button type="button" class="tb" disabled={busy} onClick={() => void run(async () => void (await restoreText(await readFromFile(link.handle))))}>
              복원
            </button>
            <button type="button" class="tb" disabled={busy} onClick={() => void forget()}>
              연결 끊기
            </button>
          </div>
        </>
      )}

      {linkable && !link && (
        <>
          <p class="level-count">백업 파일을 하나 정해 두면 백업할 때마다 그 파일에 덮어씁니다.</p>
          <div class="acts">
            <button type="button" class="tb" disabled={busy} onClick={() => void createFile()}>
              새 백업 파일 만들기
            </button>
            <button type="button" class="tb" disabled={busy} onClick={() => void openFile()}>
              있는 백업 파일 열기
            </button>
          </div>
        </>
      )}

      {!linkable && (
        <>
          {/* accept를 두지 않는다. Android의 파일 선택기는 파일의 종류를 다르게 알고 있으면 고를 수 없게 막는다. */}
          <input ref={picker} type="file" hidden onChange={(e) => restorePicked(e.currentTarget)} />
          <div class="acts">
            <button type="button" class="tb" disabled={busy} onClick={() => void exportFile()}>
              내보내기
            </button>
            <button type="button" class="tb" disabled={busy} onClick={() => picker.current?.click()}>
              복원
            </button>
          </div>
        </>
      )}

      {note && <p class={'summary' + (note.ok ? '' : ' bad')}>{note.text}</p>}
    </section>
  )
}
