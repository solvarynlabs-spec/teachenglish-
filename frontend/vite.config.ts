import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// En développement, l'API FastAPI tourne sur :8000 (uvicorn main:app --reload).
const backend = "http://127.0.0.1:8000";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": backend,
      "/static": backend,
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
  test: {
    environment: "jsdom",
  },
});
