/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        indigo: { 950: "#1e1b4b" },
        rag: {
          exceeded: "#059669",
          on_track: "#16a34a",
          at_risk: "#f59e0b",
          behind: "#dc2626",
          to_do: "#94a3b8",
        },
      },
      fontFamily: { sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
};
