import type { Config } from "tailwindcss";
// An import, not require(): Node 22.18+ and 24 load this .ts file as an ES module, where require doesn't exist
import animate from "tailwindcss-animate";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    container: {
      center: true,
      padding: "1.75rem",
      screens: {
        "2xl": "1120px",
      },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        // Matsalya Brand Tokens
        rose: {
          DEFAULT: "#8F3A62",
          hover: "#7B3054",
        },
        wine: {
          DEFAULT: "#5A2140",
          line: "#7D3F5E", // dividers on wine backgrounds
          text: "#F0D3E0", // body text on wine backgrounds
          muted: "#D9B3C6", // secondary text on wine backgrounds
        },
        blush: {
          DEFAULT: "#FCF1F5",
          2: "#F6DCE6",
        },
        sky: {
          DEFAULT: "#EEF5FA",
          2: "#D9E9F4",
          ink: "#3F6F95",
        },
        ink: "#2B2128",
        mutedInk: "#6B5D66",
        line: "#EADDE4",
        gold: "#E8B04A",
      },
      fontFamily: {
        sans: ["var(--font-ibm-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-ibm-mono)", "ui-monospace", "monospace"],
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
    },
  },
  plugins: [animate],
};

export default config;
