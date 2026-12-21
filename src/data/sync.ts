import type { FileRecord } from './db.ts'

/** 문장 저장소. 앱은 이 공개 저장소의 루트만 읽는다. */
export const PACKS = { repo: 'leejh63/english-syntax-packs', branch: 'main' }

/** 저장소 루트의 파일 목록 또는 그 안의 파일 하나를 가리키는 API 주소. */
export function contentsUrl(file?: string): string {
  return `https://api.github.com/repos/${PACKS.repo}/contents${file === undefined ? '' : '/' + encodeURIComponent(file)}?ref=${PACKS.branch}`
}

/** 저장소에서 받는 파일. sha는 내용이 바뀌면 달라지는 값이다. */
export interface RemoteFile {
  name: string
  sha: string
}

/** 파일 이름으로 종류를 가린다. 문장 파일은 level-*.jsonl, 단어장 파일은 vocab-*.jsonl이고 나머지는 받지 않는다. */
export function fileKind(name: string): 'pack' | 'vocab' | null {
  return /^level-.*\.jsonl$/.test(name) ? 'pack' : /^vocab-.*\.jsonl$/.test(name) ? 'vocab' : null
}

/** 파일 목록 응답에서 문장 파일과 단어장 파일만 고른다. 이름 순이라 문장 파일이 먼저 온다. */
export function remoteFiles(listing: unknown): RemoteFile[] {
  if (!Array.isArray(listing)) throw new Error('문장 저장소의 파일 목록을 읽을 수 없습니다.')
  const out: RemoteFile[] = []
  for (const e of listing as { type?: unknown; name?: unknown; sha?: unknown }[]) {
    if (e?.type === 'file' && typeof e.name === 'string' && typeof e.sha === 'string' && fileKind(e.name)) {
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
export function explainFailure(status: number, remaining: string | null, reset: string | null): string {
  if ((status === 403 || status === 429) && remaining === '0') {
    const at = new Date(Number(reset) * 1000)
    const when = Number(reset) > 0 ? ` ${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')} 이후에 다시 시도하세요.` : ''
    return '요청 한도를 넘었습니다.' + when
  }
  if (status === 404) return '문장 저장소를 찾을 수 없습니다.'
  return `GitHub가 요청을 받아들이지 않았습니다(${status}).`
}
