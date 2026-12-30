import type { Config } from "tailwindcss";

// Design System derived from the uploaded dark warm-obsidian & amber reference UI
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: "#110F0D",
          900: "#141210",
          850: "#181512",
          800: "#211D19",
          750: "#26221E",
          700: "#2E2924",
          600: "#3B352E",
        },
        ambercore: {
          300: "#FFD08A",
          400: "#FFB85C",
          500: "#F5B461",
          600: "#D98D32",
          700: "#A8661D",
        },
        ink: {
          primary: "#F7F5F2",
          secondary: "#A39E96",
          muted: "#7A736B",
        },
        water: {
          glow: "#38BDF8",
          deep: "#0284C7",
        },
        status: {
          ok: "#34D399",
          warn: "#F5B461",
          danger: "#F87171",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "Plus Jakarta Sans", "Inter", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "JetBrains Mono", "ui-monospace", "monospace"],
      },
      boxShadow: {
        "amber-glow": "0 0 24px rgba(245, 180, 97, 0.28)",
        "amber-sm": "0 0 12px rgba(245, 180, 97, 0.22)",
        card: "0 10px 30px rgba(0, 0, 0, 0.35)",
      },
      borderRadius: {
        card: "1.25rem",
        panel: "1.5rem",
      },
    },
  },
  plugins: [],
};

export default config;
