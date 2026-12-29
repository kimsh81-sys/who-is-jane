# Who is Jane — 공연 초대·예매 웹앱

`whoisjane.lovable.app` 의 인트로·예매·예약 취소·관리자 흐름을 **Vite + React 18 + TypeScript + Tailwind CSS + Supabase** 로 재구성한 웹앱입니다.
Supabase 를 연결하지 않아도 **localStorage 로컬 저장 모드**로 예매 → 취소 → 관리자 확인·상태 변경·CSV 다운로드가 지금 당장 실제로 동작합니다.

| 인트로 `/` | 예매 `/booking` | 예약 조회·취소 `/cancel` | 관리자 `/admin` |
| --- | --- | --- | --- |
| ![인트로](screenshots/01_intro.png) | ![히어로](screenshots/02_booking_hero.png) | ![취소](screenshots/07_cancel_lookup.png) | ![관리자](screenshots/11_admin_dashboard.png) |

더 많은 스크린샷: `screenshots/` (폼·확인 화면·캐스팅·모바일 등)

---

## 주요 기능

- **`/` 인트로** — 어두운 배경 위 8줄 문구가 한 줄씩 blur-in/fade-in, 손도장 아트워크가 도장 찍히듯 등장. 화면 아무 곳이나 클릭하면 `/booking` 으로 이동.
- **`/booking` 예매**
  - 히어로(‘Who is Jane’, 혈서 태극기 아트워크) · 공연 정보(일시·회차·장소) · 6회차 캐스팅 · 예매 폼
  - **희망 회차 복수 선택**, 이름·연락처·메일 주소·인원(1~4명)·응원하는 지인·응원 메시지, 개인정보 수집·이용 동의
  - 제출 시 서버(로컬 모드에서는 저장소)에서 **`WJ-XXXXXX` 예약번호 발급** → 확인 화면에 예약번호·계좌 안내·`/cancel` 바로가기 표시
- **`/cancel` 예약 조회·취소** — **예약번호 + 연락처**(또는 이름 + 연락처)로 조회, 예약 내역 확인, 확인 단계를 거쳐 **실제 `cancelled` 상태로 변경**
- **`/admin` 관리자** — PIN 게이트(로컬 기본 `1234`) 또는 Supabase 관리자 이메일 로그인, 요약 카드(총 예매·총 인원·예약 접수·확정·취소), 회차/상태/검색 필터, 상태 변경(예약 접수↔확정↔취소, 취소 시 확인 대화상자), 응원 지인·메시지 확인, **CSV 다운로드**(엑셀 한글 BOM + 수식 인젝션 방어), 로컬 모드 샘플 데이터
- **`supabase/migrations/001_init_bookings.sql`** — `shows`, `bookings`, `booking_sessions`(다대다), `admins` 테이블 + RLS + 손님용 RPC 3개(`create_booking`, `lookup_booking_for_cancel`, `cancel_booking`)
- **`VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` 가 없으면 자동으로 localStorage 저장 모드**로 동작

---

## 기술 스택

| 구분 | 사용 |
| --- | --- |
| 빌드 | Vite 5, TypeScript 5 (strict) |
| UI | React 18, React Router 6, Tailwind CSS 3 |
| 폰트 | Google Fonts — `Song Myung`(본문), `Nanum Brush Script`(손글씨) |
| 백엔드(선택) | Supabase (Postgres + RLS + Auth + RPC) |
| 테스트 | Vitest (단위 92개), Playwright (헤드리스 스모크 + 스크린샷) |

---

## 빠른 시작

Node 22 기준입니다.

```bash
npm install
npm run dev        # http://127.0.0.1:5173
```

