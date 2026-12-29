/**
 * 헤드리스 브라우저 스모크 테스트 + 스크린샷 캡처
 *
 *   npm run build
 *   npm run preview            (다른 터미널, http://127.0.0.1:4173)
 *   npm run smoke
 *
 * 환경 변수: BASE_URL (기본 http://127.0.0.1:4173)
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SHOTS = path.join(ROOT, 'screenshots');
const BASE = (process.env.BASE_URL ?? 'http://127.0.0.1:4173').replace(/\/$/, '');

fs.mkdirSync(SHOTS, { recursive: true });

const consoleErrors = [];
const pageErrors = [];
const checks = [];

function check(name, condition, detail = '') {
  checks.push({ name, ok: Boolean(condition), detail });
  console.log(`${condition ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!condition) process.exitCode = 1;
}

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
  acceptDownloads: true,
});
const page = await context.newPage();

page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});
page.on('pageerror', (err) => pageErrors.push(String(err)));

async function settle(ms = 400) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(ms);
}

async function shot(name, options = {}) {
  const file = path.join(SHOTS, `${name}.png`);
  await page.screenshot({ path: file, ...options });
  console.log(`  📸 screenshots/${name}.png`);
}

try {
  // ── 1. 인트로 (/) ─────────────────────────────────────────────────────────
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await settle(300);
  const introLines = await page.locator('main p.fade-line:not(.absolute)').count();
  check('인트로: 문구 8줄 표시', introLines === 8, `${introLines}줄`);

  // fade-in / blur-in 애니메이션이 끝날 때까지 대기 (마지막 문구 + 손도장)
  await page.waitForTimeout(9600);
  const lastLineOpacity = await page
    .locator('main p.animate-line-in')
    .last()
    .evaluate((el) => getComputedStyle(el).opacity);
  check('인트로: 마지막 문구 fade-in 완료', Number(lastLineOpacity) > 0.95, `opacity=${lastLineOpacity}`);
  const handVisible = await page.locator('main img[alt*="손도장"]').isVisible();
  check('인트로: 손도장 이미지 표시', handVisible);
  await shot('01_intro');

  // 화면 클릭 → /booking 이동
  await page.locator('main').click({ position: { x: 200, y: 200 } });
  await page.waitForURL('**/booking', { timeout: 5000 });
  check('인트로 클릭 → /booking 이동', page.url().endsWith('/booking'));

  // ── 2. 예매 페이지 — 히어로 ────────────────────────────────────────────────
  await settle(1400);
  const h1 = await page.locator('h1').first().innerText();
  check('예매: 히어로 제목', h1.trim() === 'Who is Jane', h1);
  const flagLoaded = await page
    .locator('img[alt*="태극기"]')
    .evaluate((img) => img.complete && img.naturalWidth > 0);
  check('예매: 태극기 아트워크 로드', flagLoaded);
  const songMyung = await page.evaluate(() => document.fonts.check('16px "Song Myung"'));
  const brush = await page.evaluate(() => document.fonts.check('16px "Nanum Brush Script"'));
  check('웹폰트 로드 (Song Myung / Nanum Brush Script)', songMyung && brush, `${songMyung}/${brush}`);
  await shot('02_booking_hero');

  // ── 3. 캐스팅 ─────────────────────────────────────────────────────────────
  await page.locator('#cast').scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const castCards = await page.locator('#cast article').count();
  check('예매: 캐스팅 6회차 카드', castCards === 6, `${castCards}개`);
  await shot('03_booking_cast');

  // ── 4. 예매 폼 ────────────────────────────────────────────────────────────
  await page.locator('#reply').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);

  // 검증 실패 확인: 빈 채로 제출 → 에러 메시지
  await page.getByRole('button', { name: '답장 보내기' }).click();
  await page.waitForTimeout(250);
  const errCount = await page.locator('#reply p[role="alert"]').count();
  check('예매 폼: 빈 제출 시 필드 에러 표시', errCount >= 4, `${errCount}개`);

  // 폼 채우기
  const showButtons = page.locator('#show-options button');
  await showButtons.nth(0).click(); // s1: 2월 27일 (토) 오후 2시
  await showButtons.nth(2).click(); // s3: 2월 28일 (일) 오후 2시
  await page.fill('#booking-name', '심슨');
  await page.fill('#booking-phone', '010-2468-1357');
  await page.fill('#booking-email', 'simseun21@example.com');
  await page.selectOption('#booking-party-size', '2');
  await page.fill('#booking-cheer-guest', '윤하린');
  await page.fill('#booking-cheer-message', '오래 기다렸어요. 무대 위에서 꼭 만나요!');
  await page.check('#booking-consent');
  await page.waitForTimeout(200);
  await page.evaluate(() => {
    const el = document.getElementById('show-options');
    if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 110);
  });
  await page.waitForTimeout(300);
  await shot('04_booking_form');

  // 제출 → 예약번호 발급 + 확인 화면
  await page.getByRole('button', { name: '답장 보내기' }).click();
  await page.locator('[data-testid="booking-code"]').waitFor({ timeout: 5000 });
  await settle(700);
  const code1 = (await page.locator('[data-testid="booking-code"]').innerText()).trim();
  check('예매: 예약번호 발급', /^WJ-[A-HJ-NP-Z2-9]{6}$/.test(code1), code1);
  const confirmText = await page.locator('#reply').innerText();
  check('예매: 확인 화면에 계좌 안내', confirmText.includes('마음을 전달하는 방법') && confirmText.includes('계좌번호 설정 필요'));
  check('예매: 확인 화면에 /cancel 링크', (await page.locator('#reply a[href="/cancel"]').count()) > 0);
  // 확인 카드 전체(예약번호 + 계좌 + 버튼)가 한 장에 담기도록 잠시 높이를 키워 캡처
  await page.setViewportSize({ width: 1440, height: 1180 });
  await page.evaluate(() => {
    const card = document.querySelector('#reply [role="status"]');
    if (card) window.scrollTo(0, card.getBoundingClientRect().top + window.scrollY - 36);
  });
  await page.waitForTimeout(350);
  await shot('05_booking_confirmation');
  await page.setViewportSize({ width: 1440, height: 900 });

  // ── 5. 예약 조회·취소 (/cancel) ──────────────────────────────────────────
  await page.goto(`${BASE}/cancel`, { waitUntil: 'networkidle' });
  await settle(500);
  await page.fill('#cancel-code', code1);
  await page.fill('#cancel-phone', '010-2468-1357');
  await shot('06_cancel_form');
  await page.getByRole('button', { name: '예약 조회하기' }).click();
  await page.locator('article[aria-label^="예약 WJ-"]').waitFor({ timeout: 5000 });
  await settle(300);
  const cancelCardText = await page.locator('article[aria-label^="예약 WJ-"]').first().innerText();
  check('취소: 예약 조회 결과 표시', cancelCardText.includes(code1) && cancelCardText.includes('입금 대기'));
  await shot('07_cancel_lookup');

  // 취소 → 확인 단계 → 확정
  await page.getByRole('button', { name: '예약 취소하기' }).click();
  await page.getByRole('button', { name: '취소 확정' }).waitFor();
  await shot('08_cancel_confirm');
  await page.getByRole('button', { name: '취소 확정' }).click();
  await page.getByText('예약이 취소되었습니다.').waitFor({ timeout: 5000 });
  await page.waitForTimeout(300);
  const afterCancel = await page.locator('article[aria-label^="예약 WJ-"]').first().innerText();
  check('취소: 상태가 취소로 변경', afterCancel.includes('취소') && afterCancel.includes('이 예약은 취소되었습니다'));
  await shot('09_cancel_done');

  // ── 6. 두 번째 예약 (관리자 화면에 "입금 대기" 실제 반영용) ───────────────
  await page.goto(`${BASE}/booking#reply`, { waitUntil: 'networkidle' });
  await settle(600);
  const showButtons2 = page.locator('#show-options button');
  await showButtons2.nth(3).click(); // s4
  await page.fill('#booking-name', '이하은');
  await page.fill('#booking-phone', '010-3579-2468');
  await page.fill('#booking-email', 'haeun@example.com');
  await page.selectOption('#booking-party-size', '3');
  await page.check('#booking-consent');
  await page.getByRole('button', { name: '답장 보내기' }).click();
  await page.locator('[data-testid="booking-code"]').waitFor({ timeout: 5000 });
  const code2 = (await page.locator('[data-testid="booking-code"]').innerText()).trim();
  check('예매(2번째): 예약번호 발급', /^WJ-[A-HJ-NP-Z2-9]{6}$/.test(code2) && code2 !== code1, code2);

  // ── 7. 관리자 페이지 (/admin) ─────────────────────────────────────────────
  await page.goto(`${BASE}/admin`, { waitUntil: 'networkidle' });
  await settle(300);
  await shot('10_admin_login');
  // 잘못된 PIN
  await page.fill('#admin-pin', '0000');
  await page.getByRole('button', { name: '입장하기' }).click();
  check('관리자: 잘못된 PIN 거부', await page.getByText('PIN이 올바르지 않습니다.').isVisible());
  await page.fill('#admin-pin', '1234');
  await page.getByRole('button', { name: '입장하기' }).click();
  await page.getByRole('heading', { name: '예매 관리' }).waitFor({ timeout: 5000 });
  check('관리자: PIN 1234 로그인', true);

  // 샘플 데이터 + 실제 예약이 함께 보이는 대시보드
  await page.getByRole('button', { name: /샘플 데이터 채우기/ }).first().click();
  await page.locator('table tbody tr').first().waitFor({ timeout: 5000 });
  await page.waitForTimeout(400);
  const rowCount = await page.locator('table tbody tr').count();
  check('관리자: 샘플 5건 + 실제 2건 = 7행', rowCount === 7, `${rowCount}행`);

  const statsText = (await page.locator('section').first().innerText()).replace(/\s+/g, ' ');
  check(
    '관리자: 요약 카드 (총 7건 · 12명 · 대기 3 · 확정 2 · 취소 2)',
    statsText.includes('총 예매 7') &&
      statsText.includes('총 인원 12') &&
      statsText.includes('입금 대기 3') &&
      statsText.includes('확정 2') &&
      statsText.includes('취소 2'),
    statsText.slice(0, 140),
  );
  await shot('11_admin_dashboard', { fullPage: true });

  // 검색 필터
  await page.fill('#admin-filter-query', '심슨');
  await page.waitForTimeout(250);
  const searchedRows = await page.locator('table tbody tr').count();
  check('관리자: 이름 검색 → 1건', searchedRows === 1 && (await page.locator('table tbody tr').first().innerText()).includes(code1));
  await page.fill('#admin-filter-query', '');

  // 상태 필터
  await page.selectOption('#admin-filter-status', 'pending');
  await page.waitForTimeout(250);
  check('관리자: 상태 필터(입금 대기) → 3건', (await page.locator('table tbody tr').count()) === 3);
  await page.selectOption('#admin-filter-status', 'all');

  // 상태 변경: code2 행 "입금 확정"
  const row2 = page.locator('table tbody tr', { hasText: code2 });
  await row2.getByRole('button', { name: '입금 확정' }).click();
  await row2.getByText('확정', { exact: true }).waitFor({ timeout: 5000 });
  await page.waitForTimeout(300);
  const statsAfter = (await page.locator('section').first().innerText()).replace(/\s+/g, ' ');
  check(
    '관리자: 상태 변경 → 확정 3 · 대기 2',
    statsAfter.includes('입금 대기 2') && statsAfter.includes('확정 3'),
    statsAfter.slice(0, 140),
  );
  await shot('12_admin_confirmed', { fullPage: true });

  // CSV 다운로드
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 5000 }),
    page.getByRole('button', { name: /CSV 다운로드/ }).click(),
  ]);
  const csvPath = path.join(SHOTS, 'bookings-export.csv');
  await download.saveAs(csvPath);
  const csvText = fs.readFileSync(csvPath, 'utf-8');
  check(
    '관리자: CSV 다운로드 (BOM·헤더·예약번호 포함)',
    csvText.startsWith('\ufeff') && csvText.includes('예약번호') && csvText.includes(code1) && csvText.includes(code2),
    `${download.suggestedFilename()} (${csvText.split('\r\n').length - 2}행)`,
  );

  // ── 8. 모바일 레이아웃 확인 ───────────────────────────────────────────────
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE}/booking`, { waitUntil: 'networkidle' });
  await settle(900);
  await page.locator('#reply').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await shot('13_booking_mobile');
  await page.setViewportSize({ width: 1440, height: 900 });

  // ── 결과 ────────────────────────────────────────────────────────────────
  check('콘솔 에러 없음', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  check('런타임 에러 없음', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));

  console.log(`\n예약번호: ${code1} (취소됨), ${code2} (확정)`);
} catch (err) {
  console.error('스모크 테스트 실패:', err);
  process.exitCode = 1;
} finally {
  await browser.close();
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
if (failed.length) {
  console.log('FAILED:', failed.map((f) => f.name).join(', '));
  process.exitCode = 1;
}
