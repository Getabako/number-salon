/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'salon-primary': '#3D3D3D',
        'salon-primary-dark': '#2A2A2A',
        'salon-light': '#F8F6F4',
      },
    },
  },
  plugins: [],
}
