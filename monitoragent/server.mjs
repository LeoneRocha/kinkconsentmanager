import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const root = path.dirname(fileURLToPath(import.meta.url));
const preferred = Number(process.env.MONITOR_PORT || 8787);
const openBrowser = !process.argv.includes("--no-open");

// Adapters de sincronização. Para adicionar outra fonte (ex.: Codex/Cursor),
// crie o adapter importando sync-core.mjs e inclua uma entrada aqui.
const adapters = [
  { name: "Claude Code", flag: "--no-claude-sync", module: "./claude-sync.mjs", start: "startClaudeSync" },
  { name: "Gemini (Antigravity)", flag: "--no-gemini-sync", module: "./gemini-sync.mjs", start: "startGeminiSync" },
];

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

// Devolve { file } ou { status, message } quando a URL não pode ser atendida.
function safePath(urlPath) {
  const invalid = { status: 400, message: "Requisição inválida" };
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath.split("?")[0]);
  } catch {
    return invalid; // escape malformado (ex.: /%zz)
  }
  if (decoded.includes("\0")) return invalid; // fs.stat lança com byte nulo
  const rel = decoded === "/" ? "/index.html" : decoded;
  const resolved = path.normalize(path.join(root, rel));
  // o separador impede o acesso a uma pasta irmã com o mesmo prefixo
  if (!resolved.startsWith(root + path.sep)) return { status: 403, message: "Acesso negado" };
  return { file: resolved };
}

const server = http.createServer((req, res) => {
  const { file, status, message } = safePath(req.url || "/");
  if (!file) {
    res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
    res.end(message);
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

async function beginSync() {
  // carrega todos os adapters antes de iniciar, para registrar os provedores de atividade
  const loaded = [];
  for (const a of adapters) {
    if (process.argv.includes(a.flag)) {
      console.log("Sincronização com " + a.name + " desativada (" + a.flag + ").");
      continue;
    }
    try {
      const mod = await import(a.module);
      loaded.push({ ...a, mod });
    } catch (err) {
      console.error("Não foi possível carregar o adapter " + a.name + ":", err && err.message ? err.message : err);
    }
  }
  for (const a of loaded) {
    try {
      a.mod[a.start](2000);
      console.log("Sincronização automática com " + a.name + " ativa (a cada 2 s). Use " + a.flag + " para desativar.");
    } catch (err) {
      console.error("Não foi possível iniciar a sincronização com " + a.name + ":", err && err.message ? err.message : err);
    }
  }
  if (loaded.length > 1) console.log("Convivência: prevalece em agents-status.json a fonte com atividade real mais recente.");
}

// Registrado uma única vez: um callback em listen() se acumularia a cada porta ocupada.
server.once("listening", () => {
  const url = "http://localhost:" + server.address().port + "/";
  console.log("Monitor 3D de agentes em " + url);
  console.log("Pasta: " + root);
  console.log("Pressione Ctrl+C para encerrar.");
  beginSync();
  if (openBrowser) {
    const cmd = process.platform === "win32" ? "cmd" : process.platform === "darwin" ? "open" : "xdg-open";
    const args = process.platform === "win32" ? ["/c", "start", "", url] : [url];
    const child = spawn(cmd, args, { detached: true, stdio: "ignore" });
    child.unref();
  }
});

function listen(port, attempts) {
  server.once("error", (err) => {
    if (err.code === "EADDRINUSE" && attempts > 0) {
      listen(port + 1, attempts - 1);
      return;
    }
    console.error(err);
    process.exit(1);
  });
  server.listen(port, "127.0.0.1");
}

listen(preferred, 10);