| 명령 | 설명 |
| --- | --- |
| `npm run dev` | 개발 서버 |
| `npm test` | Vitest 단위 테스트 (예매 생성·검증·예약번호, 조회·취소, 관리자 필터·집계·CSV) |
| `npm run build` | `tsc --noEmit && vite build` → `dist/` |
| `npm run preview` | 빌드 결과 미리보기 (http://127.0.0.1:4173) |
| `npm run smoke` | Playwright 스모크 테스트 + `screenshots/` 캡처 (preview 서버가 떠 있어야 함) |

> **로컬 모드 관리자 PIN**: 기본값 `1234` (`.env` 의 `VITE_ADMIN_PIN` 으로 변경).
> 관리자 페이지 첫 화면에 체험 PIN 안내가 표시됩니다.

---

## 두 가지 저장 모드

| | 로컬 저장 모드 (기본) | Supabase 모드 |
| --- | --- | --- |
| 조건 | `VITE_SUPABASE_URL`·`VITE_SUPABASE_ANON_KEY` 없음 | 두 값이 모두 설정됨 |
| 저장 위치 | 이 브라우저의 `localStorage` (`who-is-jane.bookings.v1`) | Postgres `bookings` / `booking_sessions` |
| 관리자 로그인 | PIN (`VITE_ADMIN_PIN`, 기본 `1234`) | Supabase Auth 이메일 + 비밀번호 (`admins` 테이블 등록 계정) |
| 관리자 샘플 데이터 | “샘플 데이터 채우기/삭제” 버튼 | 없음 (실데이터만) |
| 여러 기기 공유 | ✗ (브라우저마다 따로) | ✓ |

로컬 모드에서는 예약이 localStorage 에만 저장되므로, 다른 기기·브라우저에서는 보이지 않습니다. 실제 공연 운영에는 Supabase 연결을 권장합니다.

---

## Supabase 연결 3단계

1. **프로젝트 만들고 키 복사** — [supabase.com](https://supabase.com) 에서 새 프로젝트를 만든 뒤 **Project Settings → API** 에서 `Project URL` 과 `anon public` 키를 복사해 `.env` 에 넣습니다.

   ```bash
   cp .env.example .env
   ```

   ```env
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
   ```

2. **스키마 실행** — Supabase 대시보드 **SQL Editor** 에서 `supabase/migrations/001_init_bookings.sql` 전체를 붙여넣고 실행(Run)합니다. (재실행해도 안전하게 작성되어 있습니다.)
   - 테이블: `shows`, `bookings`, `booking_sessions`, `admins`
   - RLS: `shows` 공개 읽기 / `bookings`·`booking_sessions` 는 **authenticated 관리자만** / `anon` 은 테이블 직접 접근 불가, RPC 3개만 실행 가능
   - 공연 회차 시드 6건 포함 (`src/data/shows.ts` 와 같은 값 — 회차를 바꾸면 SQL 시드도 함께 수정)

3. **관리자 계정 등록** — **Authentication → Users → Add user** 로 관리자 이메일/비밀번호 계정을 만들고, Users 목록에서 그 계정의 UID 를 복사한 뒤 SQL Editor 에서 실행합니다.

   ```sql
   insert into public.admins (user_id, email)
   values ('<복사한 auth.users.id (uuid)>', 'admin@example.com')
   on conflict (user_id) do update set email = excluded.email;
   ```

   이어서 **Authentication → Sign In / Providers → Email** 에서 **Allow new users to sign up** 을 꺼 두세요(관리자만 로그인 가능).
   `.env` 에 `VITE_ADMIN_EMAIL=admin@example.com` 을 넣으면 지정한 이메일 외에는 로그인을 거부합니다.

이제 `npm run dev` 를 다시 시작하면 예매 저장·조회·취소가 Supabase 에 기록되고, `/admin` 은 이메일+비밀번호 로그인으로 바뀝니다.

### RPC 요약 (손님용)

| RPC | 인자 | 반환 |
| --- | --- | --- |
| `create_booking` | `p_name, p_phone, p_email, p_party_size, p_show_ids[], p_cheer_guest, p_cheer_message, p_consent` | 예약 JSON (예약번호 서버 발급) |
| `lookup_booking_for_cancel` | `p_code, p_name, p_phone` | 예약 JSON 배열 |
| `cancel_booking` | `p_booking_id, p_code, p_name, p_phone` | 취소된 예약 JSON |

- 연락처는 숫자만 남겨 비교하며 `+82` 국가번호를 `0…` 형식으로 정규화합니다.
- 예약번호는 `WJ-` + 6자리(`0·O·1·I` 제외)이며, 조회 시 `WJ-8F3K2A`·`wj-8f3k2a`·`8F3K2A` 모두 같은 번호로 인식합니다.
- 이미 취소된 예약을 다시 취소해도 취소일은 바뀌지 않습니다(멱등).

---

## 설정·교체 위치

| 바꿀 것 | 파일 | 비고 |
| --- | --- | --- |
| 회차(날짜·시간) | `src/data/shows.ts` → `SHOWS` | Supabase 모드에서는 `001_init_bookings.sql` 의 `shows` 시드도 함께 수정 |
| 캐스팅 | `src/data/shows.ts` → `CAST_1~6`, `ENSEMBLE`, `CAST_BY_SHOW` | **원본 사이트(`/booking`)의 실제 출연진 명단** (2026-12-30 확인) |
| 공연 소개 문구·장소 | `src/data/shows.ts` → `PERFORMANCE_INFO` | |
| 계좌 안내(마음 전달) | `.env` → `VITE_BANK_NAME`, `VITE_BANK_ACCOUNT`, `VITE_BANK_HOLDER` | 기본값 `카카오뱅크 · 손종훈 · 3333235595115` |
| 로컬 관리자 PIN | `.env` → `VITE_ADMIN_PIN` (기본 `1234`) | |
| Supabase 관리자 이메일 | `.env` → `VITE_ADMIN_EMAIL` | 비우면 `admins` 테이블 소속 여부만 확인 |
| 색·폰트·애니메이션 | `tailwind.config.js`, `src/index.css`, `index.html` | |
| 아트워크 | `public/images/danji-flag-photo.jpg`, `public/images/hand-print-cleaned.png` | 둘 다 원본 사이트 이미지 그대로 — 태극기 1496×875, 손도장 700×1110 |

> ℹ️ 캐스팅·인트로 손도장 이미지는 원본 사이트(`https://whoisjane.lovable.app`)와 동일하게, 계좌는 최신 번호(`카카오뱅크 · 손종훈 · 3333235595115`)로 반영되어 있습니다. 값은 `.env` / `src/data/shows.ts` 에서 바꿀 수 있습니다.

---

## 관리자 페이지(`/admin`) 사용법

1. `/admin` → PIN `1234` (로컬 모드) 또는 관리자 이메일/비밀번호 (Supabase 모드)
2. 상단 카드: **총 예매**(취소 포함) · **총 인원**(취소 제외) · **예약 접수** · **확정** · **취소**
   - 카드 아래 **회차별 누적 현황** 표: 회차(일시) / 건수 / 총 인원(취소 제외) / 예약 접수 / 확정 / 취소 + 맨 아래 **합계** 행
3. 필터: 회차 / 상태(`전체 · 예약 접수 · 확정 · 취소`) / 검색(이름·연락처·예약번호·메일·응원 지인)
4. 각 예약의 버튼: `확정`(예약 접수→확정), `접수로`(확정→예약 접수), `취소`(빨간 버튼, `이 예약을 취소할까요?` 확인 후 취소), `복구`(취소→예약 접수)
5. **연락처 표시** — 목록·CSV 모두 `formatKoreanPhone` 공용 포맷터로 `010-0000-0000` 형식(11자리 3-4-4, 10자리 02는 2-4-4·그 외 3-3-4)으로 통일합니다. 예매·취소 조회 입력은 하이픈·공백 유무와 관계없이 받습니다(placeholder: `010-0000-0000 또는 01000000000`).
6. **CSV 다운로드** — 현재 필터에 보이는 목록을 `who-is-jane-bookings-YYYYMMDD-HHmm.csv` 로 내려받습니다(UTF-8 BOM, RFC 4180 이스케이프).

로컬 모드의 **“샘플 데이터 채우기”** 는 화면 미리보기용 데모 예약 5건(홍길동·김철수·이영희·박민수·최지우, `@example.com`)을 넣습니다. **“샘플 데이터 삭제”** 로 언제든 실제 예약만 남길 수 있습니다.

---

## 테스트·검증

```bash
npm test          # Vitest 92개 통과
npm run build     # tsc --noEmit && vite build 통과
```

- `tests/booking.test.ts` — 예약번호 발급 형식·중복 회피, 연락처/이메일 정규화, 예매 입력 검증, 조회 입력 검증
- `tests/store.test.ts` — 로컬 저장소의 예매 생성·조회(예약번호/이름)·취소·관리자 상태 변경(취소 포함)·샘플 데이터·영속성, Supabase 저장소 상태 업데이트
- `tests/admin.test.ts` — 요약 집계, 상태 라벨(예약 접수·확정·취소)·관리자 취소 확인 문구, 회차/상태/검색 필터, 상태 정렬, CSV 이스케이프(쉼표·따옴표·줄바꿈·수식 인젝션), KST 날짜

**SQL 문법 검증** (Python `pglast`):

```bash
python3 - <<'EOF'
import pglast
sql = open('supabase/migrations/001_init_bookings.sql', encoding='utf-8').read()
print('statements:', len(pglast.parse_sql(sql)))
EOF
```

- 64개 SQL 문 파싱 성공 + plpgsql 함수 본문 7개 `pglast.parser.parse_plpgsql_json` 파싱 성공
- Supabase 실제 프로젝트에는 실행해 보지 않았습니다(이 작업에서는 외부 계정/프로젝트를 만들지 않음).

**헤드리스 브라우저 스모크** (Playwright Chromium):

```bash
npm run build
npm run preview &     # http://127.0.0.1:4173
npm run smoke         # 25개 체크 + screenshots/*.png 캡처
```

스모크 흐름: 인트로 애니메이션 완료 → 클릭 이동 → 히어로/폰트/이미지 로드 확인 → 캐스팅 6회차 → 폼 검증 에러 → 예매 제출(예약번호 발급) → `/cancel` 조회 → 확인 단계 → 취소 완료 → 관리자 PIN 로그인(오입력 거부 포함) → 샘플 5건+실제 2건 → 요약 카드 → 검색·상태 필터 → `확정` → CSV 다운로드 → 모바일 레이아웃 → 콘솔/런타임 에러 0.

스크린샷 목록(`screenshots/`):

| 파일 | 내용 |
| --- | --- |
| `01_intro.png` | `/` 인트로 (문구 8줄 + 손도장) |
| `02_booking_hero.png` | `/booking` 히어로 + 혈서 태극기 |
| `03_booking_cast.png` | 6회차 캐스팅 |
| `04_booking_form.png` | 예매 폼 (회차 선택·입력 필드) |
| `05_booking_confirmation.png` | 예약번호 + 계좌 안내 + `/cancel` 링크 확인 화면 |
| `06_cancel_form.png` / `07_cancel_lookup.png` / `08_cancel_confirm.png` / `09_cancel_done.png` | 예약 조회 → 취소 확인 → 취소 완료 |
| `10_admin_login.png` | 관리자 PIN 게이트 |
| `11_admin_dashboard.png` / `12_admin_confirmed.png` | 관리자 대시보드(샘플 + 실제 예약) / 확정 후 |
| `13_booking_mobile.png` | 모바일(390px) 예매 폼 |
| `bookings-export.csv` | CSV 다운로드 결과 샘플 |

---

## GitHub Pages 배포

**배포됨**: https://kimsh81-sys.github.io/who-is-jane/ — `gh-pages` 브랜치(정적 빌드 산출물, `VITE_BASE=/who-is-jane/`)에서 배포합니다.

정적 배포 시 `dist/index.html` 을 `dist/404.html` 로 복사해 두면 **GitHub Pages 프로젝트 페이지**(`https://<user>.github.io/<repo>/`)에서도 `/booking`·`/cancel`·`/admin` 직접 접속·새로고침이 동작합니다. (`public/404.html` 의 `?redirect=` 복원 스크립트도 같은 목적의 대체 방식입니다.)

### 방법 A — GitHub Actions (권장)

`.github/workflows/deploy-pages.yml` 이 포함되어 있습니다.

1. GitHub 에 새 저장소를 만들어 이 폴더를 푸시합니다.
2. 저장소 **Settings → Pages → Build and deployment → Source** 를 **GitHub Actions** 로 설정합니다.
3. (선택) **Settings → Secrets and variables → Actions → Variables** 에 `VITE_BANK_NAME`, `VITE_BANK_ACCOUNT`, `VITE_BANK_HOLDER`, `VITE_ADMIN_EMAIL`, `VITE_SUPABASE_URL` 을, **Secrets** 에 `VITE_SUPABASE_ANON_KEY` 를 등록합니다.
4. `main` 브랜치에 푸시하면 테스트 → 빌드 → 배포가 자동 실행됩니다. 워크플로가 `VITE_BASE=/<저장소이름>/` 을 자동으로 넣습니다.

### 방법 B — 수동 빌드 후 배포

```bash
VITE_BASE=/<저장소이름>/ npm run build
cp dist/index.html dist/404.html   # SPA 딥링크 폴백 (dist/.nojekyll 포함)
npx gh-pages -d dist        # 또는 dist 폴더를 gh-pages 브랜치에 직접 푸시
```

로컬 미리보기:

```bash
VITE_BASE=/<저장소이름>/ npm run build && npm run preview
```

> 사용자 페이지(`<user>.github.io` 저장소)로 배포하려면 `public/404.html` 의 `base` 계산(첫 경로 조각)을 조정하거나 `VITE_BASE=/` 로 빌드하세요.

---

## 폴더 구조

```
who-is-jane-clone/
├─ index.html                     # Google Fonts(Song Myung, Nanum Brush Script) 로드
├─ public/
│  ├─ images/danji-flag-photo.jpg # 원본 사이트 혈서 태극기 이미지 그대로(1496×875)
│  ├─ images/hand-print-cleaned.png # 원본 손도장 이미지 그대로(넷째 손가락이 잘린 손도장) [새로 생성]
│  ├─ favicon.svg · 404.html · .nojekyll
├─ src/
│  ├─ App.tsx / main.tsx          # 라우트: / · /booking · /cancel · /admin
│  ├─ index.css                   # Tailwind + 공통 컴포넌트 클래스
│  ├─ config/site.ts              # 계좌·관리자·Supabase 환경 변수
│  ├─ data/shows.ts               # 회차·캐스팅(원본 실제 명단)·공연 정보
│  ├─ lib/
│  │  ├─ booking.ts               # 예약번호·정규화·입력 검증
│  │  ├─ store.ts                 # BookingStore (LocalBookingStore / SupabaseBookingStore)
│  │  ├─ admin.ts                 # 필터·요약 집계
│  │  ├─ csv.ts                   # CSV 이스케이프·생성·다운로드
│  │  ├─ adminAuth.ts             # PIN / Supabase Auth
│  │  └─ cn.ts                    # className 유틸·asset 경로
│  ├─ components/                 # SiteHeader · SiteFooter · StatusBadge · Icons · BookingConfirmation
│  └─ pages/                      # IntroPage · BookingPage · CancelPage · AdminPage
├─ supabase/migrations/001_init_bookings.sql
├─ tests/                         # booking.test.ts · store.test.ts · admin.test.ts
├─ scripts/smoke.mjs              # Playwright 스모크 + 스크린샷
├─ screenshots/                   # 검증 캡처 13장 + CSV 샘플
├─ .env.example
└─ .github/workflows/deploy-pages.yml
```
