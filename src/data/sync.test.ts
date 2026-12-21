import { describe, expect, it } from 'vitest'
import { DEFAULT_GITHUB, cleanConfig, contentsUrl, explainFailure, packFiles, planSync } from './sync.ts'

describe('GitHub 설정', () => {
  it('앞뒤 공백과 폴더 경로의 빗금을 다듬는다', () => {
    expect(cleanConfig({ repo: ' a/b ', branch: ' main ', path: '/packs/en/', token: ' t ' })).toEqual({
      cfg: { repo: 'a/b', branch: 'main', path: 'packs/en', token: 't' },
    })
  })

  it('저장소 모양이 틀리거나 브랜치가 비면 이유를 돌려준다', () => {
    expect(cleanConfig({ ...DEFAULT_GITHUB, repo: 'only-name' })).toHaveProperty('error')
    expect(cleanConfig({ ...DEFAULT_GITHUB, repo: 'https://github.com/a/b' })).toHaveProperty('error')
    expect(cleanConfig({ ...DEFAULT_GITHUB, branch: ' ' })).toHaveProperty('error')
  })

  it('목록과 파일의 주소를 만든다', () => {
    expect(contentsUrl(DEFAULT_GITHUB)).toBe('https://api.github.com/repos/leejh63/english-syntax-packs/contents?ref=main')
    expect(contentsUrl(DEFAULT_GITHUB, 'level-01.jsonl')).toBe('https://api.github.com/repos/leejh63/english-syntax-packs/contents/level-01.jsonl?ref=main')
    expect(contentsUrl({ repo: 'a/b', branch: 'feat/x', path: 'my packs/en', token: '' }, 'level-01.jsonl')).toBe(
      'https://api.github.com/repos/a/b/contents/my%20packs/en/level-01.jsonl?ref=feat%2Fx',
    )
  })
})

describe('GitHub 파일 목록', () => {
  const listing = [
    { type: 'file', name: 'README.md', sha: 'r' },
    { type: 'file', name: 'level-02.jsonl', sha: 'b' },
    { type: 'file', name: 'level-01.jsonl', sha: 'a' },
    { type: 'file', name: 'vocab-01.jsonl', sha: 'v' },
    { type: 'dir', name: 'level-old.jsonl', sha: 'd' },
  ]

  it('문장 파일만 이름 순으로 고른다', () => {
    expect(packFiles(listing)).toEqual([
      { name: 'level-01.jsonl', sha: 'a' },
      { name: 'level-02.jsonl', sha: 'b' },
    ])
  })

  it('폴더 목록이 아니면 이유를 담아 throw한다', () => {
    expect(() => packFiles({ type: 'file', name: 'level-01.jsonl' })).toThrow('폴더')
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

  it('변경 식별값이 지워진 파일은 다시 받는다', () => {
    const plan = planSync([{ name: 'level-01.jsonl', sha: 'a' }], [{ path: 'level-01.jsonl', at: 1, skipped: 0 }])
    expect(plan.fetch).toHaveLength(1)
    expect(plan.unchanged).toBe(0)
  })
})

describe('GitHub 오류 설명', () => {
  it('한도를 넘으면 풀리는 시각을 알려 준다', () => {
    const reset = Math.floor(new Date(2026, 11, 21, 23, 5).getTime() / 1000)
    expect(explainFailure(403, '0', String(reset), false)).toBe('요청 한도를 넘었습니다. 23:05 이후에 다시 시도하세요.')
    expect(explainFailure(429, '0', null, false)).toBe('요청 한도를 넘었습니다.')
  })

  it('토큰 오류, 찾을 수 없음, 그 밖의 거부를 구분한다', () => {
    expect(explainFailure(401, '59', null, true)).toContain('토큰이 올바르지')
    expect(explainFailure(404, '59', null, false)).toContain('비공개 저장소라면 토큰이 필요')
    expect(explainFailure(404, '59', null, true)).toContain('읽을 권한')
    expect(explainFailure(403, '12', null, true)).toContain('(403)')
    expect(explainFailure(500, null, null, false)).toContain('(500)')
  })
})
