import { describe, expect, it } from 'vitest'
import { contentsUrl, explainFailure, fileKind, planSync, remoteFiles } from './sync.ts'

describe('문장 저장소 주소', () => {
  it('파일 목록과 파일의 주소를 만든다', () => {
    expect(contentsUrl()).toBe('https://api.github.com/repos/leejh63/english-syntax-packs/contents?ref=main')
    expect(contentsUrl('level-01.jsonl')).toBe('https://api.github.com/repos/leejh63/english-syntax-packs/contents/level-01.jsonl?ref=main')
  })
})

describe('문장 저장소의 파일 목록', () => {
  const listing = [
    { type: 'file', name: 'README.md', sha: 'r' },
    { type: 'file', name: 'level-02.jsonl', sha: 'b' },
    { type: 'file', name: 'level-01.jsonl', sha: 'a' },
    { type: 'file', name: 'vocab-01.jsonl', sha: 'v' },
    { type: 'dir', name: 'level-old.jsonl', sha: 'd' },
  ]

  it('문장 파일과 단어장 파일만 이름 순으로 고른다', () => {
    expect(remoteFiles(listing)).toEqual([
      { name: 'level-01.jsonl', sha: 'a' },
      { name: 'level-02.jsonl', sha: 'b' },
      { name: 'vocab-01.jsonl', sha: 'v' },
    ])
  })

  it('파일 이름으로 종류를 가린다', () => {
    expect(['level-01.jsonl', 'vocab-12.jsonl', 'README.md', 'level-01.json'].map(fileKind)).toEqual(['pack', 'vocab', null, null])
  })

  it('목록이 아니면 이유를 담아 throw한다', () => {
    expect(() => remoteFiles({ message: 'x' })).toThrow('파일 목록')
  })

  it('바뀐 파일만 받고, 사라진 파일은 지우고, 그대로인 파일은 건드리지 않는다', () => {
    const remote = [
      { name: 'level-01.jsonl', sha: 'a' },
      { name: 'level-02.jsonl', sha: 'b2' },
      { name: 'level-04.jsonl', sha: 'd' },
    ]
    const stored = [
      { path: 'level-01.jsonl', sha: 'a', at: 1, skipped: 0 },
      { path: 'level-02.jsonl', sha: 'b', at: 1, skipped: 0 },
      { path: 'level-03.jsonl', sha: 'c', at: 1, skipped: 0 },
    ]
    expect(planSync(remote, stored)).toEqual({
      fetch: [
        { name: 'level-02.jsonl', sha: 'b2' },
        { name: 'level-04.jsonl', sha: 'd' },
      ],
      remove: ['level-03.jsonl'],
      unchanged: 1,
    })
  })
})

describe('문장 저장소 오류 설명', () => {
  it('한도를 넘으면 풀리는 시각을 알려 준다', () => {
    const reset = Math.floor(new Date(2026, 11, 21, 23, 5).getTime() / 1000)
    expect(explainFailure(403, '0', String(reset))).toBe('요청 한도를 넘었습니다. 23:05 이후에 다시 시도하세요.')
    expect(explainFailure(429, '0', null)).toBe('요청 한도를 넘었습니다.')
  })

  it('찾을 수 없음과 그 밖의 거부를 구분한다', () => {
    expect(explainFailure(404, '59', null)).toBe('문장 저장소를 찾을 수 없습니다.')
    expect(explainFailure(403, '12', null)).toContain('(403)')
    expect(explainFailure(500, null, null)).toContain('(500)')
  })
})
