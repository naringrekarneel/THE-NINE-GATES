/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        abyss: '#090b10',
        slateRuin: '#131826',
        mistRuin: '#1d2538',
        divineGold: '#f5d076',
        ember: '#ff7b39',
        ashWhite: '#e6e1d6',
      },
      fontFamily: {
        display: ['"Cinzel"', 'Georgia', '"Times New Roman"', 'serif'],
        body: ['"Cormorant Garamond"', 'Georgia', '"Palatino Linotype"', 'serif'],
      },
    },
  },
  plugins: [],
};
