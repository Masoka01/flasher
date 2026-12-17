import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: { extend: { colors: { bench: "#14181a", panel: "#1d2326", line: "#323c40", copper: "#e0a458", mint: "#7fd1ae" } } },
  plugins: [],
} satisfies Config;
