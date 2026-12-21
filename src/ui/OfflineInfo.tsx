import { useEffect, useState } from 'preact/hooks'

/** 서비스 워커가 앱 파일을 캐시해 두었는지. 비행기 모드로 확인하기 전에 기기에서 읽는 값이다. */
export function OfflineInfo() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    // 서비스 워커는 앱 파일을 다 캐시한 뒤에 활성 상태가 된다. 보안 연결이 아니면 serviceWorker가 없다.
    void navigator.serviceWorker?.ready.then(() => setReady(true))
  }, [])
  return <p class="level-count">오프라인 사용 {ready ? '준비됨' : '준비 안 됨'}</p>
}
