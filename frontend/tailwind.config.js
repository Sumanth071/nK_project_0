/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#070919',
          900: '#0E1330',
          800: '#19214B',
          700: '#2A356B',
        },
        brand: {
          50: '#EEF2FF',
          100: '#E0E7FF',
          200: '#C7D2FE',
          400: '#818CF8',
          500: '#6366F1',
          600: '#4F46E5',
          700: '#4338CA',
          800: '#3730A3',
        },
        prism: {
          cyan: '#06B6D4',
          violet: '#7C3AED',
          fuchsia: '#D946EF',
          rose: '#F43F5E',
          amber: '#F59E0B',
          emerald: '#10B981',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: '0 4px 24px -6px rgba(79, 70, 229, 0.10), 0 1px 3px 0 rgba(15, 23, 42, 0.05)',
        elevated: '0 14px 36px -8px rgba(79, 70, 229, 0.18), 0 6px 16px -6px rgba(6, 182, 212, 0.10)',
        glow: '0 0 28px -4px rgba(99, 102, 241, 0.35)',
      },
    },
  },
  plugins: [],
};
