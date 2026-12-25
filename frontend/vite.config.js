import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const api = process.env.API_URL || "http://127.0.0.1:3001";
const port = Number(process.env.FRONTEND_PORT || 3000);
const headers = {
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};
const csp = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "frame-src https://www.openstreetmap.org",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

export default defineConfig({
  base: "./",
  plugins: [react()],
  build: { chunkSizeWarningLimit: 700 },
  server: {
    host: "127.0.0.1",
    port,
    strictPort: true,
    proxy: { "/api": api },
    headers,
  },
  preview: {
    host: "127.0.0.1",
    port,
    strictPort: true,
    proxy: { "/api": api },
    headers: { ...headers, "Content-Security-Policy": csp },
  },
});
