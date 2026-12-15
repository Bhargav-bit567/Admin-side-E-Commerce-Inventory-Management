/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        nike: { black: '#111111', red: '#FA5400', gray: '#757575' }
      }
    }
  },
  plugins: []
};
