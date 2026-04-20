/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        aviation: {
          50: '#eef6ff',
          100: '#d9ebff',
          200: '#bcdcff',
          300: '#8ec6ff',
          400: '#59a5ff',
          500: '#3381fc',
          600: '#1d62f1',
          700: '#154dde',
          800: '#1840b4',
          900: '#1a398e',
          950: '#0f1d3d',
        },
        sky: {
          950: '#0a1628',
        },
        cockpit: {
          dark: 'rgb(var(--cockpit-dark) / <alpha-value>)',
          panel: 'rgb(var(--cockpit-panel) / <alpha-value>)',
          card: 'rgb(var(--cockpit-card) / <alpha-value>)',
          border: 'rgb(var(--cockpit-border) / 0.12)',
          glow: 'rgb(var(--cockpit-glow) / <alpha-value>)',
        },
      },
    },
  },
  plugins: [],
};
