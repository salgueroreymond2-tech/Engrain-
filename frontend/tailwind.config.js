/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: '#222A2E',
        carbon: {
          DEFAULT: '#111318',
          950: '#0B0C10',
          900: '#111318',
          800: '#181B22',
        },
        graphite: {
          DEFAULT: '#242830',
          800: '#1F2229',
          700: '#242830',
          600: '#323743',
          500: '#474D5E',
          400: '#AAB4C3',
        },
        primary: {
          DEFAULT: '#007C72', // Turquesa accesible (contraste AA con blanco)
          50: '#E6FCF5',
          100: '#CCF9EB',
          200: '#99F3D6',
          300: '#66EEC2',
          400: '#33E9AD',
          500: '#007C72',
          600: '#00685F',
          700: '#00574F',
        },
        secondary: {
          DEFAULT: '#222A2E', // Grafito oscuro
          400: '#AAB4C3',
          800: '#1A2024',
          900: '#151A1E',
        },
        accentPositive: {
          DEFAULT: '#4CAF50', // Verde accesible
        },
        accentError: {
          DEFAULT: '#D32F2F', // Rojo accesible
        },
        platinum: {
          DEFAULT: '#F4F5F7',
          50: '#FFFFFF',
          100: '#FAFAFB',
          200: '#F4F5F7',
          300: '#E5E7EB',
          400: '#D1D5DB',
        },
        trust: {
          DEFAULT: '#16A34A',
          50: '#F0FDF4',
          100: '#DCFCE7',
          500: '#22C55E',
          600: '#16A34A',
          700: '#15803D',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Manrope', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'automotive': '0 4px 20px -2px rgba(17, 19, 24, 0.45)',
        'automotive-lg': '0 10px 30px -4px rgba(17, 19, 24, 0.6)',
        'orange-glow': '0 0 25px -5px rgba(249, 115, 22, 0.3)',
        'subtle': '0 1px 3px 0 rgba(0, 0, 0, 0.2), 0 1px 2px -1px rgba(0, 0, 0, 0.2)',
      },
      animation: {
        'pulse-subtle': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
    },
  },
  plugins: [],
}
