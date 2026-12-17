import { InjectionToken } from '@angular/core';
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
}

/**
 * Modo do loading: `sober` (spinner neutro, sem tempo mínimo), `festive` (diabinho, frase e tempo mínimo)
 * ou `auto` (festivo só dentro de uma temporada de `loading-seasons.json`; sóbrio no resto do ano).
 */
export type LoadingMode = 'sober' | 'festive' | 'auto';

/** Modo já resolvido (sem `auto`), usado para decidir o que renderizar. */
export type EffectiveLoadingMode = 'sober' | 'festive';

/** Valores aceitos em `loading.mode`. */
export const LOADING_MODES: readonly LoadingMode[] = ['sober', 'festive', 'auto'];

export interface AppLoadingBehaviorConfig {
  /** Modo do loading (padrão `sober`). O splash do `index.html` segue o mesmo modo, resolvido no build. */
  readonly mode: LoadingMode;
  /** Atraso antes de exibir o loading global de navegação (evita piscar). */
  readonly navigationDelayMs: number;
  /**
   * Tempo mínimo (desde o início da página) de exibição do loading na entrada e no reload do site,
   * equivalente a um ciclo do chicote. Em conexão lenta que já passou desse tempo, não acrescenta espera.
   * Ignorado com movimento reduzido.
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

export interface UiBehaviorConfig {
  readonly loading: AppLoadingBehaviorConfig;
  readonly uiMotion: AppUiMotionConfig;
  readonly workerLoading: AppWorkerLoadingConfig;
  readonly resilience: AppResilienceConfig;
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
 * Overrides de CI/CD de `workerLoading` são aplicados por `scripts/ui-behavior-config-updater.js`
 * (o bloco `resilience` não recebe override de build).
 */
export const UI_BEHAVIOR_CONFIG = new InjectionToken<UiBehaviorConfig>('UI_BEHAVIOR_CONFIG', {
  providedIn: 'root',
  // O `$schema` do JSON (só para o editor) fica fora do tipo `UiBehaviorConfig` e é ignorado pelo app.
  factory: (): UiBehaviorConfig => uiBehaviorJson as UiBehaviorConfig,
});
