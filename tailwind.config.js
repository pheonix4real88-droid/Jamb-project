/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        gold: {
          200: '#ffecb0',
          300: '#ffe08a',
          400: '#f7cf5c',
          500: '#eebb3a',
          600: '#caa22a',
        },
        crimson: {
          400: '#ff5f72',
          500: '#f5203c',
          600: '#d60f2c',
        },
        ink: {
          700: '#121522',
          800: '#0b0d16',
          900: '#06070c',
        },
      },
    },
  },
  plugins: [],
};
