# 구문 분석 앱

영어 문장의 단어를 터치해 주어, 동사, 목적어, 보어, 수식어를 지정하고 채점받는 개인용 학습 앱이다. 설치형 웹앱(PWA)으로 만들고, 주 기기는 갤럭시 Z 폴드8이다.

지금은 작업 순서 1번까지 끝난 상태다. 채점 엔진과 풀이 화면이 들어 있고, 저장과 가져오기는 아직 없다.

## 들어 있는 것

| 경로 | 내용 |
| --- | --- |
| `src/core/` | 학습 엔진: 표기 해석, 검증, 채점. 테스트 24개 |
| `src/seed/starter.jsonl` | 내장 시범 문장 12개(레벨당 1개) |
| `src/ui/` | 풀이 화면과 풀이 상태. 테스트 8개 |
| `src/app.tsx` | 내장 시범 문장 12개를 오가는 틀 |
| `prototype/index.html` | 동작하는 프로토타입. 화면과 동작의 기준 |
| `docs/SPEC-MVP.md` | 지금 만들 범위와 작업 순서 |
| `docs/NOTATION.md` | parse 표기와 채점 규칙 |
| `docs/PLAN.md` | 전체 계획서 |
| `CLAUDE.md` | Claude Code가 따르는 프로젝트 규칙 |
| `START-PROMPT.md` | Claude Code에 붙여 넣을 시작 지시문 |

함께 온 `english-syntax-packs/` 폴더는 문장 저장소의 첫 내용이다. 앱과 별도의 GitHub 저장소로 올린다.

## 시작하는 길

두 가지 가운데 하나를 고른다. 컴퓨터에 아무것도 설치되어 있지 않으면 A로 시작하고, B는 필요해질 때 한다.

### A. 설치 없이 시작

1. GitHub에서 빈 공개 저장소 두 개를 만든다. 이름은 `english-syntax-app`, `english-syntax-packs`. README나 .gitignore를 추가하지 않고 완전히 빈 상태로 만든다.
2. 이 묶음을 만든 Claude 대화에 저장소를 만들었다고 알린다. Claude가 두 폴더를 각 저장소에 올린다.
3. 그 대화에서 개발을 이어 가거나, 웹의 Claude Code(https://claude.ai/code)에서 `english-syntax-app` 저장소를 열고 `START-PROMPT.md`의 지시문을 붙여 넣는다.
4. 작업 순서 2번(배포)이 끝나면 GitHub Pages 주소가 생긴다. 그 뒤로는 폴드의 Chrome에서 그 주소를 열어 확인한다. 7번(오프라인과 설치)이 끝나면 Chrome 메뉴의 "홈 화면에 추가"로 설치한다.

이 길에서는 컴퓨터에 Node.js, Git, Claude Code를 설치하지 않는다. 대신 2번(배포)이 끝나기 전에는 화면을 폴드에서 직접 볼 수 없다.

### B. 내 컴퓨터에서 개발

#### 0. 설치 (처음 한 번)

| 도구 | 쓰는 곳 | 설치 | 확인 명령 |
| --- | --- | --- | --- |
| Node.js 22.12 이상 | 빌드, 테스트, 개발 서버 | https://nodejs.org 에서 LTS 설치 | `node -v` |
| Git | 버전 관리, GitHub에 올리기 | https://git-scm.com/downloads | `git --version` |
| Claude Code | 개발 | 아래 명령 | `claude --version` |

Claude Code 설치 명령:

```powershell
# Windows PowerShell
irm https://claude.ai/install.ps1 | iex
```

```bash
# macOS, Linux, WSL
curl -fsSL https://claude.ai/install.sh | bash
```

- 설치가 끝나면 터미널을 새로 열고 확인 명령을 실행한다.
- Windows에서는 Git for Windows를 함께 설치한다. Claude Code가 Bash 도구를 쓸 수 있다.
- Claude Code를 처음 실행하면 로그인을 요구한다. Claude 구독 계정이나 Console 계정이 필요하다.
- 설치가 안 되면 공식 문서를 본다: https://code.claude.com/docs/en/overview

#### 1. 압축 풀기

작업 폴더(예: `C:\work` 또는 `~/work`)에 푼다. `english-syntax-app/`과 `english-syntax-packs/` 두 폴더가 생긴다.

#### 2. 뼈대 확인

```bash
cd english-syntax-app
npm install
npm test
npm run dev
```

- `npm test`는 `Tests  32 passed (32)`로 끝나야 한다.
- `npm run dev`가 알려 주는 주소를 브라우저로 열면 풀이 화면이 열리고 레벨 1의 문장이 보여야 한다.

#### 3. GitHub에 올리기

GitHub에서 빈 공개 저장소 `english-syntax-app`, `english-syntax-packs`를 만든 뒤, 두 폴더에서 각각 실행한다. `<계정>`은 GitHub 계정 이름으로 바꾼다.

```bash
git init -b main
git add .
git commit -m "뼈대"
git remote add origin https://github.com/<계정>/english-syntax-app.git
git push -u origin main
```

`english-syntax-packs` 폴더에서는 주소 끝을 `english-syntax-packs.git`으로 바꾼다.

#### 4. Claude Code 시작

```bash
cd english-syntax-app
claude
```

`START-PROMPT.md`의 "첫 지시문"을 그대로 붙여 넣는다.

## 시작한 뒤에 일어나는 일

1. Claude Code가 `CLAUDE.md`와 `docs/`의 문서를 읽고 뼈대의 테스트와 빌드를 확인한다.
2. `docs/SPEC-MVP.md`의 작업 순서 2번(GitHub Pages 배포)을 진행하고, 끝나면 확인 방법을 보고한 뒤 멈춘다.
3. 확인이 끝나면 `START-PROMPT.md`의 "다음 지시문"으로 3번부터 차례로 진행시킨다.
4. 2번(배포)이 끝나면 GitHub Pages 주소가 생겨 폴드에서 확인할 수 있고, 7번(오프라인과 설치)이 끝나면 폴드에 설치할 수 있다.

## 명령

| 명령 | 하는 일 |
| --- | --- |
| `npm run dev` | 개발 서버 |
| `npm test` | 엔진 테스트 |
| `npm run build` | 타입 검사와 배포용 빌드 |
| `npm run preview` | 빌드 결과 미리 보기 |
