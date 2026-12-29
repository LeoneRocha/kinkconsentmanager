import { InjectionToken } from '@angular/core';
import type { ChecklistVersionType } from '../models/enums';
import uiBehaviorJson from './ui-behavior.json';

export interface AppWorkerLoadingConfig {
  readonly totalDelayMs: number;
  readonly startDelayMs: number;
  readonly completionDelayMs: number;
  readonly progressTickMs: number;
  readonly virtualProgressCap: number;
}

/** Tempos de movimento da landing (e transições de UI reutilizáveis). */
export interface AppUiMotionConfig {
  /** Tempo de permanência do carrossel antes de avançar sozinho. */
  readonly storyAutoplayIntervalMs: number;
  /** Duração do slide horizontal do carrossel. */
  readonly carouselTransitionMs: number;
  /** Duração do fade-up das seções da landing. */
  readonly landingRevealMs: number;
  /** Atraso base entre itens do reveal da landing. */
  readonly landingRevealStaggerMs: number;
  /** Tempo de exibição do tooltip aberto por clique/toque (`appTapTooltip`) antes de sumir sozinho. */
  readonly tapTooltipDisplayMs: number;
}

/**
 * Modo do loading: `sober` (spinner neutro) ou `festive` (diabinho com frases; nos dias festivos muda só a frase).
 * O modo vem só da configuração/build: o splash do `index.html` e o Angular mostram sempre o mesmo.
 */
export type LoadingMode = 'sober' | 'festive';

/** Valores aceitos em `loading.mode`. */
export const LOADING_MODES: readonly LoadingMode[] = ['sober', 'festive'];

export interface AppLoadingBehaviorConfig {
  /** Modo do loading (padrão `sober`). O splash do `index.html` segue o mesmo modo, resolvido no build. */
  readonly mode: LoadingMode;
  /** Atraso antes de exibir o loading global de navegação (evita piscar). */
  readonly navigationDelayMs: number;
  /**
   * No modo sóbrio, liga (`true`) ou desliga (`false`) o spinner entre navegações. No festivo ele aparece sempre.
   */
  readonly soberNavigationLoading: boolean;
  /**
   * Tempo mínimo (desde o início da página) de exibição do loading inicial, só no modo festivo, em toda entrada
   * e reload do site. Não vale em páginas públicas indexáveis, no modo sóbrio nem com movimento reduzido.
   * Em conexão lenta que já passou desse tempo, não acrescenta espera.
   */
  readonly initialMinDisplayMs: number;
  /** Duração do easter egg do loading animado. */
  readonly easterEggDurationMs: number;
  /**
   * Janela para distinguir clique simples de duplo clique na marca do cabeçalho:
   * o clique simples só navega para a home depois dela; o duplo clique cancela a navegação e abre o easter egg.
   */
  readonly brandDoubleClickWindowMs: number;
}

/**
 * Limiares e janelas da resiliência de rede/erros (páginas e banners de status).
 * Todos positivos; `rateLimitMaxCooldownMs` deve ser maior ou igual a `rateLimitDefaultCooldownMs`.
 */
export interface AppResilienceConfig {
  /** Quantidade de respostas 5xx (não 503) na janela que caracteriza erro grave de servidor. */
  readonly fatalServerErrorThreshold: number;
  /** Janela (ms) em que as respostas 5xx são contadas. */
  readonly fatalServerErrorWindowMs: number;
  /** Quantidade de exceções não tratadas na janela que caracteriza erro grave de aplicação. */
  readonly fatalUnhandledErrorThreshold: number;
  /** Janela (ms) em que as exceções não tratadas são contadas. */
  readonly fatalUnhandledErrorWindowMs: number;
  /** Janela anti-loop (ms): no máximo um redirecionamento para `/error` dentro dela. */
  readonly fatalRedirectWindowMs: number;
  /** Falhas de rede consecutivas contra a API (status 0) para exibir o aviso de manutenção. */
  readonly apiUnreachableThreshold: number;
  /** Espera (ms) do aviso de 429 quando a resposta não traz `Retry-After` válido. */
  readonly rateLimitDefaultCooldownMs: number;
  /** Teto (ms) da contagem regressiva do 429, mesmo que o `Retry-After` seja maior. */
  readonly rateLimitMaxCooldownMs: number;
  /** Tempo (ms) em que o aviso "Conexão restaurada" permanece visível. */
  readonly connectionRestoredNoticeMs: number;
}

