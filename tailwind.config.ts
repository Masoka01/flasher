import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bench: "#14181a",
        "bench-deep": "#0d1113",
        panel: { DEFAULT: "#1b2225", hi: "#222b2e" },
        line: { DEFAULT: "#2c363a", hi: "#3a474c" },
        copper: { DEFAULT: "#e0a458", hi: "#f0c084", deep: "#c9863f" },
        mint: { DEFAULT: "#7fd1ae", deep: "#5fb491" },
        ink: "#ece7db",
        muted: { DEFAULT: "#9aa8a8", dim: "#8a9898" },
      },
      fontFamily: {
        sans: ["var(--font-sans)"],
        mono: ["var(--font-mono)"],
      },
    },
  },
  plugins: [],
} satisfies Config;
