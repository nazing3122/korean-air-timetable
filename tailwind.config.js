/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ke: {
          navy: '#00256C',
          'navy-dark': '#00194A',
          'navy-light': '#0A3A8A',
          sky: '#5AC2E7',
          'sky-light': '#E8F7FC',
          'sky-dark': '#1E8BB5',
          red: '#CD2E3A',
        },
      },
      fontFamily: {
        sans: [
          '"Pretendard Variable"',
          'Pretendard',
          '"Noto Sans KR"',
          '-apple-system',
          'BlinkMacSystemFont',
          'system-ui',
          'sans-serif',
        ],
        mono: [
          '"JetBrains Mono"',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'monospace',
        ],
      },
    },
  },
  plugins: [],
};
