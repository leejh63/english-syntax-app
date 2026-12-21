import type { Card, Grade, Item, VocabEntry } from '../core/index.ts'
import { Sentence } from './Sentence.tsx'
import { ROLE_NAME, pick, words } from './text.ts'

const STATUS_LABEL: Record<Card['status'], string> = {
  exact: '정확',
  split: '정확 · 나눠 잡음',
  role: '역할 오류',
  range: '범위 오류',
  missing: '누락',
  ref: '기준',
}

const roleText = (r: Card['r']) => ROLE_NAME[r] + '(' + r + ')'

/** 판정에서 만드는 자동 문구. 문장별 해설(notes)은 따로 붙는다. */
function autoText(item: Item, c: Card): string {
  switch (c.status) {
    case 'exact':
      return '범위와 역할이 모두 맞습니다.'
    case 'split':
      return '여러 조각으로 나눠 잡았고 범위와 역할이 모두 맞습니다. 전체가 하나의 ' + roleText(c.r) + '입니다.'
    case 'role':
      return '범위는 맞습니다. 역할은 ' + roleText(c.r) + '인데 ' + (c.user ? roleText(c.user.r) : '다른 역할') + '로 지정했습니다.'
    case 'range': {
      let t = '역할은 맞고 범위가 다릅니다.'
      if ((c.pieces ?? 1) > 1) t += ' ' + c.pieces + '조각으로 나눠 잡았습니다.'
      if (c.lost?.length) t += ' 빠진 단어: “' + pick(item, c.lost) + '”.'
      if (c.added?.length) t += ' 더 들어간 단어: “' + pick(item, c.added) + '”.'
      return t
    }
    case 'missing':
      return '이 범위를 ' + roleText(c.r) + '로 지정하지 않았습니다.'
    case 'ref':
      return ''
  }
}

function Verdict({ res }: { res: Grade }) {
  if (res.revealed) {
    return (
      <div class="verdict">
        <strong>정답 확인</strong>
        <span>풀지 않고 정답을 열었습니다.</span>
      </div>
    )
  }
  if (res.perfect && res.via) {
    return (
      <div class="verdict good">
        <strong>정답 (다른 분석 인정)</strong>
        <span>제출한 분석도 정답으로 인정됩니다. 아래는 기준 분석입니다.</span>
      </div>
    )
  }
  if (res.perfect) {
    return (
      <div class="verdict good">
        <strong>정답</strong>
        <span>성분 {res.total}개를 모두 맞혔습니다.</span>
      </div>
    )
  }
  return (
    <div class="verdict part">
      <strong>
        성분 {res.total}개 중 {res.exact}개 정확
      </strong>
      <span>틀린 곳은 성분별 판정에서 확인하세요.</span>
    </div>
  )
}

/** 채점 뒤에 보여 주는 내용: 판정 요약, 정답 구조, 성분별 판정, 해석, 끊어 읽기, 구문 포인트, 이 문장의 단어와 표현. */
export function Result({ item, res, vocab }: { item: Item; res: Grade; vocab: VocabEntry[] }) {
  const hasClause = item.groups.some((g) => g.k === 'e')
  return (
    <>
      <Verdict res={res} />

      <h2>정답 구조</h2>
      <Sentence item={item} parts={item.parts} groups small />
      <p class="legend">
        ( )는 앞말을 꾸미는 덩어리입니다.{hasClause && ' { }는 꾸미는 말이 아니라 그 안에서 목적어로 쓰인 절입니다.'}
      </p>

      <h2>{res.revealed || res.via ? '성분별 해설' : '성분별 판정'}</h2>
      <ul class="cards">
        {res.traps.map((t) => (
          <li class="card is-trap" key={'trap-' + t.on}>
            <div class="card-h">
              <span class="words">{t.on}</span>
              <em class="st">함정</em>
            </div>
            <p class="auto">{t.say}</p>
          </li>
        ))}
        {res.cards.map((c, k) => {
          const auto = autoText(item, c)
          const note = item.notes?.[k]
          return (
            <li class={'card is-' + c.status} key={'card-' + k}>
              <div class="card-h">
                <b class="role" data-r={c.r}>
                  {c.r}
                </b>
                <span class="words">{words(item, c.s, c.e, 9)}</span>
                <em class="st">{STATUS_LABEL[c.status]}</em>
              </div>
              {auto && <p class="auto">{auto}</p>}
              {note && <p class="note">{note}</p>}
            </li>
          )
        })}
        {res.extras.map((x, k) => (
          <li class="card is-extra" key={'extra-' + k}>
            <div class="card-h">
              <b class="role" data-r={x.r}>
                {x.r}
              </b>
              <span class="words">{words(item, x.s, x.e, 9)}</span>
              <em class="st">잘못된 지정</em>
            </div>
            <p class="auto">
              {x.actual.length ? '정답에서 이 단어들은 ' + x.actual.map(roleText).join(', ') + '에 속합니다.' : '정답에서는 성분으로 묶지 않는 부분입니다.'}
              {x.r === 'M' &&
                x.actual.length === 1 &&
                x.actual[0] !== 'M' &&
                ' 수식어로 나눠 잡으려면 정답 구조의 ( ) 경계에서 끊고, 그 성분의 나머지 단어도 빠짐없이 지정해야 합니다.'}
            </p>
          </li>
        ))}
      </ul>

      <h2>해석</h2>
      <p class="ko">{item.ko}</p>

      {item.chunks && (
        <>
          <h2>끊어 읽기</h2>
          <ol class="chunks">
            {item.chunks.map((c, k) => (
              <li key={k}>
                <span class="en">{c[0]}</span>
                <span class="kr">{c[1]}</span>
              </li>
            ))}
          </ol>
        </>
      )}

      {item.points && (
        <>
          <h2>구문 포인트</h2>
          <ul class="points">
            {item.points.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </>
      )}

      {vocab.length > 0 && (
        <>
          <h2>단어와 표현</h2>
          <ul class="chunks">
            {vocab.map((v) => (
              <li key={v.id}>
                <span class="en">{v.term}</span>
                <span class="kr">{v.ko}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
