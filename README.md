# 🌱 농사일지 (farm-log)

혼자 쓰는 개인용 농사일지 앱. 사진 + 키워드 → AI가 일지 작성 → 노션 DB에 저장.

- Next.js (App Router) + TypeScript + Tailwind, PWA
- 노션 API(무료) · Claude API(Haiku) · Vercel 무료 플랜
- API 키는 `.env.local`/Vercel 환경변수에만 두고 서버(API Route)에서만 사용

## 처음 설정 (1단계)

1. **노션 통합 만들기**
   - https://www.notion.so/profile/integrations → "새 통합" → 종류 "내부" → 만들기
   - "내부 통합 시크릿"(`ntn_...`) 복사 → `NOTION_TOKEN`
   - 기능(Capabilities)에서 콘텐츠 읽기/수정/입력 모두 켜기
2. **노션에 빈 페이지 하나 만들기** (예: "농사")
   - 페이지 오른쪽 위 `···` → 연결(Connections) → 방금 만든 통합 추가
   - 페이지 링크 끝 32자리가 페이지 ID → `NOTION_PARENT_PAGE_ID`
3. `.env.local.example` 을 복사해 `.env.local` 로 만들고 `APP_PASSWORD`, `NOTION_TOKEN`, `NOTION_PARENT_PAGE_ID` 채우기
4. DB 자동 생성
   ```bash
   npm install
   npm run setup:notion
   ```
   출력된 `NOTION_ZONES_DS / NOTION_CROPS_DS / NOTION_JOURNAL_DS` 3줄을 `.env.local` 에 붙여넣기
5. 실행
   ```bash
   npm run dev
   ```
   http://localhost:3000 → 비밀번호 입력 → **노션 연결 테스트** 버튼 → 노션 일지 DB에 테스트 페이지가 생기면 성공

## 인터넷에 올리기 (Vercel, 무료)

집 밖에서도 휴대폰으로 쓰려면 Vercel에 올립니다. Hobby(무료) 플랜은 개인·비상업용이라 이 앱에 맞습니다.

1. https://vercel.com → **Continue with GitHub** 로 가입 (Hobby 선택, 카드 등록 없음)
2. **Add New… → Project** → `farm-log` 저장소 **Import**
3. **Environment Variables** 에 `.env.local` 값을 하나씩 넣기
   | 이름 | 값 |
   |---|---|
   | `APP_PASSWORD` | 로그인 비밀번호 (**인터넷에 열리니 12자 이상 길게**) |
   | `ANTHROPIC_API_KEY` | Claude API 키 |
   | `NOTION_TOKEN` | 노션 통합 시크릿 |
   | `NOTION_ZONES_DS` / `NOTION_CROPS_DS` / `NOTION_JOURNAL_DS` | setup:notion 이 알려준 값 |
   | `USD_KRW` (선택) | 환율, 기본 1450 |

   `NOTION_BASE_URL` 은 테스트용이라 **넣지 않습니다.**
4. **Deploy** → 1~2분 뒤 `https://farm-log-xxxx.vercel.app` 주소가 나옴
5. 이후에는 GitHub에 올릴 때마다 자동으로 다시 배포됩니다. 환경변수를 바꿨다면 Deployments → 맨 위 → **Redeploy**.

## 휴대폰 홈 화면에 추가

- **안드로이드(크롬)**: 주소 열기 → 오른쪽 위 `⋮` → **홈 화면에 추가** 또는 **앱 설치**
- **아이폰(사파리)**: 주소 열기 → 아래 공유 버튼 → **홈 화면에 추가**

홈 화면 아이콘으로 열면 주소창 없이 앱처럼 뜹니다. 로그인은 180일 유지됩니다.
인터넷이 끊기면 "인터넷에 연결되어 있지 않아요" 안내가 뜹니다(일지는 노션에 바로 저장하므로 오프라인 작성은 안 됨).

## 노션 DB 구조

| DB | 속성 |
|---|---|
| 구역 | 구역명(제목), 면적(㎡), 위치/메모, 현재 작물(관계), 일지(관계) |
| 작물 | 작물명(제목), 품종, 정식일, 수확 예정일, 구역(관계), 상태(육묘/생육/수확/종료), 일지(관계) |
| 농사일지 | 제목, 날짜, 구역·작물(관계), 작업 종류, 날씨, 키워드 원문, 작업시간(시간), 물 사용량(L), 비료량(kg), 수확량(kg), 비용(원), 사진 |

## 단계

- [x] 1. 프로젝트·환경변수·노션 연결 테스트
- [x] 2. 일지 작성 화면 + 사진 리사이즈 + 노션 저장
- [x] 3. Claude 글 생성 + 미리보기/수정 + 네이버 블로그용 복사
- [x] 4. 구역/작물 관리, 목록/필터
- [x] 5. 통계 차트 (📊 통계 탭: 월별 작업 횟수, 작물·구역별 수확량, 월별 비용, 물·비료 추이 · 각 차트는 표로도 보기)
- [x] 6. PWA(앱 아이콘·홈 화면 설치·오프라인 안내), Vercel 배포 안내

> 네이버 블로그는 글쓰기 API가 2020년에 종료됐고 자동 업로드(매크로)는 약관 위반이라, "블로그용 글 복사" 버튼으로 대신합니다.
