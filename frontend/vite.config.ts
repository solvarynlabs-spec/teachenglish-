import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// En développement, l'API FastAPI tourne sur :8000 (uvicorn main:app --reload).
// TIE_BACKEND_URL permet de viser un autre port si 8000 est déjà occupé.
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const backend = env.TIE_BACKEND_URL ?? "http://127.0.0.1:8000";


export default defineConfig({
  // Runtime JSX traduisant les textes de l'interface : un fichier du projet (src/i18n),
  // servi comme le reste du code source pour partager l'état de langue de l'application.
  // (TypeScript le trouve sous le nom « tie-i18n », voir tsconfig.json.)
  plugins: [react({ jsxImportSource: "/src/i18n" })],
  server: {
    port: 5173,
    // Écoute aussi sur 127.0.0.1 (et le réseau local) : http://localhost:5173 et http://127.0.0.1:5173 fonctionnent.
    host: true,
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
