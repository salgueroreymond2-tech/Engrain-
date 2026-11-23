/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: 'var(--color-text)',
        carbon: {
          DEFAULT: 'var(--color-background)',
          950: 'var(--color-sidebar)',
          900: 'var(--color-surface-elevated)',
          800: 'var(--color-surface)',
          700: 'var(--color-surface-interactive)',
        },
        graphite: {
          DEFAULT: 'var(--color-surface)',
          800: 'var(--color-surface)',
          700: 'var(--color-surface-elevated)',
          600: 'var(--color-border)',
          500: 'var(--color-text-secondary)',
          400: 'var(--color-text-secondary)',
          300: 'var(--color-text-secondary)',
        },
        primary: {
          DEFAULT: '#00B8A9',
          50: '#E6FAF8',
          100: '#C5F1EC',
          200: '#8DE2D9',
          300: '#53D1C5',
          400: '#20C3B5',
          500: '#00B8A9',
          600: '#009A8D',
          700: '#08776F',
        },
        secondary: {
          DEFAULT: 'var(--color-sidebar)',
          400: 'var(--color-text-secondary)',
          500: 'var(--color-text-secondary)',
          600: 'var(--color-border)',
          700: 'var(--color-surface-interactive)',
          800: 'var(--color-surface)',
          900: 'var(--color-sidebar)',
        },
        accentPositive: {
          DEFAULT: '#25B58B',
        },
        accentError: {
          DEFAULT: '#F07178',
        },
        platinum: {
          DEFAULT: 'var(--color-text)',
          50: '#FFFFFF',
          100: '#F5F8FA',
          200: '#E3E9ED',
          300: '#CFD7DC',
          400: '#B4C0C8',
        },
        trust: {
          DEFAULT: 'var(--color-success)',
          50: '#E8F8F2',
          100: '#C7EFE0',
          500: '#25B58B',
          600: '#158B69',
          700: '#126F56',
        },
        warning: 'var(--color-warning)',
        info: 'var(--color-info)',
        surface: {
          DEFAULT: 'var(--color-surface)',
          elevated: 'var(--color-surface-elevated)',
          interactive: 'var(--color-surface-interactive)',
          sidebar: 'var(--color-sidebar)',
        },
        border: {
          DEFAULT: 'var(--color-border)',
          subtle: 'var(--color-border-subtle)',
        },
        text: {
          DEFAULT: 'var(--color-text)',
          secondary: 'var(--color-text-secondary)',
          muted: 'var(--color-text-muted)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Manrope', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'automotive': '0 4px 20px -2px rgba(17, 19, 24, 0.45)',
        'automotive-lg': '0 10px 30px -4px rgba(17, 19, 24, 0.6)',
        'subtle': '0 1px 3px 0 rgba(0, 0, 0, 0.2), 0 1px 2px -1px rgba(0, 0, 0, 0.2)',
        'brand-glow': '0 0 20px rgba(0, 184, 169, 0.18)',
      },
      animation: {
        'pulse-subtle': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
    },
  },
  plugins: [],
}
