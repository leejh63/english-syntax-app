import { describe, expect, it } from 'vitest'
import type { Progress } from '../core/index.ts'
import { buildBackup, mergeProgress, newAttempts, readBackup } from './backup.ts'
import type { BackupAttempt } from './backup.ts'

const prog = (itemId: string, lastAt: number, status: Progress['status'] = 'ok'): Progress => ({ itemId, status, attempts: 1, lastAt })
const att = (itemId: string, at: number): BackupAttempt => ({ itemId, at, user: [{ r: 'S', s: 0, e: 1 }], exact: 1, total: 3, perfect: false, revealed: false, ms: 900 })

describe('백업 파일', () => {
  it('내보낸 파일을 그대로 다시 읽는다', () => {
    const b = buildBackup([prog('L01-1', 10)], [att('L01-1', 10)], 2, 1234)
    expect(readBackup(JSON.stringify(b))).toEqual({ backup: b, skipped: 0 })
  })

  it('이 앱의 백업이 아니면 이유를 돌려준다', () => {
    expect(readBackup('문장이 아닌 글')).toEqual({ error: '백업 파일이 아닙니다.' })
    expect(readBackup('{"id":"L01-1","level":1}')).toEqual({ error: '백업 파일이 아닙니다.' })
    expect(readBackup(JSON.stringify({ ...buildBackup([], [], 1, 1), format: 2 }))).toEqual({ error: '이 앱이 읽을 수 없는 판의 백업 파일입니다.' })
  })

  it('모양이 틀린 기록만 빼고 센다. 범위를 벗어난 글자 크기는 버린다', () => {
    const b = {
      ...buildBackup([prog('L01-1', 10)], [att('L01-1', 10)], 1, 1),
      progress: [prog('L01-1', 10), { itemId: 'L01-2', status: 'done', attempts: 1, lastAt: 5 }, { itemId: '', status: 'ok', attempts: 1, lastAt: 5 }],
      attempts: [att('L01-1', 10), { ...att('L01-1', 11), user: [{ r: 'X', s: 0, e: 0 }] }],
      settings: { font: 7 },
    }
    const r = readBackup(JSON.stringify(b))
    expect(r).toMatchObject({ skipped: 3, backup: { progress: [prog('L01-1', 10)], attempts: [att('L01-1', 10)], settings: {} } })
  })
})

describe('백업 합치기', () => {
  it('같은 문장의 진도는 마지막으로 푼 시각이 더 늦은 쪽을 쓴다', () => {
    const current = [prog('a', 100, 'ok'), prog('b', 100, 'wrong'), prog('c', 100)]
    const incoming = [prog('a', 50, 'wrong'), prog('b', 200, 'ok'), prog('c', 100, 'wrong'), prog('d', 10)]
    expect(mergeProgress(current, incoming)).toEqual({ put: [prog('b', 200, 'ok'), prog('d', 10)], kept: 2 })
  })

  it('풀이 기록은 이 기기에 없는 것만 더한다', () => {
    const current = [{ itemId: 'a', at: 1 }, { itemId: 'b', at: 2 }]
    const incoming = [att('a', 1), att('a', 2), att('b', 2), att('c', 1), att('c', 1)]
    expect(newAttempts(current, incoming)).toEqual([att('a', 2), att('c', 1)])
  })
})
