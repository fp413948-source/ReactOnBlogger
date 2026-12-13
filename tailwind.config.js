/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: {
          bg: 'var(--bg)',
          elevated: 'var(--bg-elevated)',
          panel: 'var(--bg-panel)',
          text: 'var(--text)',
          muted: 'var(--text-muted)',
          faint: 'var(--text-faint)',
          border: 'var(--border)',
          strong: 'var(--border-strong)',
          accent: 'var(--accent)',
          'accent-hover': 'var(--accent-hover)',
        },
      },
      fontFamily: {
        sans: ['var(--sans)'],
        display: ['var(--heading)'],
        mono: ['var(--mono)'],
      },
      borderRadius: {
        ink: '2px',
      },
    },
  },
  plugins: [],
}
