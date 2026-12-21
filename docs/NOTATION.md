# 표기와 채점 규칙

`src/core`가 구현하는 사양이다. 프로토타입에서 확인한 내용을 적은 초안이고, 아직 정하지 않은 것은 끝에 모았다. 규칙을 바꾸면 이 문서와 `src/core`의 테스트를 함께 고친다.

## 팩 파일

- 파일 하나가 레벨 하나다. 이름은 `level-01.jsonl`부터 `level-12.jsonl`.
- 한 줄에 문장 하나를 JSON 객체로 적는다(JSONL). 줄 단위라서 한 줄이 깨져도 그 줄만 건너뛴다.
- 문장 객체의 JSON 배열, `{ "items": [...] }` 객체로 된 파일도 읽는다.

| 필드 | 필수 | 내용 |
| --- | --- | --- |
| `id` | 예 | 문장의 고정 식별자. 진도가 이 값에 묶인다. 한 번 정하면 바꾸지 않는다 |
| `level` | 예 | 1에서 12 사이의 정수 |
| `text` | 예 | 원문 |
| `parse` | 풀이에 필요 | 정답 구조. 원문에 괄호와 역할 기호를 넣은 한 줄 |
| `ko` | 풀이에 필요 | 전체 해석 |
| `chunks` | 아니오 | 끊어 읽는 순서의 `[영어, 해석]` 쌍 목록. 영어 쪽을 이으면 원문이 되어야 한다 |
| `points` | 아니오 | 구문 포인트 목록 |
| `notes` | 아니오 | 성분별 해설. `parse`의 성분 순서와 개수가 같아야 한다. 해설이 없는 성분은 빈 문자열 |
| `traps` | 아니오 | 흔한 오답. `on`의 단어를 `as` 역할로 지정하면 `say`를 보여 준다 |
| `alts` | 아니오 | 정답으로 인정하는 다른 분석. `parse`와 같은 표기의 문자열 목록 |

`text`만 있고 `parse`가 없는 문장은 오류가 아니다. 풀이 목록에 넣지 않고 주석 대기로 분류한다.

## 단어장 파일

- 파일 하나가 레벨 하나다. 이름은 `vocab-01.jsonl`부터 `vocab-12.jsonl`. 한 줄에 항목 하나를 JSON 객체로 적는다.
- 필드와 적는 법은 문장 저장소 README의 단어장 파일 절에 있다. `prepareVocab`과 `parseVocabText`가 읽는다.

| 상황 | 처리 |
| --- | --- |
| 한 줄의 JSON 문법이 깨짐 | 그 줄을 건너뛴다 |
| `id`, `term`, `ko`, `from`이 없음 | 건너뛴다 |
| `level`이 1에서 12 사이의 정수가 아님 | 건너뛴다 |
| `kind`가 `word`, `phrase`가 아님 | 건너뛴다 |
| `kind`가 `word`인데 `pos`가 없음 | 건너뛴다 |
| `pos`, `in`, `note`가 문자열이 아님 | 건너뛴다 |
| 같은 파일 안에 같은 `id`가 다시 나옴 | 뒤에 나온 항목을 건너뛴다 |
| `from`의 문장이 앱에 없음 | 항목은 두고 예문 없이 보여 준다 |
| `in`이 그 문장에 없음 | 항목은 두고 예문을 강조 없이 보여 준다 |

`in`은 문장의 단어와 대소문자까지 같아야 찾는다. 단어 앞뒤의 문장부호는 무시한다.

## parse 표기

```text
[S The results (of the survey (conducted earlier this year))] [V revealed] [O several unexpected trends].
```

| 표기 | 뜻 |
| --- | --- |
| `[S ...]` `[V ...]` `[O ...]` `[C ...]` `[M ...]` | 주절의 성분. 주어, 동사, 목적어, 보어, 수식어 |
| `( ... )` | 앞말을 꾸미는 덩어리. 전치사구, 분사구, 관계사절, 명사를 꾸미는 to부정사, 동격절, 삽입된 부사구 |
| `{ ... }` | 꾸미는 말이 아닌 안긴 절. 구나 절 안에서 목적어로 쓰인 절 |

- 단어는 공백으로 나눈다. 문장부호는 앞 단어에 붙은 채로 한 단어다.
- `[ ]` 안에 `[ ]`를 넣지 않는다. `( )`와 `{ }`는 서로 안에 넣을 수 있다.
- 괄호와 역할 기호를 모두 걷어 낸 결과가 `text`와 정확히 같아야 한다.
- 접속사나 문장부호처럼 어느 성분에도 넣지 않는 단어는 `[ ]` 밖에 둔다.

## 성분을 나누는 기준

문장 저장소의 문장에 적용한 기준이다.

- **V는 동사 덩어리 전체다.** 조동사, 완료, 수동, 부정어를 포함한다. `has been challenged`, `cannot be ruled out`, `might have attached`는 각각 하나의 V다.
- **도치로 갈라진 동사는 V 두 조각이다.** `did those ... begin`은 `[V did] [S those ...] [V begin]`.
- **준동사는 V가 아니다.** 동명사구 주어는 S, 명사를 꾸미는 분사구와 to부정사구는 `( )`.
- **주어와 보어는 수식어까지 포함한 전체다.** 긴 주어 안의 수식 덩어리는 `( )`로 표시한다.
- **절이 성분이면 절 전체가 그 성분이다.** that절 주어는 S, whether절 보어는 C, how절 목적어는 O.
- **부사절, 양보의 전치사구, If가 생략된 조건절은 M이다.**
- **동사 뒤의 to부정사가 목적어면 O다.** `begin to question ...`은 `[V begin] [O to question ...]`. `[V begin to question] [O ...]`도 `alts`로 인정한다.
- **가주어 it과 진주어는 둘 다 S다.** `[S it] [V is] [C unlikely] [S that the discoveries ... would have been made when they were]`. 진주어가 that절이든 to부정사구든 같다.
- **가목적어 it과 진목적어는 둘 다 O다.** `[S Most people] [V find] [O it] [C difficult] [O to break old habits]`.
- **부사어를 강조하는 `It is ... that ...`은 It이 S, be동사가 V, 강조되는 부사구나 부사절이 M, that 이하가 M이다.** `[S It] [V was] [M only when my father stopped asking ...] [M that I realized ...]`. that절 안의 동사는 V로 적지 않는다.
- **등위 접속사로 이어진 주절은 절마다 성분을 따로 적는다.** 접속사는 `[ ]` 밖에 둔다. `[S Few] [V would dispute] [O the importance ...], yet [S considerable disagreement] [V remains] [M over the circumstances ...]`.

