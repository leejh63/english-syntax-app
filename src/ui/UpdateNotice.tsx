interface Props {
  /** 받아 둔 새 버전으로 바꾸고 화면을 새로 고친다. */
  onApply: () => void
}

/** 새 버전을 받아 두었을 때의 알림. 풀이 화면에는 두지 않는다. */
export function UpdateNotice({ onApply }: Props) {
  return (
    <div class="summary update">
      <span>새 버전이 있습니다.</span>
      <button type="button" class="tb" onClick={onApply}>
        적용
      </button>
    </div>
  )
}
