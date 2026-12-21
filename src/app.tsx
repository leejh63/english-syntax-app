import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { useRegisterSW } from 'virtual:pwa-register/preact'
import seed from './seed/starter.jsonl?raw'
import { advance, applyAttempt, currentId, recordResult, resetTargets, sessionSummary, startSession } from './core/index.ts'
import type { Grade, Item, Mode, Part, ProgressMap, ResetScope, Session, VocabEntry } from './core/index.ts'
import { openAppDb } from './data/db.ts'
import type { AppDb } from './data/db.ts'
import {
  clearAllProgress,
  clearDraft,
  clearProgress,
  getDraft,
  getFont,
  loadItems,
  loadProgress,
  loadVocab,
  saveAttempt,
  setDraft,
  setFont,
  syncSeed,
} from './data/store.ts'
import type { Draft } from './data/store.ts'
import { LevelList } from './ui/LevelList.tsx'
import { LevelScreen } from './ui/LevelScreen.tsx'
import { PackScreen } from './ui/PackScreen.tsx'
import { SettingsScreen } from './ui/SettingsScreen.tsx'
import { Solve } from './ui/Solve.tsx'
import { TopBar } from './ui/TopBar.tsx'
import { VocabScreen } from './ui/VocabScreen.tsx'
import { bootView, useNav } from './ui/nav.ts'
import type { View } from './ui/nav.ts'

const FONT_SIZES = ['18px', '20px', '23px']
const MODE_LABEL: Record<Mode, string> = { seq: '순서대로', random: '무작위', review: '틀린 문장 복습' }

/** 앱을 시작할 때 저장소에서 읽어 온 것. */
interface Boot {
  db: AppDb
  items: Item[]
  vocab: VocabEntry[]
  progress: ProgressMap
  font: number
  /** 풀다가 닫은 묶음. 그 문장이 아직 있을 때만 쓴다. */
  draft: Draft | null
  view: View
}

async function boot(): Promise<Boot> {
  const db = await openAppDb()
  await syncSeed(db, seed)
  const [items, vocab, progress, font, saved] = await Promise.all([loadItems(db), loadVocab(db), loadProgress(db), getFont(db), getDraft(db)])
  const draft = saved && items.some((it) => it.id === currentId(saved.session)) ? saved : null
  if (saved && !draft) await clearDraft(db)
  // 브라우저가 저장소를 임의로 비우지 않도록 요청한다. 거절되어도 앱은 동작한다.
  void navigator.storage?.persist?.()
  return { db, items, vocab, progress, font: font ?? 1, draft, view: bootView(draft?.session ?? null) }
}

export function App() {
  const [state, setState] = useState<Boot | { error: string } | null>(null)
  useEffect(() => {
    boot().then(setState, (err: unknown) => setState({ error: err instanceof Error ? err.message : String(err) }))
  }, [])
  if (!state) return <p class="notice">불러오는 중</p>
  if ('error' in state) return <p class="notice">저장소를 열 수 없습니다. 브라우저의 사이트 데이터 저장이 막혀 있는지 확인하세요. ({state.error})</p>
  return <Main boot={state} />
}

