/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { 950: '#101828', 900: '#182230', 800: '#263445' },
        brand: { 50: '#eef2ff', 100: '#e0e7ff', 500: '#6366f1', 600: '#4f46e5', 700: '#4338ca' },
      },
      boxShadow: { soft: '0 12px 35px rgba(16, 24, 40, .07)' },
      borderRadius: { '2.5xl': '1.25rem' },
    },
  },
  plugins: [],
};
