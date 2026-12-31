/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        pine: {
          bg: '#0E1410',
          deep: '#0B100D',
          surface: '#141C16',
          card: '#162019',
          elevated: '#1B271F',
          border: '#253529',
          borderSoft: '#1E2C22',
          muted: '#849A8A',
          dim: '#607566',
          text: '#EDF5EE',
        },
        mint: {
          DEFAULT: '#4ADE80',
          bright: '#6EE792',
          soft: '#1F3928',
          glow: 'rgba(74, 222, 128, 0.22)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
      },
      boxShadow: {
        card: '0 8px 30px rgba(0, 0, 0, 0.28)',
        glow: '0 0 24px rgba(74, 222, 128, 0.16)',
      },
    },
  },
  plugins: [],
};
