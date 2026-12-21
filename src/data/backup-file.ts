import { exportBackup } from './backup.ts'
import type { Backup } from './backup.ts'
import type { AppDb } from './db.ts'

/**
 * 정해 둔 백업 파일. 백업할 때마다 이 파일 하나를 덮어쓰므로 파일이 늘지 않고, 복원할 때 다시 찾지 않아도 된다.
 * handle은 브라우저가 준 파일 손잡이다. settings에 그대로 저장해 두면 앱을 다시 열어도 같은 파일을 가리킨다.
 */
export interface BackupLink {
  handle: FileSystemFileHandle
  /** 마지막으로 이 파일에 백업한 시각(ms). */
  savedAt?: number
}

/** 파일을 정해 두고 덮어쓰는 기능(File System Access API)을 이 브라우저가 지원하는지. */
export const canLinkFile = (): boolean => 'showSaveFilePicker' in self && 'showOpenFilePicker' in self

export const getLink = async (db: AppDb): Promise<BackupLink | undefined> => (await db.get('settings', 'backupFile')) as BackupLink | undefined
export const setLink = (db: AppDb, link: BackupLink) => db.put('settings', link, 'backupFile')
/** 백업 파일을 잊는다. 파일은 지우지 않는다. */
export const clearLink = (db: AppDb) => db.delete('settings', 'backupFile')

/** 파일 선택 창을 연다. 고르지 않고 닫으면 null이다. */
async function pick(open: () => Promise<FileSystemFileHandle | undefined>): Promise<FileSystemFileHandle | null> {
  try {
    return (await open()) ?? null
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return null
    throw err
  }
}

/** 새 백업 파일을 둘 곳과 이름을 고르게 한다. */
export const pickNewFile = () =>
  pick(() => showSaveFilePicker({ suggestedName: 'syntax-backup.json', types: [{ description: '구문 분석 백업', accept: { 'application/json': ['.json'] } }] }))

/**
 * 이미 있는 백업 파일을 고르게 한다.
 * 파일 종류로 걸러 내지 않는다. Android의 파일 선택기가 파일의 종류를 다르게 알고 있으면 고를 수 없게 막아서다.
 */
export const pickExistingFile = () => pick(async () => (await showOpenFilePicker())[0])

/** 저장해 둔 손잡이는 앱을 다시 열면 권한이 풀려 있을 수 있다. 사용자가 버튼을 누른 직후에 불러야 브라우저가 권한을 묻는다. */
async function allow(handle: FileSystemFileHandle, mode: 'read' | 'readwrite'): Promise<void> {
  if ((await handle.queryPermission({ mode })) === 'granted') return
  if ((await handle.requestPermission({ mode })) !== 'granted') {
    throw new Error(mode === 'read' ? '백업 파일을 읽을 권한을 받지 못했습니다.' : '백업 파일에 쓸 권한을 받지 못했습니다.')
  }
}

/** 이 기기의 기록으로 백업 파일을 덮어쓰고, 그 파일을 정해 둔 백업 파일로 저장한다. */
export async function saveToFile(db: AppDb, handle: FileSystemFileHandle): Promise<{ backup: Backup; link: BackupLink }> {
  await allow(handle, 'readwrite')
  const backup = await exportBackup(db)
  const out = await handle.createWritable()
  await out.write(JSON.stringify(backup))
  // 닫아야 파일에 적힌다.
  await out.close()
  const link: BackupLink = { handle, savedAt: backup.exportedAt }
  await setLink(db, link)
  return { backup, link }
}

export async function readFromFile(handle: FileSystemFileHandle): Promise<string> {
  await allow(handle, 'read')
  return (await handle.getFile()).text()
}
