import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    allowedHosts: [
      "f03c-103-5-135-84.ngrok-free.app",
      "bfce-103-5-135-84.ngrok-free.app",
      "*",
    ],
    proxy: {
      "/api": "http://localhost:8000",
    },
  },
});
