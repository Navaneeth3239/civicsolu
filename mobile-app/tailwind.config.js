/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}', '../shared/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          900: '#14243A',
          800: '#1C314D',
          700: '#243B55',
        },
        teal: {
          600: '#087F82',
          700: '#066669',
        },
      },
      borderRadius: {
        card: '12px',
        sheet: '14px',
      },
    },
  },
  plugins: [],
};
