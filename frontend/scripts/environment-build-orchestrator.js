// Orquestrador para atualizar metadados de build em arquivos de environment:
// - Calcula versão amigável (X.Y.Z, minor/patch 0..9) + buildDate + buildId em src/environments/build-info.ts
//   a partir de package.json (fonte única) + Build ID da pipeline de CI/CD
// - Gera/atualiza crypto.encryptionKeyBase64 quando autogeneredKeyBuildDeploy === true
// - Configura telemetry.connectionString via variável de ambiente de CI/CD quando definida

const path = require('path');
const { updateVersion } = require('./version-updater');
const { updateCryptoKey } = require('./crypto-key-updater');
const { updateTelemetryConfig } = require('./telemetry-config-updater');
const {
  updateUiBehaviorConfig,
  validateUiBehaviorConfig,
} = require('./ui-behavior-config-updater');
const { updateExternalIdentityConfig } = require('./external-identity-config-updater');
const { updateSupportFeedbackConfig } = require('./support-feedback-config-updater');
const { updateApiBaseUrlConfig } = require('./api-base-url-config-updater');
const { updateSiteUrlConfig } = require('./site-url-config-updater');
const { updateBootLoaderMode } = require('./boot-loader-mode-updater');
const { generateSeoFiles } = require('./seo-files-generator');

let env = null;
for (const arg of process.argv) {
  if (arg.startsWith('--env=')) {
    env = arg.split('=')[1].toLowerCase();
    break;
  }
  if (arg.startsWith('--') && arg.length > 2) {
    const possibleEnv = arg.slice(2).toLowerCase();
    if (['prod', 'production', 'staging', 'qa', 'dev', 'test'].includes(possibleEnv)) {
      env = possibleEnv === 'production' ? 'prod' : possibleEnv;
      break;
    }
  }
}

const envFile = env ? `environment.${env}.ts` : 'environment.ts';
const envPath = path.resolve(__dirname, `../src/environments/${envFile}`);

// Passo 1: atualizar versão dinâmica amigável e data de build
updateVersion(envPath, envFile);

// Passo 2: atualizar/gerar chave de criptografia se habilitado
updateCryptoKey(envPath, envFile);

// Passo 3: injetar Application Insights Connection String se configurada no ambiente de CI/CD
updateTelemetryConfig(envPath, envFile);

// Passo 4: ajustar delays do loading de workers (WORKER_LOADING_*) e o aquecimento da API
// (KCM_API_WARMUP_ENABLED / KCM_API_WARMUP_INTERVAL_MS) em core/config/ui-behavior.json.
// O `worker-loading-config-updater.js` continua disponível para o environment, mas não é chamado
// porque `workerLoading` não existe mais nos arquivos de environment.
updateUiBehaviorConfig();
// Recusa o build se `checklistVersions.offered` trouxer uma edição que o painel não oferece.
validateUiBehaviorConfig();

// Passo 5: injetar o Client ID OAuth do Google (KCM_GOOGLE_CLIENT_ID); vazio mantém o provedor oculto
updateExternalIdentityConfig(envPath, envFile);

// Passo 6: injetar supportFeedback (enabled, senha de convite, embeds Tally)
updateSupportFeedbackConfig(envPath, envFile);

// Passo 7: injetar apiBaseUrl (KCM_API_BASE_URL); vazio mantém o valor do arquivo
updateApiBaseUrlConfig(envPath, envFile);

// Passo 8: injetar siteUrl (KCM_SITE_URL); vazio mantém o valor do arquivo
updateSiteUrlConfig(envPath, envFile);

// Passo 9: gerar public/sitemap.xml e public/robots.txt a partir de public-seo-routes.json
generateSeoFiles();

// Passo 10: gravar data-kcm-loader ("sober" ou "festive") no <html> do index.html conforme loading.mode
// (ou KCM_LOADING_MODE); o splash não usa JS, então o modo vem só do build
updateBootLoaderMode();
