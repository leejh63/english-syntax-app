import { openDB } from 'idb'
import type { DBSchema, IDBPDatabase } from 'idb'
import type { Part, Progress, RawItem, VocabEntry } from '../core/index.ts'

/** 출처 안의 파일 하나. 문장 수와 주석 대기 수는 저장하지 않고 items와 pending에서 센다. */
export interface FileRecord {
  path: string
  /** 받은 시각(ms). 내장 문장에는 없다. */
  at?: number
  /** 받을 때 건너뛴 문장 수. */
  skipped: number
  /** GitHub가 준 변경 식별값. 저장소의 값과 다르면 다시 받는다. 내장 문장에는 없다. */
  sha?: string
}

/** 문장이 들어온 곳. seed는 앱에 내장된 문장, github는 문장 저장소에서 받은 문장이다. */
export interface SourceRecord {
  id: string
  kind: 'seed' | 'github'
  name: string
  files: FileRecord[]
}

export interface ItemRecord {
  /** 문장 id. 앱 전체에서 하나뿐이다. */
  id: string
  sourceId: string
  file: string
  /** 파일 안에서의 순서. 레벨 화면의 번호를 정한다. */
  line: number
  level: number
  /** 팩에 적힌 원본. 앱을 시작할 때마다 다시 검증해서 쓴다. */
  raw: RawItem
}

/** 원문만 있고 정답 구조가 없는 문장. */
export interface PendingRecord {
  id: string
  sourceId: string
  file: string
  line: number
  level: number
  text: string
}

export interface VocabRecord {
  /** 항목 id. 앱 전체에서 하나뿐이다. */
  id: string
  file: string
  /** 파일 안에서의 순서. 단어장에 나오는 순서를 정한다. */
  line: number
  level: number
  /** 파일에 적힌 원본. 앱을 시작할 때마다 다시 검증해서 쓴다. */
  raw: VocabEntry
}

export interface AttemptRecord {
  id?: number
  itemId: string
  at: number
  user: Part[]
  exact: number
  total: number
  perfect: boolean
  revealed: boolean
  /** 문장이 나온 뒤 채점까지 걸린 시간. */
  ms: number
}

interface Schema extends DBSchema {
  sources: { key: string; value: SourceRecord }
  items: { key: string; value: ItemRecord; indexes: { sourceId: string } }
  pending: { key: string; value: PendingRecord; indexes: { sourceId: string } }
  progress: { key: string; value: Progress }
  attempts: { key: number; value: AttemptRecord }
  settings: { key: string; value: unknown }
  vocab: { key: string; value: VocabRecord; indexes: { file: string } }
}

export type AppDb = IDBPDatabase<Schema>

export function openAppDb(): Promise<AppDb> {
  return openDB<Schema>('english-syntax-app', 4, {
    // 이미 쓰고 있는 기기는 자기 판 다음부터만 거친다.
    upgrade(db, oldVersion, _newVersion, tx) {
      if (oldVersion < 1) {
        db.createObjectStore('sources', { keyPath: 'id' })
        db.createObjectStore('items', { keyPath: 'id' }).createIndex('sourceId', 'sourceId')
        db.createObjectStore('pending', { keyPath: 'id' }).createIndex('sourceId', 'sourceId')
        db.createObjectStore('progress', { keyPath: 'itemId' })
        db.createObjectStore('attempts', { keyPath: 'id', autoIncrement: true })
        db.createObjectStore('settings')
      }
      if (oldVersion < 2) db.createObjectStore('vocab', { keyPath: 'id' }).createIndex('file', 'file')
      // 2판과 3판에서 백업 파일을 골라 쓰려고 두던 값을 지운다. 4판부터 백업은 내려받기만 한다.
      if (oldVersion < 4) {
        void tx.objectStore('settings').delete('backupFile')
        void tx.objectStore('settings').delete('writeRefused')
      }
    },
  })
}
