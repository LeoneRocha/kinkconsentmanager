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
};
