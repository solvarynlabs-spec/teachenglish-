/**
 * Serveur de production pour un hébergement Node.js (Hostinger) : sert l’interface compilée (dist/) et relaie
 * l’API vers le serveur Python (Render…). Les visiteurs restent sur un seul domaine : cookies de session,
 * connexion Google et flux de réponses de l’IA fonctionnent sans configuration CORS.
 *
 *   BACKEND_URL=https://teachinenglish-api.onrender.com node server.mjs
 *
 * Aucune dépendance : modules intégrés de Node.js uniquement.
 */
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import http from "node:http";
import https from "node:https";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "dist");
const PORT = Number(process.env.PORT || 3000);
const BACKEND = process.env.BACKEND_URL ? new URL(process.env.BACKEND_URL) : null;

/** Chemins servis par le serveur Python. */
export const PROXIED = ["/api/", "/static/", "/healthz", "/readyz", "/docs", "/redoc", "/openapi.json"];

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".mp4": "video/mp4",
  ".vtt": "text/vtt; charset=utf-8",
};

export function isProxied(url) {
  const pathname = url.split("?")[0];
  return PROXIED.some((prefix) => (prefix.endsWith("/") ? pathname.startsWith(prefix) : pathname === prefix || pathname.startsWith(`${prefix}/`)));
}

function proxy(req, res) {
  if (!BACKEND) {
    res.writeHead(503, { "content-type": "application/json" });
    res.end(JSON.stringify({ detail: "BACKEND_URL n’est pas configuré sur ce serveur." }));
    return;
  }
  const client = BACKEND.protocol === "https:" ? https : http;
  const forwardedFor = [req.headers["x-forwarded-for"], req.socket.remoteAddress].filter(Boolean).join(", ");
  const headers = {
    ...req.headers,
    host: BACKEND.host,
    "x-forwarded-for": forwardedFor,
    "x-forwarded-proto": req.headers["x-forwarded-proto"] || "https",
    "x-forwarded-host": req.headers.host || "",
  };
  const upstream = client.request(
    {
      protocol: BACKEND.protocol,
      hostname: BACKEND.hostname,
      port: BACKEND.port || (BACKEND.protocol === "https:" ? 443 : 80),
      method: req.method,
      path: req.url,
      headers,
      timeout: 120_000,
    },
    (answer) => {
      // Pas de mise en tampon : les réponses de l’IA arrivent en flux (NDJSON).
      res.writeHead(answer.statusCode || 502, answer.headers);
      answer.pipe(res);
    }
  );
  upstream.on("timeout", () => upstream.destroy(new Error("timeout")));
  upstream.on("error", () => {
    if (!res.headersSent) {
      res.writeHead(502, { "content-type": "application/json" });
      res.end(JSON.stringify({ detail: "Le serveur de l’application ne répond pas. Réessayez dans quelques secondes." }));
    } else {
      res.end();
    }
  });
  req.pipe(upstream);
}

async function serveFile(req, res) {
  const pathname = decodeURIComponent(req.url.split("?")[0]);
  let file = path.normalize(path.join(ROOT, pathname));
  if (!file.startsWith(ROOT)) {
    res.writeHead(400).end();
    return;
  }
  let info = await stat(file).catch(() => null);
  if (!info || info.isDirectory()) {
    // Application à page unique : toute route inconnue renvoie index.html (le routeur React s’en charge).
    file = path.join(ROOT, "index.html");
    info = await stat(file).catch(() => null);
  }
  if (!info) {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("Interface non compilée (npm run build).");
    return;
  }
  const hashed = file.includes(`${path.sep}assets${path.sep}`);
  res.writeHead(200, {
    "content-type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream",
    "content-length": info.size,
    "cache-control": hashed ? "public, max-age=31536000, immutable" : "no-cache",
    "x-content-type-options": "nosniff",
  });
  if (req.method === "HEAD") res.end();
  else createReadStream(file).pipe(res);
}

export const server = http.createServer((req, res) => {
  if (isProxied(req.url || "/")) proxy(req, res);
  else if (req.method === "GET" || req.method === "HEAD") serveFile(req, res);
  else res.writeHead(405).end();
});

// Démarrage sans condition : Hostinger lance ce fichier via son propre chargeur (process.argv[1] n’est pas ce
// fichier) et exige un appel à listen() dans les 3 secondes.
server.listen(PORT, () => {
  console.log(JSON.stringify({ level: "info", message: `TeachInEnglish sur le port ${PORT}, API : ${BACKEND?.origin ?? "non configurée"}` }));
});
