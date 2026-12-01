import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        surface: {
          DEFAULT: "#111113",
          elevated: "#18181B",
        },
        volt: {
          DEFAULT: "#DFFF00",
          light: "#EAFF4D",
          dark: "#BFE000",
        },
        onyx: {
          950: "#09090B",
          900: "#111113",
          850: "#16161A",
          800: "#1C1C21",
          700: "#27272A",
          600: "#3F3F46",
        },
      },
      fontFamily: {
        metric: ["var(--font-barlow)", "Barlow Condensed", "Impact", "sans-serif"],
        sans: ["var(--font-jakarta)", "Plus Jakarta Sans", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
        mono: ["var(--font-mono)", "JetBrains Mono", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};
export default config;
