// Constantes do Monitor 3D: status, papéis, chaves de localStorage, modos de visualização e parâmetros.

export const STATUS = {
  idle: { label: "Inativo", color: "#6b7280", hex: 0x6b7280 },
  working: { label: "Trabalhando", color: "#f97316", hex: 0xf97316 },
  done: { label: "Concluído", color: "#22c55e", hex: 0x22c55e },
  waiting: { label: "Aguardando", color: "#a855f7", hex: 0xa855f7 },
  waiting_user: { label: "Aguardando usuário", color: "#eab308", hex: 0xeab308 },
};
export const ROLE = { orchestrator: "Orquestrador", subagent: "Subagente", agent: "Agente" };

export const VIEW_KEY = "kcm-monitor-view";
export const VIEWS = ["podio", "escritorio", "parede", "arena"];
export const VIEW_LABEL = { podio: "Pódio", escritorio: "Escritório", parede: "Parede", arena: "Arena" };
// Nomes antigos salvos no localStorage: "podium" era o modo com palco e mesas (agora "escritorio").
export const VIEW_ALIASES = { podium: "escritorio", wall: "parede" };

export const DONE_GRACE_MS = 60 * 1000; // done (verde) por 60 s após finishedAt; depois idle (cinza)

export const DEFAULT_MODEL_ALIASES = { opus: "Opus", sonnet: "Sonnet", haiku: "Haiku", hydrogen: "Hydrogen", neon: "Neon", helium: "Helium", pro: "Pro", flash: "Flash" };
export const EFFORT_LEVELS = ["low", "medium", "high", "max", "xhigh", "minimal"];

export const SOUND_KEY = "kcm-monitor-sound";
export const SOUND_VOL_KEY = "kcm-monitor-sound-volume";
export const MUSIC_KEY = "kcm-monitor-music";

export const DEMO_NAMES = [
  ["Subagente i18n", "subagent", "Traduzir textos do formulário", "Revisando es-ES"],
  ["Subagente E-mail", "subagent", "Template de e-mail de contato", "Montando versão HTML"],
  ["Agente Cache", "agent", "Cache multi-tier do bloqueio", "Gravando contadores"],
  ["Agente Acessibilidade", "agent", "Revisar contraste e teclado", "Checando foco visível"],
  ["Orquestrador QA", "orchestrator", "Coordenar testes finais", "Distribuindo cenários"],
  ["Subagente Logs", "subagent", "Logs do envio de contato", "Conferindo correlação"],
  ["Agente Privacidade", "agent", "Checagem LGPD do formulário", "Validando retenção"],
  ["Subagente Protótipo", "subagent", "Ajustar tela protótipo", "Alinhando categorias"],
];
export const DEMO_STATUSES = ["working", "done", "waiting", "waiting_user", "idle"];

export const RACE_TIERS = [
{ key: "high", label: "1º · HIGH", y: 3.0, z: -4.3, depth: 3.8, color: 0xf5c542, css: "#ffd45a", body: 0x2a2416 },
{ key: "medium", label: "2º · MEDIUM", y: 1.8, z: -0.3, depth: 3.8, color: 0xcfd8e6, css: "#e6edf7", body: 0x1d2436 },
{ key: "low", label: "3º · LOW", y: 0.8, z: 3.7, depth: 3.8, color: 0xcd7f32, css: "#e39a55", body: 0x261c16 },
];
export const RACE_SPACING_X = 3.3;
