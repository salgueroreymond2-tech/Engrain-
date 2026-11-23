/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: '#F5F8FA',
        carbon: {
          DEFAULT: '#101216',
          950: '#0B0D11',
          900: '#111318',
          800: '#1A1D25',
          700: '#20242D',
        },
        graphite: {
          DEFAULT: '#1A1D25',
          800: '#20242D',
          700: '#292E38',
          600: '#343A45',
          500: '#7C899A',
          400: '#AAB5C4',
          300: '#C2CAD6',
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
          DEFAULT: '#111318',
          400: '#C2CAD6',
          500: '#9AA6B6',
          600: '#343A45',
          700: '#292E38',
          800: '#1A1D25',
          900: '#0B0D11',
        },
        accentPositive: {
          DEFAULT: '#25B58B',
        },
        accentError: {
          DEFAULT: '#F07178',
        },
        platinum: {
          DEFAULT: '#F5F8FA',
          50: '#FFFFFF',
          100: '#F5F8FA',
          200: '#E3E9ED',
          300: '#CFD7DC',
          400: '#B4C0C8',
        },
        trust: {
          DEFAULT: '#25B58B',
          50: '#E8F8F2',
          100: '#C7EFE0',
          500: '#25B58B',
          600: '#158B69',
          700: '#126F56',
        },
        warning: '#E5AD52',
        info: '#6BAEE8',
        surface: {
          DEFAULT: '#1A1D25',
          elevated: '#20242D',
          interactive: '#292E38',
          sidebar: '#111318',
        },
        border: {
          DEFAULT: '#343A45',
          subtle: '#292E38',
        },
        text: {
          DEFAULT: '#F5F8FA',
          secondary: '#C2CAD6',
          muted: '#9AA6B6',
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
