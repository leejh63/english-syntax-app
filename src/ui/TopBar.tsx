import { ScreenInfo } from './ScreenInfo.tsx'

interface Props {
  title: string
  /** 있으면 뒤로 가기 버튼을 보여 준다. */
  onBack?: () => void
  onFont: () => void
}

export function TopBar({ title, onBack, onFont }: Props) {
  return (
    <header class="top">
      {onBack && (
        <button type="button" class="iconbtn" aria-label="뒤로" onClick={onBack}>
          ←
        </button>
      )}
      <h1 class="brand">{title}</h1>
      <ScreenInfo />
      <button type="button" class="iconbtn" aria-label="글자 크기 바꾸기" onClick={onFont}>
        가
      </button>
    </header>
  )
}
