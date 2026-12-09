/** @type {import('tailwindcss').Config} */
export default {
  content: ['./app.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: { extend: {
    colors: { navy: { 50:'#eef3fa',100:'#d7e2f1',200:'#aec4e3',300:'#7f9fcf',400:'#4f78b6',500:'#2f5b9b',600:'#1f467e',700:'#173763',800:'#0f284a',900:'#0a1c35',950:'#06111f' }, saffron:'#e8a33d' },
    fontFamily: { sans: ['"Noto Sans"','"Noto Sans Telugu"','system-ui','sans-serif'] } } },
  plugins: [],
}
