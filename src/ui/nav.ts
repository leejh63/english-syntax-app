import { useEffect, useState } from 'preact/hooks'
import type { Session } from '../core/index.ts'

/** 화면. 브라우저 이력에 그대로 넣으므로 값만 담는다. */
export type View =
  | { name: 'levels' }
  | { name: 'packs' }
  | { name: 'settings' }
  | { name: 'level'; level: number }
  | { name: 'vocab'; level: number }
  | { name: 'solve'; session: Session }

const ROOT: View = { name: 'levels' }
const stored = (): View | undefined => (history.state as { view?: View } | null)?.view

/**
 * 앱을 열 때의 화면을 정하고 이력을 맞춘다.
 * draft는 풀다가 닫은 묶음이다. 있으면 풀이 화면에서 시작한다.
 */
export function bootView(draft: Session | null): View {
  const cur = stored()
  if (draft) {
    const solve: View = { name: 'solve', session: draft }
    if (cur) {
      history.replaceState({ view: solve }, '')
    } else {
      // 새로 연 경우. 뒤로 가기가 문장 목록, 레벨 목록 순으로 돌아가도록 이력을 쌓는다.
      history.replaceState({ view: ROOT }, '')
      history.pushState({ view: { name: 'level', level: draft.level } }, '')
      history.pushState({ view: solve }, '')
    }
    return solve
  }
  // 풀던 묶음이 없는데 이력이 풀이 화면이면 그 레벨의 문장 목록으로 바꾼다.
  const view: View = !cur ? ROOT : cur.name === 'solve' ? { name: 'level', level: cur.session.level } : cur
  history.replaceState({ view }, '')
  return view
}

export interface Nav {
  view: View
  /** 새 화면으로 들어간다. 뒤로 가기로 돌아올 수 있다. */
  push: (v: View) => void
  /** 지금 화면을 바꾼다. 이력은 늘지 않는다. */
  replace: (v: View) => void
  back: () => void
}

/** 화면 전환을 브라우저 이력에 얹는다. 기기의 뒤로 가기 버튼이 앱 안에서 동작한다. */
export function useNav(initial: View): Nav {
  const [view, setView] = useState(initial)
  useEffect(() => {
    const on = () => setView(stored() ?? ROOT)
    addEventListener('popstate', on)
    return () => removeEventListener('popstate', on)
  }, [])
  return {
    view,
    push: (v) => {
      history.pushState({ view: v }, '')
      setView(v)
    },
    replace: (v) => {
      history.replaceState({ view: v }, '')
      setView(v)
    },
    back: () => history.back(),
  }
}
