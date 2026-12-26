import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  ErrorHandler,
  importProvidersFrom,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { MatDialogModule } from '@angular/material/dialog';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import {
  InMemoryScrollingOptions,
  provideRouter,
  TitleStrategy,
  withInMemoryScrolling,
  withNavigationErrorHandler,
} from '@angular/router';
import { provideTranslateLoader, provideTranslateService } from '@ngx-translate/core';
import {
  BROWSER_STORAGE_REPOSITORY_TOKEN,
  BrowserStorageRepository,
  CHECKLIST_CATALOG_ADAPTERS,
  QUESTION_TRANSLATIONS_REPOSITORY_TOKEN,
  SCHEMA_REPOSITORY_TOKEN,
  StaticJsonCatalogAdapter,
  StaticJsonQuestionTranslationsRepository,
  StaticJsonSchemaRepository,
  USER_PREFERENCES_REPOSITORY_TOKEN,
  UserPreferencesRepository,
} from './core/repositories';
import { provideExternalIdentity, withGoogle, withMicrosoft } from './core/external-identity';
import { TOOLTIP_DEFAULT_OPTIONS_PROVIDER } from './core/config/tooltip.config';
import { authInterceptor, resilienceInterceptor } from './core/interceptors';
import { provideStorageAdapters } from './core/storage';
import {
  API_BASE_URL,
  ApiWarmupService,
  AuthService,
  CompositeTranslateLoader,
  handleChunkNavigationError,
  I18nService,
  SeoRouteListener,
  SeoTitleStrategy,
  TelemetryErrorHandler,
  TelemetryService,
  ThemeService,
} from './core/services';
import { environment } from '../environments/environment';
import { routes } from './app.routes';

/**
 * Dispara a restauração da sessão (`POST /auth/refresh`) em segundo plano. Não retorna a promessa, então o
 * bootstrap do Angular não espera pela API; a prontidão é exposta por `AuthService.sessionReady` (PEND-01 / F1).
 */
export function restoreSessionInBackground(): void {
  // `initializeSession` nunca rejeita; o `catch` garante que uma rejeição inesperada não vire unhandled rejection.
  inject(AuthService)
    .initializeSession()
    .catch(() => undefined);
}

/**
 * Inicializa a telemetria sem bloquear o bootstrap: o carregamento do SDK é rede e não pode atrasar o render.
 * Falhas são ignoradas (a telemetria apenas fica desligada).
 */
export function initializeTelemetryInBackground(): void {
  inject(TelemetryService)
    .initialize()
    .catch(() => undefined);
}

/**
 * Acorda a API em segundo plano (`GET /health`) na abertura ou reload do site, sem bloquear o bootstrap.
 * Respeita `apiWarmup` do `ui-behavior.json` (liga/desliga e intervalo entre chamadas com 200).
 */
export function warmUpApiInBackground(): void {
  inject(ApiWarmupService).warmUp();
}

/** Inicia o listener que mantém o SEO do `<head>` (canonical, Open Graph, robots) em sincronia com a rota. */
export function startSeoRouteListener(): void {
  inject(SeoRouteListener);
}

/**
 * Configuração raiz da aplicação: inicializadores (telemetria, tema, idioma e sessão), roteamento, HTTP com `authInterceptor`,
 * armazenamento, identidade externa, ngx-translate e os tokens de repositório e de catálogo.
 */
/** Topo em navegação nova, posição restaurada ao voltar e suporte a âncoras. */
export const ROUTER_SCROLLING_OPTIONS: InMemoryScrollingOptions = {
  scrollPositionRestoration: 'enabled',
  anchorScrolling: 'enabled',
};

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideAppInitializer(initializeTelemetryInBackground),
    provideAppInitializer(() => {
      inject(ThemeService);
      return inject(I18nService).initialize();
    }),
    provideAppInitializer(warmUpApiInBackground),
    provideAppInitializer(restoreSessionInBackground),
    provideAppInitializer(startSeoRouteListener),
    { provide: TitleStrategy, useExisting: SeoTitleStrategy },
    { provide: ErrorHandler, useClass: TelemetryErrorHandler },
    provideRouter(
      routes,
      // Navegação nova abre no topo; voltar e avançar restauram a posição.
      withInMemoryScrolling(ROUTER_SCROLLING_OPTIONS),
      withNavigationErrorHandler(handleChunkNavigationError),
    ),
    provideHttpClient(withInterceptors([resilienceInterceptor, authInterceptor])),
    { provide: API_BASE_URL, useValue: environment.apiBaseUrl },
    provideStorageAdapters(),
    TOOLTIP_DEFAULT_OPTIONS_PROVIDER,
    provideExternalIdentity(withGoogle(), withMicrosoft()),
    importProvidersFrom(MatDialogModule, MatSnackBarModule),
    provideTranslateService({
      fallbackLang: 'en-US',
      langs: ['pt-BR', 'en-US', 'es-ES'],
      loader: provideTranslateLoader(CompositeTranslateLoader),
    }),
    {
      provide: CHECKLIST_CATALOG_ADAPTERS,
      useExisting: StaticJsonCatalogAdapter,
      multi: true,
    },
    {
      provide: SCHEMA_REPOSITORY_TOKEN,
      useClass: StaticJsonSchemaRepository,
    },
    {
      provide: QUESTION_TRANSLATIONS_REPOSITORY_TOKEN,
      useClass: StaticJsonQuestionTranslationsRepository,
    },
    {
      provide: BROWSER_STORAGE_REPOSITORY_TOKEN,
      useClass: BrowserStorageRepository,
    },
    {
      provide: USER_PREFERENCES_REPOSITORY_TOKEN,
      useClass: UserPreferencesRepository,
    },
  ],
};
