import { useEffect, useState } from 'preact/hooks'
import type { AppDb } from '../data/db.ts'
import { syncGithub } from '../data/github.ts'
import { listSources } from '../data/packs.ts'
import type { FileReport, SourceView } from '../data/plan.ts'
import { PACKS, fileKind } from '../data/sync.ts'
import { stamp } from './text.ts'

interface Props {
  db: AppDb
  /** 저장된 문장이 바뀐 뒤에 부른다. 끝나면 풀이 목록이 새 문장으로 바뀌어 있다. */
  onChanged: () => Promise<void>
}

const message = (err: unknown) => (err instanceof Error ? err.message : String(err))
const stored = (r: FileReport) => r.added + r.updated + r.pending > 0

/** 팩 관리. 문장 저장소에서 바뀐 문장을 받고, 받아 둔 파일을 보여 준다. 문장을 넣고 지우는 일은 저장소에서만 한다. */
export function PackScreen({ db, onChanged }: Props) {
  const [sources, setSources] = useState<SourceView[]>([])
  const [busy, setBusy] = useState(false)
  const [reports, setReports] = useState<FileReport[] | null>(null)
  // 업데이트 확인의 요약. 파일별 결과 위에 보여 준다.
  const [note, setNote] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    listSources(db).then(setSources, (err: unknown) => setError(message(err)))
  }, [db])

  const update = async () => {
    setBusy(true)
    setError(null)
    setNote(null)
    try {
      const r = await syncGithub(db)
      if (r.error) setError(r.error)
      // 파일 목록도 받지 못했으면 결과로 보여 줄 것이 없다.
      if (r.error && !r.files.length && !r.unchanged && !r.removed.length) {
        setReports(null)
      } else {
        setReports(r.files)
        setNote(
          `받은 파일 ${r.files.length} · 그대로인 파일 ${r.unchanged} · 지운 파일 ${r.removed.length}` +
            (r.removed.length ? ` (${r.removed.join(', ')})` : ''),
        )
      }
      // 도중에 실패했어도 화면을 저장소의 실제 상태로 맞춘다.
      await onChanged()
      setSources(await listSources(db))
    } catch (err) {
      setError('처리하지 못했습니다. (' + message(err) + ')')
    }
    setBusy(false)
  }

  return (
    <main class="page split">
      <div class="col">
        <section class="panel" aria-label="업데이트">
          <button type="button" class="start" disabled={busy} onClick={() => void update()}>
            문장·단어 저장소 업데이트 확인
          </button>
          <p class="level-count">
            {PACKS.repo} · {PACKS.branch}
          </p>
        </section>

        {error && <p class="summary bad">{error}</p>}

        {reports && (
          <section class="panel" aria-label="업데이트 결과">
            <h2>업데이트 결과</h2>
            {note && <p class="level-count">{note}</p>}
            <ul class="files">
              {reports.map((r) => (
                <li key={r.file} class="file">
                  <div class="file-info">
                    <span class="file-name">{r.file}</span>
                    <span class="level-count">
                      {!stored(r)
                        ? `읽을 수 있는 내용이 없어 저장하지 않았습니다. 건너뜀 ${r.skipped.length}`
                        : fileKind(r.file) === 'vocab'
                          ? `추가 ${r.added} · 갱신 ${r.updated} · 지움 ${r.removed} · 건너뜀 ${r.skipped.length}`
                          : `추가 ${r.added} · 갱신 ${r.updated} · 주석 대기 ${r.pending} · 지움 ${r.removed} · 건너뜀 ${r.skipped.length}`}
                    </span>
                    {r.skipped.length > 0 && (
                      <ul class="skips">
                        {r.skipped.map((s) => (
                          <li key={s.at}>
                            {s.at}번째 {r.unit === 'line' ? '줄' : '항목'}
                            {s.id ? ` (${s.id})` : ''}: {s.reason}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <section class="panel" aria-label="받아 둔 팩">
        <h2>받아 둔 팩</h2>
        {sources.map((src) => (
          <div key={src.id} class="panel">
            <h3>{src.name}</h3>
            <ul class="files">
              {src.files.map((f) => (
                <li key={f.path} class="file">
                  <div class="file-info">
                    <span class="file-name">{f.path}</span>
                    <span class="level-count">
                      {fileKind(f.path) === 'vocab' ? `단어와 표현 ${f.vocab}` : `문장 ${f.items} · 주석 대기 ${f.pending}`} · 건너뜀 {f.skipped}
                      {f.at !== undefined && ' · ' + stamp(f.at)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </main>
  )
}
