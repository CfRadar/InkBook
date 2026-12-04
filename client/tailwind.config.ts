import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        hand: ['var(--font-hand)', 'Kalam', 'cursive'],
        ui: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        paper: 'var(--paper-bg)',
        'paper-line': 'var(--paper-line)',
        'paper-margin': 'var(--paper-margin)',
        'ink-black': 'var(--ink-black)',
        'ink-blue': 'var(--ink-blue)',
        cover: 'var(--cover-bg)',
        'cover-dark': 'var(--cover-dark)',
      },
    },
  },
  plugins: [],
};

export default config;
