/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx}'],
  darkMode: 'media',
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--fonte)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        marca: {
          50: '#f5f3ff', 100: '#ede9fe', 200: '#ddd6fe', 300: '#c4b5fd', 400: '#a78bfa',
          500: '#8b5cf6', 600: '#7c3aed', 700: '#6d28d9', 800: '#5b21b6', 900: '#4c1d95', 950: '#2e1065',
        },
      },
      boxShadow: {
        cartao: '0 1px 2px rgb(0 0 0 / 0.04), 0 1px 3px rgb(0 0 0 / 0.04)',
        folha: '0 -8px 30px rgb(0 0 0 / 0.12)',
      },
      keyframes: {
        subir: { from: { transform: 'translateY(16px)', opacity: 0 }, to: { transform: 'none', opacity: 1 } },
        aparecer: { from: { opacity: 0 }, to: { opacity: 1 } },
      },
      animation: {
        subir: 'subir 180ms cubic-bezier(.2,.8,.2,1)',
        aparecer: 'aparecer 150ms ease-out',
      },
    },
  },
  plugins: [],
};
