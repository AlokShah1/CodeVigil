export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["IBM Plex Sans", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["IBM Plex Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        ink: "#0f172a",
        muted: "#475569",
        surface: "#f8fafc",
        panel: "#ffffff",
        line: "#dbe4ee",
        brand: "#0f766e",
        brandDark: "#115e59",
        critical: "#b91c1c",
        high: "#c2410c",
        medium: "#b45309",
        low: "#0369a1",
        info: "#475569",
      },
      boxShadow: {
        panel: "0 1px 2px rgba(15,23,42,0.04), 0 8px 24px rgba(15,23,42,0.04)",
      },
    },
  },
  plugins: [],
};
