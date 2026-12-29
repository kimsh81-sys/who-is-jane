import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { asset } from '../lib/cn';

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

const FIRST_DELAY = 0.5;
const LINE_GAP = 0.82;
const STAMP_DELAY = FIRST_DELAY + (INTRO_LINES.length - 1) * LINE_GAP + 0.5;
const HINT_DELAY = STAMP_DELAY + 0.9;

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
      className="wj-vignette relative flex min-h-screen cursor-pointer select-none flex-col items-center justify-center overflow-hidden px-6 py-20 outline-none"
    >
      <div className="relative text-center sm:text-left">
        <div className="space-y-2.5 sm:space-y-3">
          {INTRO_LINES.map((line, i) => (
            <p
              key={line}
              className="animate-line-in whitespace-nowrap text-[13.5px] leading-[2.2] tracking-[0.06em] text-foreground sm:text-[17px] sm:leading-[2.3]"
              style={{ animationDelay: `${FIRST_DELAY + i * LINE_GAP}s` }}
            >
              {line}
            </p>
          ))}
        </div>

        <img
          src={asset('images/handprint.png')}
          alt="넷째 손가락이 잘린 손도장"
          width={864}
          height={1152}
          className="animate-stamp mx-auto mt-3 w-[84px] opacity-90 sm:absolute sm:-right-24 sm:bottom-[-118px] sm:mt-0 sm:w-[112px]"
          style={{ animationDelay: `${STAMP_DELAY}s` }}
        />
      </div>

      <div
        className="animate-fade-in absolute bottom-10 left-0 right-0 text-center"
        style={{ animationDelay: `${HINT_DELAY}s` }}
      >
        <p className="animate-pulse-soft text-[11px] tracking-[0.42em] text-muted-foreground">
          화면을 눌러 예매하기
        </p>
      </div>
    </main>
  );
}
