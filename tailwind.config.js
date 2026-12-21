/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#163a34',
        muted: '#71817d',
        canvas: '#f6f8f6',
        panel: '#ffffff',
        leaf: '#168f78',
        mint: '#dff3ec',
        line: '#e7ece9',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 24px 70px -32px rgba(20, 54, 46, 0.2)',
      },
    },
  },
  plugins: [],
};
