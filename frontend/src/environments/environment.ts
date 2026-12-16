import { BUILD_INFO } from './build-info';

export interface AppTelemetryConfig {
  readonly enabled: boolean;
  readonly connectionString: string;
  readonly cloudRole: string;
}

export interface AppWorkerLoadingConfig {
  readonly totalDelayMs: number;
  readonly startDelayMs: number;
  readonly completionDelayMs: number;
  readonly progressTickMs: number;
  readonly virtualProgressCap: number;
}

/** Motion timings for landing (and reusable UI transitions). Override per environment. */
export interface AppUiMotionConfig {
  /** Story carousel dwell time before auto-advance. */
  readonly storyAutoplayIntervalMs: number;
  /** Horizontal slide duration for the story carousel. */
  readonly carouselTransitionMs: number;
  /** Landing section fade-up duration. */
  readonly landingRevealMs: number;
  /** Base stagger between landing reveal items. */
  readonly landingRevealStaggerMs: number;
}

/**
 * Tempos de espera de auth alinhados ao cold start / retry do backend
 * (`ResiliencePolicyConfig.RetryDelayInSeconds` × soma 1..RetryCount ≈ 5×(1+2+3) = 30s).
 */
export interface AppAuthWaitConfig {
  /**
   * Segundos de cooldown na UI após solicitar senha temporária (countdown 30→29→…).
   * Impede reenvio imediato enquanto o despacho de e-mail pode ainda estar em retry.
   */
  readonly passwordRecoveryCooldownSeconds: number;
}

/** Controle global de exigência e versão dos Termos de Uso. */
export interface AppTermsAcceptanceConfig {
  /** Master switch: `false` desativa globalmente a exigência de aceite dos Termos de Uso. */
  readonly enabled: boolean;
  /** Versão vigente enviada ao backend ao registrar o aceite. */
  readonly currentVersion: string;
}

/** Provedores de identidade externa. Requer `enabled: true` (e `clientId` no Google) para exibir o provedor na UI. */
export interface AppExternalIdentityConfig {
  readonly google: {
    readonly enabled: boolean;
    readonly clientId: string;
  };
  readonly microsoft: {
    readonly enabled: boolean;
    /** Vínculo Microsoft via MSAL (popup), usado só no perfil. O login não muda. */
    readonly msal: {
      readonly enabled: boolean;
      readonly clientId: string;
      readonly authority: string;
      /** Página estática que o popup do MSAL usa como redirect (mesma origem). */
      readonly redirectPath: string;
    };
  };
  /** Vínculo de mais de uma forma de login na mesma conta (desligado por padrão). */
  readonly multipleLinks: {
    readonly enabled: boolean;
  };
}

/** Canal de feedback convidado (Tally embeds + gate por senha local). */
export interface AppSupportFeedbackConfig {
  /** Master switch: false esconde footer link e desativa a página. */
  readonly enabled: boolean;
  /**
   * Senha de convite esperada (comparada no cliente).
   * Vazia + enabled=true ⇒ gate nunca libera (fail-closed).
   */
  readonly invitePassword: string;
  /** Formulário A — sugestão de melhoria. */
  readonly suggestion: {
    readonly enabled: boolean;
    /** URL de embed Tally (Standard), ex.: https://tally.so/embed/xxxx?... */
    readonly embedUrl: string;
  };
  /** Formulário B — reporte de erro. */
  readonly bugReport: {
    readonly enabled: boolean;
    readonly embedUrl: string;
  };
}

export interface AppEnvironment {
  readonly production: boolean;
  readonly appName: string;
  readonly supportEmail: string;
  readonly apiBaseUrl: string;
  readonly version: string;
  readonly buildDate: string;
  readonly buildId: string;
  readonly crypto: {
    readonly autogeneredKeyBuildDeploy: boolean;
    readonly encryptionKeyBase64: string;
  };
  readonly telemetry: AppTelemetryConfig;
  readonly workerLoading: AppWorkerLoadingConfig;
  readonly uiMotion: AppUiMotionConfig;
  readonly authWait: AppAuthWaitConfig;
  readonly externalIdentity: AppExternalIdentityConfig;
  readonly supportFeedback: AppSupportFeedbackConfig;
  readonly termsAcceptance: AppTermsAcceptanceConfig;
}

export const environment: AppEnvironment = {
  production: false,
  appName: 'Kink Consent Manager',
  supportEmail: 'support@kinkconsentmanager.com',
  apiBaseUrl: 'https://localhost:64589',
  version: BUILD_INFO.version,
  buildDate: BUILD_INFO.buildDate,
  buildId: BUILD_INFO.buildId,
  crypto: {
    autogeneredKeyBuildDeploy: false,
    encryptionKeyBase64: '',
  },
  telemetry: {
    enabled: false,
    connectionString: '',
    cloudRole: 'kinkconsentmanager-ui',
  },
  workerLoading: {
    totalDelayMs: 3000,
    startDelayMs: 350,
    completionDelayMs: 650,
    progressTickMs: 40,
    virtualProgressCap: 92,
  },
  uiMotion: {
    storyAutoplayIntervalMs: 30_000,
    carouselTransitionMs: 1_400,
    landingRevealMs: 1_000,
    landingRevealStaggerMs: 90,
  },
  authWait: {
    passwordRecoveryCooldownSeconds: 60,
  },
  externalIdentity: {
    google: { enabled: false, clientId: '' },
    microsoft: {
      enabled: true,
      msal: {
        enabled: false,
        clientId: '',
        authority: 'https://login.microsoftonline.com/common',
        redirectPath: '/msal-redirect.html',
      },
    },
    multipleLinks: { enabled: false },
  },
  supportFeedback: {
    enabled: false,
    invitePassword: '',
    // Dev: enabled=true + invitePassword preenchida para testar localmente.
    suggestion: {
      enabled: true,
      embedUrl: '',
    },
    bugReport: {
      enabled: true,
      embedUrl: '',
    },
  },
  termsAcceptance: {
    enabled: true,
    currentVersion: '1.0.0',
  },
};
