import { BUILD_INFO } from './build-info';

export interface AppWorkerLoadingConfig {
  readonly totalDelayMs: number;
  readonly startDelayMs: number;
  readonly completionDelayMs: number;
  readonly progressTickMs: number;
  readonly virtualProgressCap: number;
}

export interface AppUiMotionConfig {
  readonly storyAutoplayIntervalMs: number;
  readonly carouselTransitionMs: number;
  readonly landingRevealMs: number;
  readonly landingRevealStaggerMs: number;
}

export interface AppAuthWaitConfig {
  readonly passwordRecoveryCooldownSeconds: number;
}

export interface AppTermsAcceptanceConfig {
  readonly enabled: boolean;
  readonly currentVersion: string;
}

export interface AppSupportFeedbackConfig {
  readonly enabled: boolean;
  readonly invitePassword: string;
  readonly suggestion: {
    readonly enabled: boolean;
    readonly embedUrl: string;
  };
  readonly bugReport: {
    readonly enabled: boolean;
    readonly embedUrl: string;
  };
}

export const environment = {
  production: true,
  appName: 'Kink Consent Manager',
  supportEmail: 'support@kinkconsentmanager.com',
  apiBaseUrl: 'https://kinkconsentmanagerappapi-b7eaezc7cbhxftfb.westus2-01.azurewebsites.net',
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
    passwordRecoveryCooldownSeconds: 30,
  },
  externalIdentity: {
    google: { enabled: false, clientId: '' },
    microsoft: {
      enabled: false,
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
    suggestion: { enabled: true, embedUrl: '' },
    bugReport: { enabled: true, embedUrl: '' },
  },
  termsAcceptance: {
    enabled: true,
    currentVersion: '1.0.0',
  },
};
