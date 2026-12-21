import type { FileRecord } from './db.ts'

/** GitHub 문장 저장소의 위치. token은 비공개 저장소에만 쓴다. */
export interface GithubConfig {
  /** 소유자/저장소 */
  repo: string
  branch: string
  /** 문장 파일이 있는 폴더. 저장소의 루트면 빈 문자열이다. */
  path: string
  token: string
}

export const DEFAULT_GITHUB: GithubConfig = { repo: 'leejh63/english-syntax-packs', branch: 'main', path: '', token: '' }

/** 입력한 설정을 다듬는다. 쓸 수 없는 값이면 이유를 돌려준다. */
export function cleanConfig(input: GithubConfig): { cfg: GithubConfig } | { error: string } {
  const cfg: GithubConfig = {
    repo: input.repo.trim(),
    branch: input.branch.trim(),
    path: input.path.trim().replace(/^\/+|\/+$/g, ''),
    token: input.token.trim(),
  }
  if (!/^[\w.-]+\/[\w.-]+$/.test(cfg.repo)) return { error: '저장소는 소유자/저장소 모양으로 적습니다.' }
  if (!cfg.branch) return { error: '브랜치를 적습니다.' }
  return { cfg }
}

/** 폴더 목록 또는 그 안의 파일 하나를 가리키는 API 주소. */
export function contentsUrl(cfg: GithubConfig, file?: string): string {
  const parts = [...cfg.path.split('/'), ...(file === undefined ? [] : [file])].filter(Boolean).map(encodeURIComponent)
  return `https://api.github.com/repos/${cfg.repo}/contents${parts.length ? '/' + parts.join('/') : ''}?ref=${encodeURIComponent(cfg.branch)}`
}

/** 저장소에 있는 문장 파일. sha는 내용이 바뀌면 달라지는 값이다. */
export interface RemoteFile {
  name: string
  sha: string
}

/** 폴더 목록 응답에서 문장 파일(level-*.jsonl)만 고른다. */
export function packFiles(listing: unknown): RemoteFile[] {
  if (!Array.isArray(listing)) throw new Error('폴더 경로가 폴더를 가리키지 않습니다.')
  const out: RemoteFile[] = []
  for (const e of listing as { type?: unknown; name?: unknown; sha?: unknown }[]) {
    if (e?.type === 'file' && typeof e.name === 'string' && typeof e.sha === 'string' && /^level-.*\.jsonl$/.test(e.name)) {
      out.push({ name: e.name, sha: e.sha })
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name))
}

export interface SyncPlan {
  /** 새로 생겼거나 내용이 바뀌어 받아야 하는 파일. */
  fetch: RemoteFile[]
  /** 저장소에서 사라져 지울 파일. */
  remove: string[]
  /** 그대로라서 받지 않는 파일 수. */
  unchanged: number
}

/** 저장소의 파일 목록과 전에 받아 둔 파일을 견주어 할 일을 정한다. */
export function planSync(remote: readonly RemoteFile[], stored: readonly FileRecord[]): SyncPlan {
  const have = new Map(stored.map((f) => [f.path, f.sha]))
  const names = new Set(remote.map((f) => f.name))
  const fetch = remote.filter((f) => have.get(f.name) !== f.sha)
  return { fetch, remove: stored.filter((f) => !names.has(f.path)).map((f) => f.path), unchanged: remote.length - fetch.length }
}

/**
 * 실패한 응답을 화면에 보여 줄 말로 바꾼다.
 * @param remaining x-ratelimit-remaining 헤더
 * @param reset x-ratelimit-reset 헤더. 한도가 풀리는 시각(초)이다
 */
export function explainFailure(status: number, remaining: string | null, reset: string | null, hasToken: boolean): string {
  if ((status === 403 || status === 429) && remaining === '0') {
    const at = new Date(Number(reset) * 1000)
    const when = Number(reset) > 0 ? ` ${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')} 이후에 다시 시도하세요.` : ''
    return '요청 한도를 넘었습니다.' + when
  }
  if (status === 401) return '토큰이 올바르지 않습니다.'
  if (status === 404) {
    return '저장소, 브랜치, 폴더 가운데 찾을 수 없는 것이 있습니다. ' + (hasToken ? '토큰에 이 저장소를 읽을 권한이 있는지 확인하세요.' : '비공개 저장소라면 토큰이 필요합니다.')
  }
  return `GitHub가 요청을 받아들이지 않았습니다(${status}).`
}
