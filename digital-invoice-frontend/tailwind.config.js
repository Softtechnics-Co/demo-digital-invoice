/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx}",
    "./components/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      colors: {
        ledger: {
          bg: "#F6F5FD",
          surface: "#FFFFFF",
          ink: "#241E3D",
          line: "#E4E1F7",
          accent: "#7C3AED",
          accentDark: "#5B21B6",
          accent2: "#E11D48",
          accent3: "#059669",
          accent4: "#D97706",
          accent5: "#0891B2",
        },
      },
      backgroundImage: {
        "ledger-hero": "linear-gradient(135deg, #7C3AED 0%, #5B21B6 45%, #DB2777 100%)",
        "ledger-card": "linear-gradient(135deg, #7C3AED 0%, #0891B2 100%)",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "ui-sans-serif", "system-ui", "sans-serif"],
        serif: ["Georgia", "Cambria", "Times New Roman", "serif"],
        mono: ["Menlo", "Consolas", "monospace"],
      },
    },
  },
  plugins: [],
};