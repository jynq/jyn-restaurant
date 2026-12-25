import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// W dev Vite przekazuje /parties/* (WebSockety) i /api/* do `wrangler dev` na :8787,
// więc klient łączy się zawsze z własnym hostem (tak jak po wdrożeniu).
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icon.svg", "apple-touch-icon.png"],
      manifest: {
        name: "Menu QR",
        short_name: "Menu QR",
        description: "Zamówienie do stolika z telefonu, prosto na ekran kuchni.",
        lang: "pl",
        display: "standalone",
        background_color: "#ffffff",
        theme_color: "#d3202f",
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
        shortcuts: [{ name: "Ekran kuchni", url: "/kuchnia" }],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,woff2}"],
        navigateFallbackDenylist: [/^\/api\//, /^\/parties\//, /^\/health/],
      },
    }),
  ],
  server: {
    proxy: {
      "/parties": { target: "http://localhost:8787", ws: true },
      "/api": { target: "http://localhost:8787" },
    },
  },
});
