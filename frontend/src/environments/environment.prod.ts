import { BUILD_INFO } from './build-info';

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
  siteUrl: 'https://kinkconsentmanager.com',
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
    currentVersion: '1.1.0',
  },
};
