import { describe, expect, it } from 'vitest'
import { parsePackText } from '../core/index.ts'
import { planImport, sourceViews } from './plan.ts'

const line = (id: string) => JSON.stringify({ id, level: 3, text: 'A b c.', parse: '[S A] [V b] [O c].', ko: '가' })
const bare = (id: string) => JSON.stringify({ id, level: 3, text: 'Only the sentence.' })

describe('받은 파일을 저장하는 계획', () => {
  it('처음 들어온 문장은 추가, 풀이 목록에 있던 id는 갱신으로 센다', () => {
    const p = planImport('a.jsonl', parsePackText([line('x1'), line('x2'), line('x3')].join('\n')), new Set(['x2']), [])
    expect(p.store).toBe(true)
    expect(p.remove).toEqual([])
    expect(p.report).toMatchObject({ file: 'a.jsonl', added: 2, updated: 1, pending: 0, removed: 0, skipped: [], unit: 'line' })
  })

  it('깨진 줄만 건너뛰고 줄 번호와 이유를 보고한다', () => {
    const text = [line('x1'), '{"id": "x2", "level": 3,', bare('x3'), line('x4').replace('[V b]', '[V c]')].join('\n')
    const { report } = planImport('a.jsonl', parsePackText(text), new Set(), [])
    expect(report.added).toBe(1)
    expect(report.pending).toBe(1)
    expect(report.skipped.map((s) => s.at)).toEqual([2, 4])
    expect(report.skipped[0].reason).toBe('JSON 문법 오류')
    expect(report.skipped[1].id).toBe('x4')
  })

  it('같은 파일을 다시 가져오면 파일에서 사라진 문장을 지운다', () => {
    const p = planImport('a.jsonl', parsePackText([line('x1'), bare('x3')].join('\n')), new Set(['x1', 'x2']), ['x1', 'x2', 'x3'])
    expect(p.remove).toEqual(['x2'])
    expect(p.report).toMatchObject({ added: 0, updated: 1, pending: 1, removed: 1 })
  })

  it('읽을 수 있는 문장이 없는 파일은 저장하지 않고 기존 문장도 지우지 않는다', () => {
    const p = planImport('a.jsonl', parsePackText('문장이 아닌 글\n{"id": 3}'), new Set(['x1']), ['x1'])
    expect(p.store).toBe(false)
    expect(p.remove).toEqual([])
    expect(p.report.skipped).toHaveLength(2)
    expect(planImport('a.jsonl', parsePackText(''), new Set(), ['x1']).store).toBe(false)
  })
})

describe('단어장 파일을 저장하는 계획', () => {
  it('항목을 문장과 같은 방식으로 추가, 갱신, 지움으로 센다', () => {
    const p = planImport('vocab-01.jsonl', { items: [{ id: 'V1' }, { id: 'V2' }], pending: [], skipped: [], unit: 'line' }, new Set(['V2', 'V3']), ['V2', 'V3'])
    expect(p.store).toBe(true)
    expect(p.remove).toEqual(['V3'])
    expect(p.report).toMatchObject({ added: 1, updated: 1, pending: 0, removed: 1 })
  })
})

describe('출처별 목록', () => {
  it('내장, GitHub 순으로 놓고 파일마다 지금 들어 있는 문장 수를 센다', () => {
    const views = sourceViews(
      [
        { id: 'github', kind: 'github', name: 'GitHub', files: [{ path: 'b.jsonl', at: 2, skipped: 1 }, { path: 'a.jsonl', at: 1, skipped: 0 }] },
        { id: 'seed', kind: 'seed', name: '내장 문장', files: [{ path: 'starter.jsonl', skipped: 0 }] },
      ],
      [
        { sourceId: 'seed', file: 'starter.jsonl' },
        { sourceId: 'github', file: 'a.jsonl' },
        { sourceId: 'github', file: 'a.jsonl' },
      ],
      [{ sourceId: 'github', file: 'b.jsonl' }],
      [{ sourceId: 'github', file: 'b.jsonl' }, { sourceId: 'github', file: 'b.jsonl' }],
    )
    expect(views.map((v) => v.id)).toEqual(['seed', 'github'])
    expect(views[0].files).toEqual([{ path: 'starter.jsonl', skipped: 0, items: 1, pending: 0, vocab: 0 }])
    expect(views[1].files).toEqual([
      { path: 'a.jsonl', at: 1, skipped: 0, items: 2, pending: 0, vocab: 0 },
      { path: 'b.jsonl', at: 2, skipped: 1, items: 0, pending: 1, vocab: 2 },
    ])
  })
})
