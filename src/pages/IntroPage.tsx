import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { asset } from '../lib/cn';

/**
 * 인트로(/)
 * ------------------------------------------------------------------
 * 원본 사이트(https://whoisjane.lovable.app/)의 인트로를 그대로 옮겼습니다.
 * · 문구 8줄: 0.3s부터 0.9s 간격으로 fade-line + blur-in (2.4s)
 * · 손도장 그림: 원본 hand-print-cleaned.png(700×1110)를 5.6rem 크기로
 *   오른쪽 아래(-bottom-24 -right-6)에 두고, 7.5s 뒤 stamp 애니메이션
 *   (0.9s ease-out, scale 1.6 → 1, rotate -14deg → -9deg, opacity 0.8,
 *    grayscale + brightness/contrast, mix-blend-mode: screen)
 * · 안내문: 8.2s 뒤 bottom-8 위치에 페이드 인
 */
export const INTRO_LINES = [
  '조국의 하늘 아래 살아갈 그 날을 위해',
  '수많은 동지들이 타국의 태양 아래 싸우다',
  '자작나무 숲으로 사라졌습니다.',
  '그들의 간절했던 염원이',
  '하늘을 감동시킬 수 있도록',
  '뜨거운 조국애와 간절함을 담아',
  '저 안중근 그리고 우리,',
  '이 한 손가락 조국에 바치겠습니다.',
];

const FIRST_DELAY = 0.3;
const LINE_GAP = 0.9;
const STAMP_DELAY = 7.5;
const HINT_DELAY = 8.2;

export default function IntroPage() {
  const navigate = useNavigate();
  const goBooking = useCallback(() => navigate('/booking'), [navigate]);

  return (
    <main
      role="button"
      tabIndex={0}
      aria-label="화면을 눌러 예매하기"
      onClick={goBooking}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          goBooking();
        }
      }}
      className="relative flex min-h-screen cursor-pointer select-none flex-col items-center justify-center overflow-hidden px-6 py-20 outline-none"
    >
      <div className="relative max-w-md">
        {INTRO_LINES.map((line, i) => {
          const delay = `${(FIRST_DELAY + i * LINE_GAP).toFixed(1)}s`;
          return (
            <p
              key={line}
              className="fade-line text-[17px] leading-[2.3] tracking-wider"
              style={{ animationDelay: delay, fontFamily: "'Song Myung', serif", fontWeight: 400 }}
            >
              <span className="blur-in" style={{ animationDelay: delay }}>
                {line}
              </span>
            </p>
          );
        })}

        <img
          src={asset('images/hand-print-cleaned.png')}
          alt="넷째 손가락이 잘린 손도장"
          width={700}
          height={1110}
          className="stamp absolute -bottom-24 -right-6 w-[5.6rem] origin-bottom-right"
          style={{ animationDelay: `${STAMP_DELAY}s` }}
        />
      </div>

      <p
        className="fade-line absolute bottom-8 text-xs tracking-[0.4em] text-muted-foreground"
        style={{ animationDelay: `${HINT_DELAY}s` }}
      >
        화면을 눌러 예매하기
      </p>
    </main>
  );
}
