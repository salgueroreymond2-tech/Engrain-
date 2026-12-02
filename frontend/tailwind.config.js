/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#1F2933',
        carbon: { DEFAULT: '#F5F3EE', 950: '#E6E9E1', 900: '#EEF0E9', 800: '#F2F3EE', 700: '#D8DCD2' },
        graphite: { DEFAULT: '#202830', 800: '#FFFFFF', 700: '#EEF0E9', 600: '#D8DCD2', 500: '#879087', 400: '#5B6570', 300: '#374151' },
        // The default is the approved dark olive so text and CTAs meet WCAG AA on light surfaces.
        primary: { DEFAULT: '#566246', 50: '#F3F5EF', 100: '#E2E7D9', 200: '#C8D1B9', 300: '#AAB799', 400: '#87956F', 500: '#6E7C58', 600: '#566246', 700: '#414B35' },
        // "brand" intentionally resolves to olive throughout the app. Turquoise remains reserved for the logo and tiny brand accents.
        brand: { DEFAULT: '#566246', 50: '#F3F5EF', 100: '#E2E7D9', 300: '#AAB799', 400: '#87956F', 500: '#6E7C58', 600: '#566246', 700: '#414B35' },
        accent: '#00B8A9',
        secondary: { DEFAULT: '#EEF0E9', 400: '#5B6570', 500: '#879087', 600: '#D8DCD2', 700: '#EEF0E9', 800: '#FFFFFF', 900: '#F5F3EE' },
        accentPositive: { DEFAULT: '#3E7A5A' },
        accentError: { DEFAULT: '#B54747' },
        platinum: { DEFAULT: '#1F2933', 50: '#FFFFFF', 100: '#F5F3EE', 200: '#E6E9E1', 300: '#D8DCD2', 400: '#879087' },
        trust: { DEFAULT: '#3E7A5A', 50: '#EDF7F0', 100: '#D6EDDD', 300: '#4E916B', 500: '#3E7A5A', 600: '#2F5F45', 700: '#244B36' },
        warning: '#A66E1E',
        info: '#376B8F',
        surface: { DEFAULT: '#FFFFFF', elevated: '#FFFFFF', interactive: '#EEF0E9', sidebar: '#202830' },
        border: { DEFAULT: '#D8DCD2', subtle: '#E6E9E1' },
        text: { DEFAULT: '#1F2933', secondary: '#5B6570', muted: '#7A847D' },
      },
      fontFamily: { sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'], display: ['Manrope', 'Inter', 'system-ui', 'sans-serif'] },
      boxShadow: {
        automotive: '0 12px 30px -22px rgba(31, 41, 51, .42)',
        'automotive-lg': '0 24px 56px -30px rgba(31, 41, 51, .38)',
        subtle: '0 2px 6px rgba(31, 41, 51, .08)',
        'brand-glow': '0 10px 24px -14px rgba(86, 98, 70, .45)',
      },
      animation: { 'pulse-subtle': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite' },
    },
  },
  plugins: [],
};
