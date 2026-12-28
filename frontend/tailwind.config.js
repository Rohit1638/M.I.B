/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          50:  '#fff8f0',
          100: '#ffeedd',
          200: '#ffd4a8',
          300: '#ffb96e',
          400: '#ff9530',
          500: '#f07a00',
          600: '#c46000',
          700: '#9a4a00',
          800: '#703600',
          900: '#4a2200',
        },
        warm: {
          50:  '#fdfaf6',
          100: '#f9f3eb',
          200: '#f0e4d0',
          300: '#e2cba8',
          400: '#ceab78',
          500: '#b98a4f',
        },
      },
      fontFamily: {
        display: ['"DM Serif Display"', 'Georgia', 'serif'],
        body:    ['"Plus Jakarta Sans"', 'sans-serif'],
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
        '4xl': '2rem',
      },
      boxShadow: {
        warm:  '0 4px 32px -4px rgba(240,122,0,0.15)',
        card:  '0 2px 20px -2px rgba(0,0,0,0.08)',
        float: '0 8px 40px -8px rgba(0,0,0,0.18)',
      },
    },
  },
  plugins: [],
}
