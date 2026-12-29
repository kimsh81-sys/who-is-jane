/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // 원본 사이트의 OKLCH 다크 브라운 팔레트를 sRGB로 변환한 값
        background: '#0c0806',
        foreground: '#ded6c9',
        card: '#15110d',
        'card-foreground': '#e6dfd3',
        primary: '#af2b25',
        'primary-foreground': '#f5efe4',
        muted: '#1e1a16',
        'muted-foreground': '#8e8479',
        accent: '#311f19',
        'accent-foreground': '#ede4d6',
        border: '#3b3129',
        input: '#3b3129',
        ring: '#af2b25',
        ink: {
          // 상태 배지 색
          pending: '#e0b15a',
          confirmed: '#86b37a',
          cancelled: '#8e8479',
        },
      },
      fontFamily: {
        serif: ['"Song Myung"', '"Noto Serif KR"', 'serif'],
        calligraphy: ['"Nanum Brush Script"', '"Song Myung"', 'serif'],
      },
      keyframes: {
        'line-in': {
          '0%': { opacity: '0', filter: 'blur(10px)', transform: 'translateY(8px)' },
          '100%': { opacity: '1', filter: 'blur(0)', transform: 'translateY(0)' },
        },
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        stamp: {
          '0%': { opacity: '0', transform: 'scale(1.55) rotate(-14deg)' },
          '60%': { opacity: '0.92', transform: 'scale(0.95) rotate(-8deg)' },
          '100%': { opacity: '0.9', transform: 'scale(1) rotate(-8deg)' },
        },
        'pulse-soft': {
          '0%, 100%': { opacity: '0.55' },
          '50%': { opacity: '1' },
        },
        'bounce-slow': {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(6px)' },
        },
      },
      animation: {
        'line-in': 'line-in 1.5s cubic-bezier(0.22, 1, 0.36, 1) both',
        'fade-up': 'fade-up 0.8s cubic-bezier(0.22, 1, 0.36, 1) both',
        'fade-in': 'fade-in 1.2s ease-out both',
        stamp: 'stamp 1.1s cubic-bezier(0.22, 1, 0.36, 1) both',
        'pulse-soft': 'pulse-soft 3.2s ease-in-out infinite',
        'bounce-slow': 'bounce-slow 1.8s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
