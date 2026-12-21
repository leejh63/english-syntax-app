/**
 * 저장할 파일을 파일 선택 창으로 고르는 기능(File System Access API의 `showSaveFilePicker`)을 이 브라우저가 지원하는지.
 * 지원하면 백업할 때 전에 만든 백업 파일을 골라 덮어쓸 수 있어 파일이 늘지 않는다.
 */
export const canPickFile = (): boolean => 'showSaveFilePicker' in self

/**
 * 백업을 저장할 파일을 고르게 한다. 이미 있는 파일을 고르면 그 파일을 덮어쓰게 된다.
 * 버튼을 누른 직후에만 창을 열 수 있으므로 다른 일을 기다리기 전에 부른다.
 * 고른 파일의 손잡이는 저장해 두지 않는다. Android Chrome은 손잡이의 권한을 다음 실행까지 유지하지 않는다(https://issues.chromium.org/issues/40101963).
 * @returns 고르지 않고 창을 닫았으면 null
 */
export async function pickSaveFile(): Promise<FileSystemFileHandle | null> {
  try {
    return await showSaveFilePicker({
      suggestedName: 'syntax-backup.json',
      types: [{ description: '구문 분석 백업', accept: { 'application/json': ['.json'] } }],
    })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return null
    throw err
  }
}

/** 고른 파일의 내용을 주어진 글로 바꾼다. */
export async function writeFile(handle: FileSystemFileHandle, text: string): Promise<void> {
  const out = await handle.createWritable()
  await out.write(text)
  // 닫아야 파일에 적힌다.
  await out.close()
}
