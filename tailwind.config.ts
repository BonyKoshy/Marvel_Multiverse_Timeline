import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)"],
        mono: ["var(--font-mono)"],
      },
      colors: {
        canvas: "var(--bg-canvas)",
        surface: {
          DEFAULT: "var(--bg-surface)",
          subtle: "var(--bg-surface-subtle)",
          elevated: "var(--bg-surface-elevated)",
        },
        border: {
          subtle: "var(--border-subtle)",
          DEFAULT: "var(--border-default)",
          strong: "var(--border-strong)",
        },
        content: {
          primary: "var(--text-primary)",
          secondary: "var(--text-secondary)",
          muted: "var(--text-muted)",
          disabled: "var(--text-disabled)",
        },
        accent: {
          DEFAULT: "var(--accent-primary)",
          hover: "var(--accent-hover)",
          subtle: "var(--accent-subtle)",
          foreground: "var(--accent-text)",
        },
        status: {
          completeBg: "var(--status-complete-bg)",
          completeText: "var(--status-complete-text)",
          completeBorder: "var(--status-complete-border)",
          progressBg: "var(--status-progress-bg)",
          progressText: "var(--status-progress-text)",
          progressBorder: "var(--status-progress-border)",
          upcomingBg: "var(--status-upcoming-bg)",
          upcomingText: "var(--status-upcoming-text)",
          upcomingBorder: "var(--status-upcoming-border)",
          announcedBg: "var(--status-announced-bg)",
          announcedText: "var(--status-announced-text)",
          announcedBorder: "var(--status-announced-border)",
          danger: "var(--status-danger)",
          dangerSubtle: "var(--status-danger-subtle)",
        },
      },
      borderRadius: {
        sm: "var(--radius-sm)",
        md: "var(--radius-md)",
        lg: "var(--radius-lg)",
        xl: "var(--radius-xl)",
      },
      boxShadow: {
        card: "var(--shadow-card)",
        popover: "var(--shadow-popover)",
        modal: "var(--shadow-modal)",
      },
    },
  },
  plugins: [],
};

export default config;
