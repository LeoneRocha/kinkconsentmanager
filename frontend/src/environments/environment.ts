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

/** Provedores de identidade externa. Requer `enabled: true` (e `clientId` no Google) para exibir o provedor na UI. */
export interface AppExternalIdentityConfig {
  readonly google: {
    readonly enabled: boolean;
    readonly clientId: string;
  };
  readonly microsoft: {
    readonly enabled: boolean;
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
    microsoft: { enabled: false },
  },
};