/**
 * Aquecimento da API (`GET /health` em segundo plano na abertura ou reload do site), para acordar o
 * App Service que dorme por inatividade antes de a pessoa precisar dele (login, sync).
 */
export interface AppApiWarmupConfig {
  /** Liga ou desliga o aquecimento. */
  readonly enabled: boolean;
  /**
   * Tempo (ms) em que a API é considerada acordada depois de um `/health` com 200. Antes disso, aberturas e
   * reloads não chamam de novo. Deve acompanhar o tempo de inatividade do plano (Free/Shared ≈ 20 min).
   */
  readonly intervalMs: number;
}

/** Edições do checklist oferecidas no painel. */
export interface AppChecklistVersionsConfig {
  /** Um cartão por edição, na ordem informada; só Mínima (0), Completa (1) e Simplificada (4), conferido no build. */
  readonly offered: readonly ChecklistVersionType[];
}

/** Opções do Preenchimento Rápido. */
export interface AppQuickFillConfig {
  /** Liga o botão, o atalho `=` e a dica de "usar a mesma resposta nos dois" (padrão `false`). */
  readonly sameAnswerEnabled: boolean;
}

/** Controle de imagens anexadas no editor do formulário de contato (formatos fixos no código). */
export interface AppContactFormImagesConfig {
  /** Permite (`true`, padrão) ou bloqueia (`false`) anexar, colar e arrastar imagens. */
  readonly enabled: boolean;
  /** Quantidade máxima de imagens por mensagem (1 a 3). */
  readonly maxCount: number;
  /** Soma máxima (bytes) das imagens já reduzidas (teto da API: 900.000). */
  readonly maxTotalBytes: number;
  /** Maior lado (px) permitido após redução proporcional no navegador. */
  readonly maxDimensionPx: number;
}

/** Opções do formulário público de contato. */
export interface AppContactFormConfig {
  readonly images: AppContactFormImagesConfig;
}

export interface UiBehaviorConfig {
  readonly loading: AppLoadingBehaviorConfig;
  readonly uiMotion: AppUiMotionConfig;
  readonly workerLoading: AppWorkerLoadingConfig;
  readonly resilience: AppResilienceConfig;
  readonly apiWarmup: AppApiWarmupConfig;
  readonly checklistVersions: AppChecklistVersionsConfig;
  readonly quickFill: AppQuickFillConfig;
  readonly contactForm: AppContactFormConfig;
}

/** Relógio em ms desde o início da página; injetável para testes determinísticos. */
export const APP_CLOCK_NOW = new InjectionToken<() => number>('APP_CLOCK_NOW', {
  providedIn: 'root',
  factory: (): (() => number) => () => performance.now(),
});

/**
 * Configuração de comportamento de UI lida de `ui-behavior.json` (importado no bundle, sem fetch).
 * Entra aqui só comportamento não sensível (tempos, limites); nunca segredos nem URLs.
 * `apiBaseUrl`, `crypto`, `telemetry`, `externalIdentity`, `supportFeedback`, `termsAcceptance`,
 * `authWait` e dados de build continuam em `environments/`.
 * Overrides de CI/CD de `workerLoading` e `apiWarmup` são aplicados por `scripts/ui-behavior-config-updater.js`
 * (o bloco `resilience` não recebe override de build).
 */
export const UI_BEHAVIOR_CONFIG = new InjectionToken<UiBehaviorConfig>('UI_BEHAVIOR_CONFIG', {
  providedIn: 'root',
  // O `$schema` do JSON (só para o editor) fica fora do tipo `UiBehaviorConfig` e é ignorado pelo app.
  factory: (): UiBehaviorConfig => uiBehaviorJson as UiBehaviorConfig,
});
