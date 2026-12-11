export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["IBM Plex Sans", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["IBM Plex Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        bgMain: "var(--bg-main)",
        surfaceCard: "var(--surface-card)",
        surfaceRaised: "var(--surface-raised)",
        borderLine: "var(--border-color)",
        textPrimary: "var(--text-primary)",
        textMuted: "var(--text-muted)",
        brand: "var(--brand-primary)",
        brandHover: "var(--brand-hover)",
        gold: "var(--gold-accent)",

        ink: "var(--text-primary)",
        muted: "var(--text-muted)",
        surface: "var(--bg-main)",
        panel: "var(--surface-card)",
        line: "var(--border-color)",
        brandDark: "var(--brand-hover)",

        critical: "var(--color-critical)",
        high: "var(--color-high)",
        medium: "var(--color-medium)",
        low: "var(--color-low)",
        info: "var(--text-muted)",
      },
      boxShadow: {
        panel: "var(--shadow-panel)",
        glow: "0 0 20px rgba(213, 181, 104, 0.15)",
      },
    },
  },
  plugins: [],
};
