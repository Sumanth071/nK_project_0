/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        sand: {
          50: '#FAF9F6',
          100: '#F7F5F0',
          200: '#EFECE6',
          300: '#E4DFD5',
        },
        navy: {
          950: '#18181B',
          900: '#1F2421',
          800: '#27272A',
          700: '#3F3F46',
        },
        brand: {
          50: '#F0FDFA',
          100: '#CCFBF1',
          200: '#99F6E4',
          400: '#2DD4BF',
          500: '#14B8A6',
          600: '#0D9488',
          700: '#0F766E',
          800: '#115E59',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        serif: ['"Instrument Serif"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(24, 24, 27, 0.04), 0 6px 20px -8px rgba(24, 24, 27, 0.07)',
        elevated: '0 4px 12px rgba(24, 24, 27, 0.06), 0 18px 36px -12px rgba(24, 24, 27, 0.12)',
      },
    },
  },
  plugins: [],
};
