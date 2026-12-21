import type { LoadResult, Skipped } from '../core/index.ts'
import type { FileRecord, SourceRecord } from './db.ts'

/** 파일 하나를 가져온 결과. 가져오기 보고서에 쓴다. */
export interface FileReport {
  file: string
  /** 풀이 목록에 새로 들어온 문장 수. */
  added: number
  /** 풀이 목록에 이미 있던 id라서 내용을 바꾼 문장 수. */
  updated: number
  /** 정답 구조가 없어 주석 대기로 둔 문장 수. */
  pending: number
  /** 전에는 이 파일에 있었는데 이번에는 없어서 지운 문장 수. */
  removed: number
  skipped: Skipped[]
  /** skipped의 at이 세는 것. */
  unit: LoadResult['unit']
}

export interface ImportPlan {
  /** 저장소를 바꿀지. 읽을 수 있는 문장이 하나도 없는 파일은 저장하지 않는다. */
  store: boolean
  /** 지울 문장 id. */
  remove: string[]
  report: FileReport
}

/**
 * 파일 하나를 읽은 결과로 저장소를 어떻게 바꿀지 정한다.
 * 같은 출처의 같은 파일을 다시 가져오면 그 파일의 내용이 새 내용으로 바뀐다.
 * @param known 가져오기 전에 풀이 목록에 있던 문장 id
 * @param owned 같은 출처의 같은 파일에서 전에 들어온 문장 id. 주석 대기 문장도 포함한다
 */
export function planImport(file: string, loaded: LoadResult, known: ReadonlySet<string>, owned: readonly string[]): ImportPlan {
  const store = loaded.items.length + loaded.pending.length > 0
  const now = new Set([...loaded.items.map((it) => it.id), ...loaded.pending.map((p) => p.id)])
  // 읽을 수 있는 문장이 없는 파일로 기존 문장을 지우지 않는다.
  const remove = store ? owned.filter((id) => !now.has(id)) : []
  const updated = loaded.items.filter((it) => known.has(it.id)).length
  return {
    store,
    remove,
    report: {
      file,
      added: loaded.items.length - updated,
      updated,
      pending: loaded.pending.length,
      removed: remove.length,
      skipped: loaded.skipped,
      unit: loaded.unit,
    },
  }
}

/** 팩 관리 화면에 보여 줄 파일. 문장 수와 주석 대기 수는 지금 저장소에 있는 수다. */
export interface FileView extends FileRecord {
  items: number
  pending: number
}

export interface SourceView {
  id: string
  kind: SourceRecord['kind']
  name: string
  files: FileView[]
}

const KIND_ORDER: SourceRecord['kind'][] = ['seed', 'local', 'github']

interface Owned {
  sourceId: string
  file: string
}

/** 출처와 파일마다 지금 들어 있는 문장 수를 센다. 다른 파일이 같은 id를 가져가면 수가 줄어든다. */
export function sourceViews(sources: readonly SourceRecord[], items: readonly Owned[], pending: readonly Owned[]): SourceView[] {
  const key = (sourceId: string, file: string) => sourceId + '\n' + file
  const count = (recs: readonly Owned[]) => {
    const map = new Map<string, number>()
    for (const r of recs) map.set(key(r.sourceId, r.file), (map.get(key(r.sourceId, r.file)) ?? 0) + 1)
    return map
  }
  const itemCount = count(items)
  const pendingCount = count(pending)
  return [...sources]
    .sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.name.localeCompare(b.name))
    .map((src) => ({
      id: src.id,
      kind: src.kind,
      name: src.name,
      files: [...src.files]
        .sort((a, b) => a.path.localeCompare(b.path))
        .map((f) => ({ ...f, items: itemCount.get(key(src.id, f.path)) ?? 0, pending: pendingCount.get(key(src.id, f.path)) ?? 0 })),
    }))
}