function Main({ boot }: { boot: Boot }) {
  const { db } = boot
  const nav = useNav(boot.view)
  const view = nav.view
  const [items, setItems] = useState(boot.items)
  const [vocab, setVocab] = useState(boot.vocab)
  const [progress, setProgress] = useState(boot.progress)
  const [font, setFontState] = useState(boot.font)
  // 같은 문장을 다시 풀 때 풀이 화면을 새로 만들기 위한 번호다.
  const [round, setRound] = useState(0)
  const [summary, setSummary] = useState<{ level: number; solved: number; correct: number } | null>(null)
  // 앱을 열면서 되살릴 성분. 그 문장을 처음 그릴 때 한 번만 쓴다.
  const restore = useRef(boot.draft ? { id: currentId(boot.draft.session), user: boot.draft.user } : null)
  // 서비스 워커를 등록한다. 새 버전을 받아 두면 needRefresh가 켜지고, 바꾸는 것은 사용자가 누를 때다.
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW()
  const applyUpdate = needRefresh ? () => void updateServiceWorker() : undefined

  const byId = useMemo(() => new Map(items.map((it) => [it.id, it])), [items])
  const idsByLevel = useMemo(() => {
    const map = new Map<number, string[]>()
    for (const it of items) map.set(it.level, [...(map.get(it.level) ?? []), it.id])
    return map
  }, [items])

  const vocabByLevel = useMemo(() => {
    const map = new Map<number, VocabEntry[]>()
    for (const v of vocab) map.set(v.level, [...(map.get(v.level) ?? []), v])
    return map
  }, [vocab])
  const vocabByItem = useMemo(() => {
    const map = new Map<string, VocabEntry[]>()
    for (const v of vocab) map.set(v.from, [...(map.get(v.from) ?? []), v])
    return map
  }, [vocab])

  useEffect(() => {
    document.documentElement.style.setProperty('--fs', FONT_SIZES[font])
  }, [font])

  // 풀이 화면을 벗어나면 풀던 묶음은 끝난 것이다.
  const solving = view.name === 'solve'
  useEffect(() => {
    if (!solving) void clearDraft(db)
  }, [solving, db])

  const changeFont = (next: number) => {
    setFontState(next)
    void setFont(db, next)
  }
  const cycleFont = () => changeFont((font + 1) % FONT_SIZES.length)

  // 저장소에서 파일이 사라지면 그 파일이 덮어썼던 내장 문장을 되살려야 하므로 내장 문장부터 다시 맞춘다.
  const reloadItems = async () => {
    await syncSeed(db, seed)
    setItems(await loadItems(db))
    setVocab(await loadVocab(db))
  }

  const begin = (session: Session | null) => {
    if (!session) return
    restore.current = null
    setSummary(null)
    setRound(0)
    void setDraft(db, { session, user: [] })
    nav.push({ name: 'solve', session })
  }

  if (view.name === 'levels') {
    return (
      <div class="app">
        <TopBar title="구문 분석" onFont={cycleFont} />
        <LevelList
          idsByLevel={idsByLevel}
          progress={progress}
          onOpen={(level) => nav.push({ name: 'level', level })}
          onPacks={() => nav.push({ name: 'packs' })}
          onSettings={() => nav.push({ name: 'settings' })}
          onUpdate={applyUpdate}
        />
      </div>
    )
  }

  if (view.name === 'packs') {
    return (
      <div class="app">
        <TopBar title="팩 관리" onBack={nav.back} onFont={cycleFont} />
        <PackScreen db={db} onChanged={reloadItems} />
      </div>
    )
  }

  if (view.name === 'settings') {
    return (
      <div class="app">
        <TopBar title="설정" onBack={nav.back} onFont={cycleFont} />
        <SettingsScreen
          db={db}
          font={font}
          onFont={changeFont}
          marked={Object.keys(progress).length}
          onResetAll={() => {
            setProgress({})
            void clearAllProgress(db)
          }}
          onRestored={async () => {
            setProgress(await loadProgress(db))
            setFontState((await getFont(db)) ?? font)
          }}
          onUpdate={applyUpdate}
        />
      </div>
    )
  }

  if (view.name === 'level') {
    const level = view.level
    const ids = idsByLevel.get(level) ?? []
    const reset = (scope: ResetScope) => {
      const targets = resetTargets(ids, progress, scope)
      const next = { ...progress }
      for (const id of targets) delete next[id]
      setProgress(next)
      void clearProgress(db, targets)
    }
    return (
      <div class="app">
        <TopBar title={'레벨 ' + level} onBack={nav.back} onFont={cycleFont} />
        <LevelScreen
          ids={ids}
          progress={progress}
          summary={summary?.level === level ? summary : null}
          onStart={(mode) => begin(startSession(level, mode, ids, progress))}
          onPick={(id) => begin(startSession(level, 'seq', ids, progress, { from: id }))}
          onReset={reset}
          vocabCount={vocabByLevel.get(level)?.length ?? 0}
          onVocab={() => nav.push({ name: 'vocab', level })}
        />
      </div>
    )
  }

  if (view.name === 'vocab') {
    return (
      <div class="app">
        <TopBar title={'레벨 ' + view.level + ' 단어장'} onBack={nav.back} onFont={cycleFont} />
        <VocabScreen entries={vocabByLevel.get(view.level) ?? []} items={byId} />
      </div>
    )
  }

  const session = view.session
  const item = byId.get(currentId(session))
  if (!item) {
    // 이력에 남은 묶음의 문장이 저장소에서 사라진 경우다.
    return (
      <div class="app">
        <TopBar title={'레벨 ' + session.level} onBack={nav.back} onFont={cycleFont} />
        <p class="notice">이 문장은 더 이상 없습니다. 뒤로 가서 다시 시작하세요.</p>
      </div>
    )
  }
  const next = advance(session)

  const graded = (grade: Grade, user: Part[], ms: number) => {
    const at = Date.now()
    const updated = applyAttempt(progress[item.id], item.id, grade.perfect, at)
    setProgress({ ...progress, [item.id]: updated })
    void saveAttempt(db, { itemId: item.id, at, user, exact: grade.exact, total: grade.total, perfect: grade.perfect, revealed: grade.revealed, ms }, updated)
    const after = recordResult(session, item.id, grade.perfect)
    nav.replace({ name: 'solve', session: after })
    void setDraft(db, { session: after, user: [] })
  }
  const goNext = () => {
    restore.current = null
    if (next) {
      setRound(0)
      nav.replace({ name: 'solve', session: next })
      void setDraft(db, { session: next, user: [] })
    } else {
      setSummary({ level: session.level, ...sessionSummary(session) })
      nav.back()
    }
  }

  return (
    <div class="app">
      <TopBar title={'레벨 ' + session.level} onBack={nav.back} onFont={cycleFont} />
      <Solve
        key={item.id + ':' + round}
        item={item}
        vocab={vocabByItem.get(item.id) ?? []}
        meta={MODE_LABEL[session.mode] + ' · ' + (session.pos + 1) + ' / ' + session.queue.length}
        initialUser={restore.current?.id === item.id && round === 0 ? restore.current.user : []}
        nextLabel={next ? '다음 문장' : '마치기'}
        onDraft={(user) => void setDraft(db, { session, user })}
        onGraded={graded}
        onRetry={() => {
          restore.current = null
          setRound((r) => r + 1)
        }}
        onNext={goNext}
      />
    </div>
  )
}
