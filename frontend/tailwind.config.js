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
          DEFAULT: '#202830',
          950: '#10181E',
          900: '#151F26',
          800: '#29353D',
          700: '#32414A',
        },
        graphite: {
          DEFAULT: '#29353D',
          800: '#32414A',
          700: '#35434C',
          600: '#40505A',
          500: '#687984',
          400: '#B4C0C8',
          300: '#CFD7DC',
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
          DEFAULT: '#202830',
          400: '#B4C0C8',
          500: '#687984',
          600: '#40505A',
          700: '#34454D',
          800: '#29353D',
          900: '#151F26',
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
          DEFAULT: '#29353D',
          elevated: '#32414A',
          interactive: '#34454D',
          sidebar: '#151F26',
        },
        border: {
          DEFAULT: '#40505A',
          subtle: '#35434C',
        },
        text: {
          DEFAULT: '#F5F8FA',
          secondary: '#B4C0C8',
          muted: '#8FA1AD',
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
