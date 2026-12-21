# 구문 분석 앱

영어 문장의 단어를 탭해 성분(S·V·O·C·M)의 범위를 지정하고 채점받는 PWA.

- 앱: https://leejh63.github.io/english-syntax-app/
- 문장 저장소: https://github.com/leejh63/english-syntax-packs

## 구조

| 경로 | 내용 |
| --- | --- |
| `src/core/` | 표기 해석, 검증, 채점. 순수 함수 |
| `src/data/` | IndexedDB 저장 |
| `src/ui/` | Preact 화면과 풀이 상태 |
| `src/seed/starter.jsonl` | 내장 시범 문장 |
| `prototype/index.html` | 화면과 동작의 기준 구현 |
| `docs/SPEC-MVP.md` | 만들 범위와 작업 순서 |
| `docs/NOTATION.md` | parse 표기와 채점 규칙 |
| `.github/workflows/deploy.yml` | 배포 |

## 명령

| 명령 | 하는 일 |
| --- | --- |
| `npm run dev` | 개발 서버 |
| `npm test` | 테스트 |
| `npm run build` | 타입 검사와 빌드 |
| `npm run preview` | 빌드 결과 미리 보기 |

## 로컬 개발

Node.js 22.12 이상과 Git이 필요하다.

```bash
git clone https://github.com/leejh63/english-syntax-app.git
cd english-syntax-app
npm install
npm test
npm run dev
```

## 배포

`main`에 올리면 `.github/workflows/deploy.yml`이 테스트와 빌드를 거쳐 GitHub Pages에 배포한다. 저장소 설정의 Pages에서 Source가 GitHub Actions여야 한다.
