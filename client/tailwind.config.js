/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        wt: {
          bg: '#0f1115',
          surface: '#181b21',
          elevated: '#21262e',
          border: '#2c323d',
          emerald: '#10b981',
          amber: '#f59e0b',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
        mono: [
          'JetBrains Mono',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace',
        ],
      },
      keyframes: {
        floatReaction: {
          '0%': {
            opacity: '0',
            transform: 'translateY(12px) scale(0.7)',
          },
          '15%': {
            opacity: '1',
            transform: 'translateY(-12px) scale(1.1)',
          },
          '80%': {
            opacity: '0.95',
            transform: 'translateY(-110px) scale(1)',
          },
          '100%': {
            opacity: '0',
            transform: 'translateY(-155px) scale(0.9)',
          },
        },
      },
      animation: {
        'float-reaction': 'floatReaction 2.5s cubic-bezier(0.22, 1, 0.36, 1) forwards',
      },
    },
  },
  plugins: [],
};
