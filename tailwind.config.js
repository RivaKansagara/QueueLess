/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // QueueLess Clean & Minimal Theme
        ql: {
          white: "#FFFFFF",
          light: "#F7F9FC",
          sky: "#EAF2FF",
          blue: "#2563EB",
          blueHover: "#1D4ED8",
          navy: "#14213D",
          dark: "#14213D",
          muted: "#64748B",
          border: "#E2E8F0",
        },
        brand: {
          primary: "#2563EB",
          primaryHover: "#1D4ED8",
          secondary: "#EAF2FF",
          navy: "#14213D",
          dark: "#14213D",
          light: "#F7F9FC",
          sky: "#EAF2FF",
          bg: "#F7F9FC",
          text: "#14213D",
          muted: "#64748B",
          border: "#E2E8F0",
        },
      },
      fontFamily: {
        sans: ['"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Poppins"', '"Inter"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        'soft': '0 1px 3px rgba(20, 33, 61, 0.05), 0 4px 16px -2px rgba(20, 33, 61, 0.04)',
        'soft-md': '0 4px 20px -2px rgba(20, 33, 61, 0.08), 0 2px 6px -1px rgba(20, 33, 61, 0.04)',
        'soft-lg': '0 16px 32px -4px rgba(20, 33, 61, 0.10), 0 6px 14px -2px rgba(20, 33, 61, 0.05)',
        'ticket': '0 12px 30px -4px rgba(20, 33, 61, 0.09), 0 4px 12px -2px rgba(20, 33, 61, 0.04)',
      },
      animation: {
        'marquee': 'marquee 30s linear infinite',
      },
      keyframes: {
        marquee: {
          '0%': { transform: 'translateX(0%)' },
          '100%': { transform: 'translateX(-50%)' },
        },
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
      }
    },
  },
  plugins: [],
};
