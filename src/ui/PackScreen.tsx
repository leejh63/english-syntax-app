import { useEffect, useRef, useState } from 'preact/hooks'
import type { AppDb } from '../data/db.ts'
import { syncGithub } from '../data/github.ts'
import { LOCAL, importText, listSources, removePack } from '../data/packs.ts'
import type { FileReport, SourceView } from '../data/plan.ts'
import { getGithub } from '../data/store.ts'
import { stamp } from './text.ts'

interface Props {
  db: AppDb
  /** 저장된 문장이 바뀐 뒤에 부른다. 끝나면 풀이 목록이 새 문장으로 바뀌어 있다. */
  onChanged: () => Promise<void>
}

/** 지우려는 대상. file이 없으면 출처 전체다. */
interface Target {
  sourceId: string
  file?: string
}

const message = (err: unknown) => (err instanceof Error ? err.message : String(err))
const stored = (r: FileReport) => r.added + r.updated + r.pending > 0

/** 팩 관리. GitHub, 파일, 붙여넣기로 문장을 가져오고, 출처와 파일 단위로 지운다. */
export function PackScreen({ db, onChanged }: Props) {
  const [sources, setSources] = useState<SourceView[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [reports, setReports] = useState<FileReport[] | null>(null)
  // GitHub 업데이트 확인의 요약. 파일별 결과 위에 보여 준다.
  const [note, setNote] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [repo, setRepo] = useState('')
  // 삭제는 한 번 더 확인한다.
  const [ask, setAsk] = useState<Target | null>(null)
  const picker = useRef<HTMLInputElement>(null)

  useEffect(() => {
    listSources(db).then(setSources, (err: unknown) => setError(message(err)))
    void getGithub(db).then((cfg) => setRepo(cfg.repo + ' · ' + cfg.branch + (cfg.path ? ' · ' + cfg.path : '')))
  }, [db])

  /** 저장소를 바꾸는 일을 하고, 도중에 실패해도 화면을 저장소의 실제 상태로 맞춘다. */
  const run = async (work: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    setNote(null)
    try {
      await work()
    } catch (err) {
      setError('처리하지 못했습니다. (' + message(err) + ')')
    }
    try {
      await onChanged()
      setSources(await listSources(db))
    } catch (err) {
      setError('처리하지 못했습니다. (' + message(err) + ')')
    }
    setBusy(false)
  }

  const update = () =>
    run(async () => {
      const r = await syncGithub(db, await getGithub(db))
      if (r.error) setError(r.error)
      // 파일 목록도 받지 못했으면 결과로 보여 줄 것이 없다.
      if (r.error && !r.files.length && !r.unchanged && !r.removed.length) {
        setReports(null)
        return
      }
      setReports(r.files)
      setNote(
        `받은 파일 ${r.files.length} · 그대로인 파일 ${r.unchanged} · 지운 파일 ${r.removed.length}` +
          (r.removed.length ? ` (${r.removed.join(', ')})` : ''),
      )
    })

  const openFiles = (input: HTMLInputElement) => {
    const files = [...(input.files ?? [])]
    // 같은 파일을 다시 골라도 change가 나오게 비운다.
    input.value = ''
    if (!files.length) return
    void run(async () => {
      const out: FileReport[] = []
      for (const f of files) out.push(await importText(db, LOCAL, f.name, await f.text(), { at: Date.now() }))
      setReports(out)
    })
  }

  const paste = () =>
    run(async () => {
      const at = Date.now()
      // 붙여넣기는 이름이 없으므로 시각으로 파일을 구분한다.
      const r = await importText(db, LOCAL, '붙여넣기 ' + stamp(at, true), text, { at })
      setReports([r])
      // 저장된 문장이 없으면 고쳐서 다시 넣을 수 있게 글을 남긴다.
      if (stored(r)) setText('')
    })

  const remove = (t: Target) => {
    setAsk(null)
    setReports(null)
    void run(() => removePack(db, t.sourceId, t.file))
  }

  const confirm = (t: Target, label: string) => (
    <div class="reset">
      <p>{label} 진도 기록은 남습니다.</p>
      <div class="acts">
        <button type="button" class="tb danger" onClick={() => remove(t)}>
          지우기
        </button>
        <button type="button" class="tb" onClick={() => setAsk(null)}>
          취소
        </button>
      </div>
    </div>
  )

  return (
    <main class="page split">
      <div class="col">
        <section class="panel" aria-label="가져오기">
          <h2>가져오기</h2>
          <button type="button" class="start" disabled={busy} onClick={update}>
            GitHub 업데이트 확인
          </button>
          <p class="level-count">{repo}</p>
          {/* accept를 두지 않는다. Android의 파일 선택기는 .jsonl의 종류를 몰라 고를 수 없게 막을 수 있다. */}
          <input ref={picker} type="file" multiple hidden onChange={(e) => openFiles(e.currentTarget)} />
          <button type="button" class="start" disabled={busy} onClick={() => picker.current?.click()}>
            파일 열기
          </button>
          <textarea
            class="paste"
            rows={6}
            value={text}
            aria-label="붙여 넣을 문장"
            placeholder="한 줄에 문장 하나씩 붙여 넣습니다."
            onInput={(e) => setText(e.currentTarget.value)}
          />
          <button type="button" class="start" disabled={busy || !text.trim()} onClick={paste}>
            붙여 넣은 문장 가져오기
          </button>
        </section>

        {error && <p class="summary bad">{error}</p>}

        {reports && (
          <section class="panel" aria-label="가져오기 결과">
            <h2>가져오기 결과</h2>
            {note && <p class="level-count">{note}</p>}
            <ul class="files">
              {reports.map((r) => (
                <li key={r.file} class="file">
                  <div class="file-info">
                    <span class="file-name">{r.file}</span>
                    <span class="level-count">
                      {stored(r)
                        ? `추가 ${r.added} · 갱신 ${r.updated} · 주석 대기 ${r.pending} · 지움 ${r.removed} · 건너뜀 ${r.skipped.length}`
                        : `읽을 수 있는 문장이 없어 저장하지 않았습니다. 건너뜀 ${r.skipped.length}`}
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

      <section class="panel" aria-label="가져온 팩">
        <h2>가져온 팩</h2>
        {sources.map((src) => (
          <div key={src.id} class="panel">
            <h3>{src.name}</h3>
            <ul class="files">
              {src.files.map((f) => {
                const asking = ask?.sourceId === src.id && ask.file === f.path
                return (
                  <li key={f.path} class="file">
                    <div class="file-info">
                      <span class="file-name">{f.path}</span>
                      <span class="level-count">
                        문장 {f.items} · 주석 대기 {f.pending} · 건너뜀 {f.skipped}
                        {f.at !== undefined && ' · ' + stamp(f.at)}
                      </span>
                    </div>
                    {src.kind !== 'seed' && !asking && (
                      <button type="button" class="tb" disabled={busy} onClick={() => setAsk({ sourceId: src.id, file: f.path })}>
                        삭제
                      </button>
                    )}
                    {asking && confirm({ sourceId: src.id, file: f.path }, `이 파일의 문장 ${f.items + f.pending}개를 지웁니다.`)}
                  </li>
                )
              })}
            </ul>
            {src.kind !== 'seed' &&
              src.files.length > 1 &&
              (ask?.sourceId === src.id && ask.file === undefined ? (
                confirm({ sourceId: src.id }, `이 출처의 파일 ${src.files.length}개를 모두 지웁니다.`)
              ) : (
                <div class="acts">
                  <button type="button" class="tb" disabled={busy} onClick={() => setAsk({ sourceId: src.id })}>
                    이 출처 모두 삭제
                  </button>
                </div>
              ))}
          </div>
        ))}
      </section>
    </main>
  )
}
