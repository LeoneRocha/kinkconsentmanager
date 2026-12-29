// Sinal explícito de conclusão final da demanda, comum a Claude Code e Gemini.
// Arquivo separado: a sincronização automática reconstrói agents-status.json a cada ciclo
// e nunca grava este arquivo. O navegador lê o sinal pelo servidor estático existente.
import path from "node:path";
import { randomUUID } from "node:crypto";
import { HERE, readJson, writeAtomic, toLocalIso } from "./sync-core.mjs";

export const FINAL_FILE = path.join(HERE, "final-completion.json");

export function markFinalCompletion(source, now = Date.now()) {
  const prev = readJson(FINAL_FILE);
  // Evita duplicar uma chamada acidental repetida imediatamente pela mesma fonte.
  if (prev && prev.source === source && prev.finalDone && Number.isFinite(prev.at) &&
      now >= prev.at && now - prev.at < 3000) {
    return { changed: false, data: prev };
  }
  const data = { finalDone: toLocalIso(now) + "-" + randomUUID().slice(0, 8), source, at: now };
  writeAtomic(FINAL_FILE, data);
  return { changed: true, data };
}
