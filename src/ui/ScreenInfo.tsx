import { useEffect, useState } from 'preact/hooks'
import { WIDE_QUERY } from './Solve.tsx'

const read = () => ({ w: innerWidth, h: innerHeight, dpr: devicePixelRatio || 1, wide: matchMedia(WIDE_QUERY).matches })

/** 화면 폭과 높이, 배율, 현재 배치. 기준 폭을 정할 때 기기에서 읽는 값이다. */
export function ScreenInfo() {
  const [v, setV] = useState(read)
  useEffect(() => {
    const on = () => setV(read())
    addEventListener('resize', on)
    return () => removeEventListener('resize', on)
  }, [])
  return (
    <p class="vp" aria-label="화면 정보">
      화면 {v.w}×{v.h}
      <br />
      배율 {v.dpr.toFixed(2)} · {v.wide ? '두 단' : '한 단'}
    </p>
  )
}
