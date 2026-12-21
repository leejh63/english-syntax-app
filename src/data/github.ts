import type { AppDb } from './db.ts'
import { GITHUB, importText, removePack } from './packs.ts'
import type { FileReport } from './plan.ts'
import { contentsUrl, explainFailure, packFiles, planSync } from './sync.ts'
import type { GithubConfig } from './sync.ts'

/** 업데이트 확인 한 번의 결과. */
export interface SyncReport {
  /** 새로 받은 파일. */
  files: FileReport[]
  /** 그대로라서 받지 않은 파일 수. */
  unchanged: number
  /** 저장소에서 사라져 지운 파일. */
  removed: string[]
  /** 도중에 멈춘 이유. 그 전에 받은 파일은 저장되어 있다. */
  error?: string
}

/**
 * GitHub REST API의 contents 주소를 읽는다. 공개 저장소는 토큰 없이 읽는다.
 * API 버전 헤더는 보내지 않는다. 토큰이 없을 때 브라우저가 사전 요청 없이 바로 호출하게 하기 위해서다.
 */
async function request(cfg: GithubConfig, file?: string): Promise<Response> {
  const headers: Record<string, string> = { Accept: file === undefined ? 'application/vnd.github+json' : 'application/vnd.github.raw+json' }
  if (cfg.token) headers.Authorization = 'Bearer ' + cfg.token
  let res: Response
  try {
    // GitHub는 응답을 60초 동안 캐시하게 한다. 방금 고친 파일이 바로 보이도록 캐시를 쓰지 않는다.
    res = await fetch(contentsUrl(cfg, file), { headers, cache: 'no-store' })
  } catch {
    throw new Error('GitHub에 연결할 수 없습니다. 네트워크를 확인하세요.')
  }
  if (!res.ok) throw new Error(explainFailure(res.status, res.headers.get('x-ratelimit-remaining'), res.headers.get('x-ratelimit-reset'), cfg.token !== ''))
  return res
}

/**
 * 저장소의 문장 파일을 확인해 바뀐 파일만 받는다. 저장소에서 사라진 파일의 문장은 지운다.
 * 도중에 실패하면 그때까지 받은 것은 두고 이유를 error에 담는다.
 */
export async function syncGithub(db: AppDb, cfg: GithubConfig): Promise<SyncReport> {
  const report: SyncReport = { files: [], unchanged: 0, removed: [] }
  try {
    const remote = packFiles(await (await request(cfg)).json())
    const plan = planSync(remote, (await db.get('sources', GITHUB.id))?.files ?? [])
    report.unchanged = plan.unchanged
    for (const f of plan.fetch) {
      const text = await (await request(cfg, f.name)).text()
      report.files.push(await importText(db, GITHUB, f.name, text, { at: Date.now(), sha: f.sha }))
    }
    for (const file of plan.remove) {
      await removePack(db, GITHUB.id, file)
      report.removed.push(file)
    }
  } catch (err) {
    report.error = err instanceof Error ? err.message : String(err)
  }
  return report
}