같은 역할이 한 문장에 두 번 나오면 성분도 둘이다. 채점은 성분마다 따로 한다.

## 채점

사용자의 답은 `{역할, 시작 단어, 끝 단어}`의 목록이다. 정답 성분마다 다음 순서로 판정한다.

| 순서 | 판정 | 조건 |
| --- | --- | --- |
| 1 | 정확 (`exact`) | 범위가 같고 역할도 같은 조각이 있다 |
| 1 | 역할 오류 (`role`) | 범위가 같고 역할이 다른 조각이 있다 |
| 2 | 정확, 나눠 잡음 (`split`) | 여러 조각이 아래의 인정 조건을 채운다 |
| 3 | 범위 오류 (`range`) | 같은 역할의 조각이 이 성분에 걸쳐 있다. 걸친 조각을 모두 모아 빠진 단어와 더 들어간 단어를 구한다 |
| 4 | 누락 (`missing`) | 위의 어느 것도 아니다 |

- 어느 성분과도 맞춰지지 않은 조각은 잘못된 지정이다. 그 단어들이 정답에서 어느 성분에 속하는지 함께 알려 준다.
- 모든 성분이 정확이거나 나눠 잡음이고 잘못된 지정이 없으면 정답이다.
- 정답이 아닐 때 `alts`의 분석 가운데 하나와 완전히 맞으면 정답으로 처리하고, 기준 분석을 함께 보여 준다.
- 정답이 아닐 때 `traps`의 단어를 그 역할로 지정한 조각이 있으면 함정 설명을 보여 준다.

### 나눠 잡은 답을 인정하는 조건

성분 하나를 여러 조각으로 잡았을 때, 다음을 모두 채우면 정답이다.

1. 조각들이 성분 범위를 빈틈없이 덮고, 범위 밖으로 나가지 않는다.
2. 각 조각은 다음 둘 중 하나다.
   - 그 성분과 같은 역할이다. 이때는 끊는 자리를 따지지 않는다.
   - M이다. 이때는 조각의 모든 단어가 `( )` 안에 있어야 하고, 조각의 양 끝이 `( )`의 시작이나 끝에 놓여야 한다.

`{ }`는 `( )`가 아니므로 M으로 떼어 낼 수 없다. 절 안의 주어와 동사를 S, V로 지정하는 것도 인정하지 않는다. 주절의 동사를 찾는 훈련이 목적이기 때문이다.

예: `The results (of the survey (conducted earlier this year))`

| 답 | 판정 |
| --- | --- |
| S `The results of the survey conducted earlier this year` | 정확 |
| S `The results` + M `of the survey` + M `conducted earlier this year` | 정확, 나눠 잡음 |
| S `The results` + M `of the survey conducted earlier this year` | 정확, 나눠 잡음 |
| S `The results of the survey` + S `conducted earlier this year` | 정확, 나눠 잡음 |
| S `The results of` + M `the survey conducted earlier this year` | 범위 오류. M이 `( )` 경계에서 끊기지 않았다 |
| S `The results of the survey` + V `conducted` | 범위 오류와 잘못된 지정 |

## 건너뛰는 규칙

`parsePackText`와 `prepare`가 적용한다. 문제가 있는 문장만 건너뛰고 이유를 기록한다.

| 상황 | 처리 |
| --- | --- |
| 한 줄의 JSON 문법이 깨짐 | 그 줄을 건너뛴다 |
| `id`, `level`, `text`가 없거나 형식이 틀림 | 건너뛴다 |
| `parse`가 있는데 `ko`가 없음 | 건너뛴다 |
| 괄호의 짝이 안 맞음, 모르는 역할 기호, 성분이 하나도 없음 | 건너뛴다 |
| `parse`에서 괄호를 걷어 낸 결과가 `text`와 다름 | 건너뛴다 |
| `notes`의 개수가 성분 수와 다름 | 건너뛴다 |
| `traps`의 `on`을 문장에서 찾을 수 없음 | 건너뛴다 |
| `alts`의 문장이 `text`와 다름 | 건너뛴다 |
| 같은 파일 안에 같은 `id`가 다시 나옴 | 뒤에 나온 문장을 건너뛴다 |
| `text`만 있고 `parse`가 없음 | 주석 대기로 분류한다 |

검증은 형식만 본다. 형식은 맞지만 문법적으로 틀린 주석은 걸러내지 못하므로 사람이 검토한다.

## 아직 정하지 않은 것

문장을 늘리기 전에 정한다.

- there 구문
- 전치사구를 M으로 볼지 동사에 붙일지(`depend on`, `attach weight to`)
- 명사를 강조하는 강조 구문(`It was the printer that ...`)과 비교 구문(`the more ..., the less ...`)
- 간접 목적어와 직접 목적어, 목적격 보어를 따로 표시할지
- 절 속 성분의 표기(S′, V′). 절 속 구조 풀이에 필요하다
