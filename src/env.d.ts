/** 패키지 버전과 빌드한 커밋. vite.config.ts가 넣는다. */
declare const __APP_VERSION__: string

// File System Access API 가운데 TypeScript의 DOM 타입에 아직 없는 부분. 쓰는 것만 적는다.
interface FileSystemHandle {
  queryPermission(descriptor?: { mode?: 'read' | 'readwrite' }): Promise<PermissionState>
  requestPermission(descriptor?: { mode?: 'read' | 'readwrite' }): Promise<PermissionState>
}
declare function showSaveFilePicker(options?: {
  suggestedName?: string
  types?: { description?: string; accept: Record<string, string[]> }[]
}): Promise<FileSystemFileHandle>
declare function showOpenFilePicker(): Promise<FileSystemFileHandle[]>
