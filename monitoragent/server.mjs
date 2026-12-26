import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const root = path.dirname(fileURLToPath(import.meta.url));
const preferred = Number(process.env.MONITOR_PORT || 8787);
const openBrowser = !process.argv.includes("--no-open");
const claudeSync = !process.argv.includes("--no-claude-sync");

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
  ".ico": "image/x-icon",
};

function safePath(urlPath) {
  const decoded = decodeURIComponent(urlPath.split("?")[0]);
  const rel = decoded === "/" ? "/index.html" : decoded;
  const resolved = path.normalize(path.join(root, rel));
  if (!resolved.startsWith(root)) return null;
  return resolved;
}

const server = http.createServer((req, res) => {
  const file = safePath(req.url || "/");
  if (!file) {
    res.writeHead(403);
    res.end("Acesso negado");
    return;
  }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Arquivo não encontrado");
      return;
    }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, {
      "Content-Type": types[ext] || "application/octet-stream",
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "Pragma": "no-cache",
    });
    fs.createReadStream(file).pipe(res);
  });
});

async function beginClaudeSync() {
  if (!claudeSync) {
    console.log("Sincronização com o Claude Code desativada (--no-claude-sync). O agents-status.json pode ser editado manualmente.");
    return;
  }
  try {
    const mod = await import("./claude-sync.mjs");
    mod.startClaudeSync(2000);
    console.log("Sincronização automática com o Claude Code ativa (a cada 2 s). Use --no-claude-sync para desativar.");
  } catch (err) {
    console.error("Não foi possível iniciar a sincronização com o Claude Code:", err && err.message ? err.message : err);
  }
}

function listen(port, attempts) {
  server.once("error", (err) => {
    if (err.code === "EADDRINUSE" && attempts > 0) {
      listen(port + 1, attempts - 1);
      return;
    }
    console.error(err);
    process.exit(1);
  });
  server.listen(port, "127.0.0.1", () => {
    const url = "http://localhost:" + port + "/";
    console.log("Monitor 3D de agentes em " + url);
    console.log("Pasta: " + root);
    console.log("Pressione Ctrl+C para encerrar.");
    beginClaudeSync();
    if (openBrowser) {
      const cmd = process.platform === "win32" ? "cmd" : process.platform === "darwin" ? "open" : "xdg-open";
      const args = process.platform === "win32" ? ["/c", "start", "", url] : [url];
      const child = spawn(cmd, args, { detached: true, stdio: "ignore" });
      child.unref();
    }
  });
}

listen(preferred, 10);
