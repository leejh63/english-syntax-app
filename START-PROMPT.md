# Claude Code 지시문

## 첫 지시문

Claude Code를 이 폴더에서 처음 실행했을 때 아래를 그대로 붙여 넣는다.

```text
이 저장소는 개인용 영어 구문 학습 PWA다. 작업 순서 1번(풀이 화면 이식)까지 끝나 있다. 다음 순서로 시작해라.

1. CLAUDE.md, docs/SPEC-MVP.md, docs/NOTATION.md를 읽어라. docs/PLAN.md는 배경이 필요할 때만 읽어라.
2. prototype/index.html을 읽어라. 화면과 동작의 기준이다.
3. npm install, npm test, npm run build를 실행해 지금 상태가 통과하는지 확인해라. 통과하지 않으면 고치지 말고 무엇이 실패했는지 먼저 보고해라.
4. docs/SPEC-MVP.md의 "작업 순서" 2번(GitHub Pages 배포)만 진행해라.
5. 끝나면 npm test와 npm run build를 실행하고, 만든 것과 내가 확인할 방법을 보고한 뒤 멈춰라.

src/core의 채점 규칙은 바꾸지 마라. 바꿔야 한다고 판단되면 이유를 말하고 먼저 물어라.
```

## 다음 지시문

앞 단계를 확인한 뒤, 번호만 바꿔 가며 붙여 넣는다. 3번부터 8번까지 차례로 진행한다.

```text
docs/SPEC-MVP.md의 "작업 순서" 3번을 진행해라. 끝나면 npm test와 npm run build를 실행하고, 만든 것과 내가 확인할 방법을 보고한 뒤 멈춰라.
```

## 5번을 시작하기 전에

5번(GitHub에서 가져오기)은 문장 저장소의 주소가 필요하다. 지시문에 한 줄을 더한다.

```text
문장 저장소는 <계정>/english-syntax-packs 이고 브랜치는 main, 파일은 저장소 루트에 있다.
```

## 2번을 시작하기 전에

2번(배포)은 GitHub 저장소 설정이 하나 필요하다. 저장소의 Settings → Pages → Build and deployment에서 Source를 GitHub Actions로 바꾼다. 메뉴 이름이 다르면 Claude Code에게 현재 공식 문서 기준으로 안내해 달라고 한다.
