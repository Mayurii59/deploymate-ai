/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#0b0e14',
        surface: '#111620',
        elevated: '#171d2b',
        border: '#232c3d',
        'border-strong': '#313d54',
        accent: {
          DEFAULT: '#38bdf8',
          hover: '#7dd3fc',
          muted: 'rgba(56, 189, 248, 0.12)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        panel: '0 12px 32px -12px rgba(0, 0, 0, 0.55)',
      },
    },
  },
  plugins: [],
};
