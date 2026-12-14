import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // In dev, /api calls go to the local Express server.
    proxy: {
      "/api": "http://localhost:4000",
    },
  },
});
