/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx}",
    "./components/**/*.{js,ts,jsx,tsx}",
    "./pages/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#f6faff",
        surface: "#f1f5fb",
        border: "#dbe6f3",
        "pastel-blue": "#bfdbfe",
        "pastel-blue-dark": "#93c5fd",
        "pastel-green": "#bbf7d0",
        "pastel-green-dark": "#86efac",
        "soft-yellow": "#fef08a",
        "soft-yellow-dark": "#fde047",
        primary: "#2563eb",
        "primary-soft": "#dbeafe",
        muted: "#64748b",
        "urgency-low": "#22c55e",
        "urgency-medium": "#eab308",
        "urgency-high": "#f97316",
        "urgency-emergency": "#dc2626",
      },
      transitionDuration: {
        DEFAULT: "200ms",
      },
      boxShadow: {
        "soft-xl": "0 18px 60px -28px rgba(15, 23, 42, 0.25)",
      },
    },
  },
  plugins: [],
};
