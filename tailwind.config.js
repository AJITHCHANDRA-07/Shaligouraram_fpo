/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        fpo: {
          green: '#15803D',
          'green-dark': '#14532D',
          'green-light': '#DCFCE7',
          soil: '#5D4037',
          'soil-light': '#EFEBE9',
          harvest: '#F9A825',
          'harvest-dark': '#A16207',
          'harvest-light': '#FEF3C7',
          cream: '#FAF8F2',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Noto Sans Telugu"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
