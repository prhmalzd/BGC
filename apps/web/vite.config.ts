import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

const proxy = { "/api": "http://127.0.0.1:3000" };
export default defineConfig({
  plugins: [
    react(), tailwind(),
    VitePWA({
      manifest: {
        name: "بچینیم", short_name: "بچینیم", lang: "fa", dir: "rtl",
        theme_color: "#245747", background_color: "#FAF6ED",
        icons: [{src: "/logo.svg", sizes: "any", type: "image/svg+xml"}],
      },
      workbox: { navigateFallbackDenylist: [/^\/api\//] },
    }),
  ],
  server: { host: "127.0.0.1", port: 5173, strictPort: true, proxy },
  preview: { host: "127.0.0.1", proxy },
});
