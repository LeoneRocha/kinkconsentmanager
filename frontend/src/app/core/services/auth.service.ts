import { HttpBackend, HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  catchError,
  defer,
  filter,
  finalize,
  firstValueFrom,
  map,
  mergeMap,
  Observable,
  of,
  shareReplay,
  tap,
  throwError,
  timeout,
} from 'rxjs';
import { isAuthRequiredUrl } from '../guards/auth-required-routes';
import {
  ActivateAccountRequest,
  AppRole,
  ApiServiceResponse,
  AUTH_MESSAGE_KEYS,
  AuthApiError,
  AuthSessionState,
  AuthUser,
  EXTERNAL_PROVIDER_ROUTE,
  ExternalIdentityProvider,
  ExternalLoginResponse,
  ForgotPasswordRequest,
  LoginRequest,
  LoginResponse,
  RegisterOutcome,
  RegisterRequest,
  ResendActivationRequest,
  ResetPasswordWithTemporaryRequest,
} from '../models';
import { APP_ROUTE_COMMANDS } from '../routes';
import { ScopedStorageMaintenanceService } from '../storage/scoped-storage-maintenance.service';
import { SESSION_HINT_STORAGE_KEY } from '../storage/storage-keys.constants';
import { StorageScopeService } from '../storage/storage-scope.service';
import { sanitizeReturnUrl } from '../utils/return-url.helper';
import { trimTrailingSlashes } from '../utils/url-path.helpers';
import { API_BASE_URL } from './base-data.service';
import { BaseStateService } from './base-state.service';
import { I18nService } from './i18n.service';
import { NetworkStatusService } from './network-status.service';
import { StorageService } from './storage.service';
import { TERMS_ACCEPTANCE_CONFIG } from './terms-acceptance.config';

export const AUTH_SESSION_STORAGE_KEY = 'kcm_auth_session_v1';

/**
 * Tempo máximo (ms) que a restauração silenciosa da sessão (`POST /auth/refresh`) pode levar antes
 * de ser considerada concluída sem sessão. Também limita a espera dos guards por `sessionReady`.
 */
export const SESSION_RESTORE_TIMEOUT_MS = 8000;
/** Parte do prazo que se espera pela vez entre abas; o restante fica para a requisição de refresh. */
export const SESSION_LOCK_WAIT_MS = 5000;

/** Nome da trava que serializa o refresh entre as abas do mesmo navegador. */
export const SESSION_REFRESH_LOCK_NAME = 'kcm_session_refresh';

const STALE_REFRESH_MESSAGE = 'Session refresh result discarded: session changed during refresh.';

/** Status HTTP em que o servidor rejeita o refresh e a dica de sessão deve ser apagada. */
const SESSION_REJECTED_STATUSES: ReadonlySet<number> = new Set([400, 401, 403]);

export { SESSION_HINT_STORAGE_KEY };

type AuthErrorFallbackKey =
  | 'authErrorLoginFailed'
  | 'authErrorRegisterFailed'
  | 'authErrorForgotFailed'
  | 'authErrorResetFailed'
  | 'authErrorActivateFailed'
  | 'authErrorResendFailed'
  | 'authExternalError';

const INITIAL_AUTH_STATE: AuthSessionState = {
  user: null,
  accessToken: null,
  refreshToken: null,
  expiresAtUtc: null,
  isLoading: false,
  errorMessage: null,
};

/**
 * Serviço de estado e integração HTTP para autenticação de usuários (`login`, `register` e `logout`).
 */
@Injectable({ providedIn: 'root' })
export class AuthService extends BaseStateService<AuthSessionState> {
  private readonly http = new HttpClient(inject(HttpBackend));
  private readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly storage = inject(StorageService);
  private readonly storageScope = inject(StorageScopeService);
  private readonly scopedStorage = inject(ScopedStorageMaintenanceService);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly networkStatus = inject(NetworkStatusService);
  private readonly termsConfig = inject(TERMS_ACCEPTANCE_CONFIG);

  readonly user = this.select('user');
  readonly accessToken = this.select('accessToken');
  readonly isLoading = this.select('isLoading');
  private readonly sessionReadySignal = signal(false);
  /** `true` quando a restauração inicial da sessão terminou (sucesso, falha ou timeout). */
  readonly sessionReady = this.sessionReadySignal.asReadonly();
  readonly errorMessage = this.select('errorMessage');
  readonly termsAcceptanceEnabled = this.termsConfig.enabled;
  readonly isAuthenticated = computed(
    () => this.stateSignal().user !== null && this.stateSignal().accessToken !== null,
  );
  readonly hasAcceptedTerms = computed(
    () => this.stateSignal().user?.hasAcceptedCurrentTerms === true,
  );
  /** Papéis da conta autenticada (`[]` quando ausentes). */
  readonly roles = computed<readonly AppRole[]>(() => this.stateSignal().user?.roles ?? []);
  readonly needsTermsAcceptance = computed(
    () => this.termsConfig.enabled && this.isAuthenticated() && !this.hasAcceptedTerms(),
  );

  /** Identifica a sessão atual: quem faz trabalho assíncrono compara o valor antes de aplicar o resultado. */
  get sessionVersion(): number {
    return this.sessionEpoch;
  }

  /**
   * Avisa de forma síncrona qual conta vai assumir a sessão, antes de o novo usuário ficar visível ao app; se já há
   * sessão, avisa na hora. Serve para descartar dados de outra conta antes de qualquer tela ou envio.
   */
  onSessionUser(listener: (userId: number) => void): void {
    this.sessionUserListeners.push(listener);
    const user = this.stateSignal().user;
    if (user) {
      listener(user.id);
    }
  }

  /**
   * Avisa quando o cookie de refresh autentica um app que estava como visitante, o que pode acontecer depois de a tela
   * já ter aberto. Login e login externo não passam por aqui: quem os faz sincroniza por conta própria.
   */
  onSessionRestored(listener: () => void): void {
    this.sessionRestoredListeners.push(listener);
  }

  /**
   * Avisa quando a resposta de uma saída chega depois de outra conta já ter entrado: a sessão atual não é tocada, e
   * quem escuta apaga do navegador só os dados da conta que saiu.
   */
  onSupersededLogout(listener: (userId: number) => void): void {
    this.supersededLogoutListeners.push(listener);
  }

  /** `true` quando a conta possui ao menos um dos papéis informados. */
  hasAnyRole(...roles: readonly AppRole[]): boolean {
    const current = this.roles();
    return roles.some((role) => current.includes(role));
  }

  private refreshInFlight$: Observable<string> | null = null;
  /** Época da sessão: muda em login, login externo, logout e limpeza da sessão, para invalidar trabalho em andamento. */
  private sessionEpoch = 0;
  private initSessionPromise: Promise<void> | null = null;
  /** Quantos logins (senha ou provedor externo) já foram aceitos nesta execução. */
  private loginCount = 0;
  private readonly supersededLogoutListeners: ((userId: number) => void)[] = [];
  private readonly sessionUserListeners: ((userId: number) => void)[] = [];
  private readonly sessionRestoredListeners: (() => void)[] = [];

  constructor() {
    super(INITIAL_AUTH_STATE);
    this.purgeLegacyPersistedSession();
  }

  /**
   * Restaura silenciosamente a sessão autenticada utilizando o cookie `HttpOnly` de refresh token
   * (`POST /api/v1/auth/refresh` com `withCredentials: true`). Nunca rejeita: a espera é limitada por
   * `SESSION_RESTORE_TIMEOUT_MS` e, ao terminar (sucesso, falha ou timeout), marca `sessionReady`.
   */
  initializeSession(timeoutMs: number = SESSION_RESTORE_TIMEOUT_MS): Promise<void> {
    if (this.isAuthenticated() || !this.hasSessionHint()) {
      this.sessionReadySignal.set(true);
      return Promise.resolve();
    }

    this.initSessionPromise ??= firstValueFrom(
      this.refreshAccessToken().pipe(timeout({ first: timeoutMs })),
    )
      .then(() => undefined)
      .catch(() => undefined)
      .finally(() => {
        this.initSessionPromise = null;
        this.sessionReadySignal.set(true);
      });

    return this.initSessionPromise;
  }

  /**
   * Aguarda `sessionReady` por no máximo `timeoutMs`. Resolve `true` se a sessão ficou pronta e
   * `false` se o tempo esgotou (o chamador deve seguir o fluxo de não autenticado).
   */
  waitForSessionReady(timeoutMs: number = SESSION_RESTORE_TIMEOUT_MS): Promise<boolean> {
    if (this.sessionReadySignal()) {
      return Promise.resolve(true);
    }

    return new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => resolve(false), timeoutMs);
      const pending = this.initSessionPromise ?? this.initializeSession(timeoutMs);
      pending
        .catch(() => undefined)
        .then(() => {
          clearTimeout(timer);
          resolve(true);
        })
        .catch(() => undefined);
    });
  }

  /**
   * Autentica o usuário via login ou e-mail mantendo o `accessToken` apenas em memória
   * (o `refreshToken` é mantido pelo servidor em cookie `HttpOnly`).
   */
  login(payload: LoginRequest): Observable<AuthUser> {
    this.setState({ isLoading: true, errorMessage: null });

    return this.http
      .post<ApiServiceResponse<LoginResponse>>(this.buildAuthUrl('login'), payload, {
        headers: this.buildLocaleHeaders(),
        withCredentials: true,
      })
      .pipe(
        map((response) => this.unwrapLoginResponse(response)),
        tap((loginData) => this.startSignedInSession(loginData)),
        map((loginData) => loginData.user),
        catchError((error: unknown) => {
          const authError = this.buildAuthError(error, 'authErrorLoginFailed');
          this.setState({ errorMessage: authError.message });
          return throwError(() => authError);
        }),
        finalize(() => {
          this.setState({ isLoading: false });
        }),
      );
  }

  /**
   * Autentica via provedor externo repassando o `id_token` (não decodificado nem persistido) ao backend.
   * Identidade nova cria conta sem e-mail/senha (`isNewAccount`); a sessão é persistida como no login por senha.
   */
  loginWithExternalProvider(
    provider: ExternalIdentityProvider,
    idToken: string,
  ): Observable<ExternalLoginResponse> {
    return this.postExternalSignIn(
      this.buildAuthUrl('external', EXTERNAL_PROVIDER_ROUTE[provider]),
      {
        idToken,
      },
    );
  }

  /**
   * Troca um código opaco de uso único (recebido no retorno do modo redirect) pela sessão completa.
   */
  exchangeExternalRedirectCode(code: string): Observable<ExternalLoginResponse> {
    return this.postExternalSignIn(this.buildAuthUrl('external', 'exchange'), { code });
  }

  private postExternalSignIn(url: string, body: object): Observable<ExternalLoginResponse> {
    this.setState({ isLoading: true, errorMessage: null });

    return this.http
      .post<ApiServiceResponse<ExternalLoginResponse>>(url, body, {
        headers: this.buildLocaleHeaders(),
        withCredentials: true,
      })
      .pipe(
        map((response) => {
          const loginData = this.unwrapLoginResponse(
            response,
            'authExternalError',
          ) as ExternalLoginResponse;
          return { ...loginData, isNewAccount: loginData.isNewAccount === true };
        }),
        tap((loginData) => this.startSignedInSession(loginData)),
        catchError((error: unknown) => {
          const authError = this.buildExternalAuthError(error);
          this.setState({ errorMessage: authError.message });
          return throwError(() => authError);
        }),
        finalize(() => {
          this.setState({ isLoading: false });
        }),
      );
  }

  /**
   * Atualiza o usuário da sessão atual em memória (ex.: após vincular provedor ou alterar login).
   */
  updateCurrentUser(user: AuthUser): void {
    const { accessToken, expiresAtUtc } = this.stateSignal();
    if (!accessToken || !expiresAtUtc) {
      return;
    }

    this.setState({ user });
  }

  /**
   * Cadastra um novo usuário na API. O resultado discrimina conta criada (legado) de conta pendente
   * de ativação por e-mail (`201` ou `409` com `Auth.AccountPendingActivation`); nunca persiste sessão.
   */
  register(payload: RegisterRequest): Observable<RegisterOutcome> {
    this.setState({ isLoading: true, errorMessage: null });

    return this.http
      .post<ApiServiceResponse<AuthUser | null>>(this.buildAuthUrl('register'), payload, {
        headers: this.buildLocaleHeaders(),
      })
      .pipe(
        map((response) => this.mapRegisterResponse(response, payload.email)),
        catchError((error: unknown) => {
          if (
            error instanceof HttpErrorResponse &&
            error.status === 409 &&
            this.extractMessageKey(error.error) === AUTH_MESSAGE_KEYS.accountPendingActivation
          ) {
            const outcome: RegisterOutcome = {
              kind: 'pendingActivation',
              email: payload.email,
              messageKey: AUTH_MESSAGE_KEYS.accountPendingActivation,
            };
            return of(outcome);
          }

          const authError = this.buildAuthError(error, 'authErrorRegisterFailed');
          this.setState({ errorMessage: authError.message });
          return throwError(() => authError);
        }),
        finalize(() => {
          this.setState({ isLoading: false });
        }),
      );
  }

  /**
   * Solicita o envio de senha temporária por e-mail (resposta pública sempre genérica).
   */
  forgotPassword(payload: ForgotPasswordRequest): Observable<void> {
    return this.postPublicAction('password/forgot', payload, 'authErrorForgotFailed');
  }

  /**
   * Redefine a senha utilizando a senha temporária recebida por e-mail.
   */
  resetPasswordWithTemporary(payload: ResetPasswordWithTemporaryRequest): Observable<void> {
    return this.postPublicAction('password/reset', payload, 'authErrorResetFailed');
  }

  /**
   * Ativa a conta consumindo o token recebido por e-mail.
   */
  activateAccount(payload: ActivateAccountRequest): Observable<void> {
    return this.postPublicAction('activate', payload, 'authErrorActivateFailed');
  }

  /**
   * Reenvia o link de ativação para o e-mail informado (resposta pública sempre genérica).
   */
  resendActivation(payload: ResendActivationRequest): Observable<void> {
    return this.postPublicAction('activate/resend', payload, 'authErrorResendFailed');
  }

  /**
   * Encerra a sessão ativa no servidor (revogando o cookie `HttpOnly` quando autenticado)
   * e limpa o estado em memória. Se outra sessão começar antes da resposta, ela não é tocada e nada é emitido (o
   * observable só completa): quem chamou não deve limpar a tela.
   */
  logout(): Observable<void> {
    const { accessToken, user } = this.stateSignal();
    const startedLoginCount = this.loginCount;
    // Outro login, mesmo já encerrado, ou outra conta ativa; época mudada sem isso (refresh recusado) não conta.
    const isSuperseded = (): boolean => {
      const current = this.stateSignal().user;
      return this.loginCount !== startedLoginCount || (current !== null && current.id !== user?.id);
    };
    this.sessionEpoch++;
    this.setState({ isLoading: true, errorMessage: null });

    if (!accessToken) {
      this.clearLocalSession();
      this.setState({ isLoading: false });
      return of(undefined);
    }

    const headers = this.buildLocaleHeaders().set('Authorization', `Bearer ${accessToken}`);
    return this.http
      .post<ApiServiceResponse<boolean>>(
        this.buildAuthUrl('logout'),
        {},
        { headers, withCredentials: true },
      )
      .pipe(
        map(() => undefined),
        catchError(() => of(undefined)),
        filter(() => !isSuperseded()),
        finalize(() => {
          if (!isSuperseded()) {
            this.clearLocalSession();
          } else if (user && user.id !== this.storageScope.lastUserId) {
            for (const listener of this.supersededLogoutListeners) {
              listener(user.id);
            }
          }
        }),
      );
  }

  /**
   * Retorna `null` (na Onda 8 o refresh token reside exclusivamente em cookie `HttpOnly`).
   */
  getRefreshToken(): string | null {
    return this.stateSignal().refreshToken;
  }

  /**
   * Renova o access token utilizando o cookie `HttpOnly` de refresh token de forma deduplicada
   * entre requisições concorrentes.
   */
  refreshAccessToken(): Observable<string> {
    if (this.refreshInFlight$) {
      return this.refreshInFlight$;
    }

    const startedEpoch = this.sessionEpoch;
    // Um prazo só para a espera da vez e a requisição: depois dele, quem esperava já seguiu como visitante.
    const deadline = Date.now() + SESSION_RESTORE_TIMEOUT_MS;
    let jumpedQueue = false;
    const request$ = defer(() =>
      // Login/logout enquanto esperava a vez: não troca o cookie à toa.
      startedEpoch === this.sessionEpoch
        ? this.http
            .post<ApiServiceResponse<LoginResponse>>(
              this.buildAuthUrl('refresh'),
              {},
              { headers: this.buildLocaleHeaders(), withCredentials: true },
            )
            // Cancela o HTTP e libera a trava.
            .pipe(timeout({ first: Math.max(0, deadline - Date.now()) }))
        : throwError(() => new Error(STALE_REFRESH_MESSAGE)),
    );
    this.refreshInFlight$ = this.withCrossTabLock(request$, () => (jumpedQueue = true)).pipe(
      map((response) => this.unwrapLoginResponse(response)),
      mergeMap((loginData) => {
        if (startedEpoch !== this.sessionEpoch) {
          // Login/logout ocorreu durante o refresh: o resultado atrasado não pode autenticar.
          return throwError(() => new Error(STALE_REFRESH_MESSAGE));
        }
        const currentUser = this.stateSignal().user;
        if (currentUser !== null && currentUser.id !== loginData.user.id) {
          // Outra aba entrou com outra conta: a requisição pendente desta não pode ser repetida com o token dela.
          this.clearLocalSession(false, true);
          return throwError(() => new Error(STALE_REFRESH_MESSAGE));
        }
        this.persistSessionState(loginData);
        if (currentUser === null) {
          for (const listener of this.sessionRestoredListeners) {
            listener();
          }
        }
        return of(loginData.accessToken);
      }),
      catchError((error: unknown) => {
        if (startedEpoch !== this.sessionEpoch) {
          // Erro atrasado de uma época antiga não pode apagar a sessão nova.
          return throwError(() => error);
        }
        // Só 400/401/403 invalidam a dica; timeout, rede, 408, 429 e 5xx a preservam.
        // Sem a vez, a recusa pode ser só o cookie já trocado por outra aba: a dica fica para a próxima carga.
        const rejected =
          !jumpedQueue &&
          error instanceof HttpErrorResponse &&
          SESSION_REJECTED_STATUSES.has(error.status);
        const accountId = this.storageScope.preferenceUserId();
        // Já no boot não há perfil carregado cuja saída apague o cache.
        if (rejected && accountId !== null) {
          this.scopedStorage.removeProfileCache(accountId);
        }
        this.clearLocalSession(rejected, rejected);
        return throwError(() => error);
      }),
      finalize(() => {
        this.refreshInFlight$ = null;
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );

    return this.refreshInFlight$;
  }

  /**
   * Limpa imediatamente a sessão autenticada local sem chamar o servidor.
   */
  clearSession(): void {
    this.clearLocalSession();
  }

  /**
   * Limpa a mensagem de erro atual antes de trocar de formulário ou tentar novamente.
   */
  clearError(): void {
    this.setState({ errorMessage: null });
  }

  /**
   * Executa `request$` com exclusividade entre as abas (`navigator.locks`), para o cookie rotativo não ser usado por
   * duas ao mesmo tempo. Sem suporte, ou se a vez não chegar em `SESSION_LOCK_WAIT_MS` (aba congelada ou fila longa),
   * segue sem a trava; `onJumpedQueue` avisa o segundo caso.
   */
  private withCrossTabLock<T>(request$: Observable<T>, onJumpedQueue: () => void): Observable<T> {
    const locks = globalThis.navigator?.locks;
    if (!locks) {
      return request$;
    }

    return new Observable<T>((subscriber) => {
      const waiting = new AbortController();
      const limit = setTimeout(() => waiting.abort(), SESSION_LOCK_WAIT_MS);
      let isRunning = false;
      const run = (): Promise<void> =>
        new Promise<void>((release) => {
          isRunning = true;
          clearTimeout(limit);
          subscriber.add(release);
          subscriber.add(request$.subscribe(subscriber));
        });

      locks.request(SESSION_REFRESH_LOCK_NAME, { signal: waiting.signal }, run).catch(() => {
        if (!isRunning && !subscriber.closed) {
          if (waiting.signal.aborted) {
            onJumpedQueue();
          }
          void run();
        }
      });

      return () => clearTimeout(limit);
    });
  }

  private hasSessionHint(): boolean {
    return this.storage.convenience.local.getBoolean(SESSION_HINT_STORAGE_KEY) === true;
  }

  private startSignedInSession(loginData: LoginResponse): void {
    this.sessionEpoch++;
    this.loginCount++;
    this.persistSessionState(loginData);
  }

  private persistSessionState(loginData: LoginResponse): void {
    for (const listener of this.sessionUserListeners) {
      listener(loginData.user.id);
    }
    // Semeia antes de `activate`, para quem escuta a troca de escopo já encontrar as preferências da conta.
    this.scopedStorage.seedUserScope(loginData.user.id);
    this.storageScope.activate(loginData.user.id);
    this.purgeLegacyPersistedSession();
    this.storage.convenience.local.setBoolean(SESSION_HINT_STORAGE_KEY, true);
    this.sessionReadySignal.set(true);
    this.networkStatus.clearSessionExpired();
    this.setState({
      user: loginData.user,
      accessToken: loginData.accessToken,
      refreshToken: null,
      expiresAtUtc: loginData.expiresAtUtc,
      errorMessage: null,
    });
  }

  private purgeLegacyPersistedSession(): void {
    this.storage.removeLocal(AUTH_SESSION_STORAGE_KEY);
    this.storage.removeSession(AUTH_SESSION_STORAGE_KEY);
  }

  /**
   * Limpa a sessão local. `expired` indica que o servidor rejeitou a sessão (e não um logout voluntário):
   * em rota que exige login leva a `/signin?returnUrl=...&reason=expired`; em rota pública apenas sinaliza
   * o aviso de sessão expirada. Logout voluntário continua indo à landing.
   */
  private clearLocalSession(clearHint = true, expired = false): void {
    const wasAuthenticated = this.isAuthenticated();
    const hadUser = this.stateSignal().user !== null;
    this.sessionEpoch++;
    this.purgeLegacyPersistedSession();
    if (clearHint) {
      this.storage.removeLocal(SESSION_HINT_STORAGE_KEY);
    }
    // Sem conta confirmada e sem rejeição (rede, timeout, 5xx no boot), as preferências do id persistido ficam.
    this.storageScope.deactivate({
      forgetHint: clearHint,
      keepPreferenceScope: !hadUser && !clearHint,
    });
    this.resetState(INITIAL_AUTH_STATE);
    if (expired) {
      this.handleSessionExpired(wasAuthenticated);
    } else {
      this.redirectAwayFromAuthRequiredRoutes();
    }
  }

  /**
   * `wasAuthenticated` indica que o app já estava autenticado nesta execução: só então o banner de
   * sessão expirada é exibido. No bootstrap (hint rejeitado) a dica é limpa em silêncio.
   */
  private handleSessionExpired(wasAuthenticated: boolean): void {
    const currentUrl = this.router.url;
    if (!isAuthRequiredUrl(currentUrl)) {
      if (wasAuthenticated) {
        this.networkStatus.markSessionExpired();
      }
      return;
    }

    const returnUrl = sanitizeReturnUrl(currentUrl);
    void this.router.navigate([...APP_ROUTE_COMMANDS.signin], {
      queryParams: { ...(returnUrl ? { returnUrl } : {}), reason: 'expired' },
      replaceUrl: true,
    });
  }

  /**
   * Após logout voluntário, envia o usuário à home raiz quando estiver em rota autenticada
   * (ex.: `/profile`), evitando permanecer em tela que exige login.
   */
  private redirectAwayFromAuthRequiredRoutes(): void {
    if (!isAuthRequiredUrl(this.router.url)) {
      return;
    }

    void this.router.navigate([...APP_ROUTE_COMMANDS.landing], { replaceUrl: true });
  }

  private postPublicAction(
    action: 'password/forgot' | 'password/reset' | 'activate' | 'activate/resend',
    payload: object,
    fallbackKey: AuthErrorFallbackKey,
  ): Observable<void> {
    this.setState({ isLoading: true, errorMessage: null });

    return this.http
      .post<ApiServiceResponse<unknown>>(this.buildAuthUrl(action), payload, {
        headers: this.buildLocaleHeaders(),
      })
      .pipe(
        map((response) => {
          if (response?.isSuccess === false || response?.success === false) {
            throw new AuthApiError(
              this.i18n.translateUi(fallbackKey),
              response.messageKey ?? null,
              response.statusCode ?? null,
            );
          }
          return undefined;
        }),
        catchError((error: unknown) => {
          const authError = this.buildAuthError(error, fallbackKey);
          this.setState({ errorMessage: authError.message });
          return throwError(() => authError);
        }),
        finalize(() => {
          this.setState({ isLoading: false });
        }),
      );
  }

  private mapRegisterResponse(
    response: ApiServiceResponse<AuthUser | null>,
    email: string,
  ): RegisterOutcome {
    const isPending =
      response?.messageKey === AUTH_MESSAGE_KEYS.userRegisteredPendingActivation ||
      response?.messageKey === AUTH_MESSAGE_KEYS.accountPendingActivation ||
      response?.data?.isActive === false;

    if (isPending) {
      return {
        kind: 'pendingActivation',
        email,
        messageKey:
          response?.messageKey === AUTH_MESSAGE_KEYS.accountPendingActivation
            ? AUTH_MESSAGE_KEYS.accountPendingActivation
            : AUTH_MESSAGE_KEYS.userRegisteredPendingActivation,
      };
    }

    return { kind: 'created', user: this.unwrapUserResponse(response) };
  }

  private buildAuthUrl(
    action:
      | 'login'
      | 'register'
      | 'logout'
      | 'refresh'
      | 'password/forgot'
      | 'password/reset'
      | 'activate'
      | 'activate/resend'
      | 'external',
    segment?: string,
  ): string {
    const base = trimTrailingSlashes(this.apiBaseUrl.trim());
    const path = segment ? `api/v1/auth/${action}/${segment}` : `api/v1/auth/${action}`;
    return base ? `${base}/${path}` : `/${path}`;
  }

  private buildLocaleHeaders(): HttpHeaders {
    return new HttpHeaders({
      'Accept-Language': this.i18n.currentLang(),
    });
  }

  private unwrapLoginResponse(
    response: ApiServiceResponse<LoginResponse>,
    fallbackKey: 'authErrorLoginFailed' | 'authExternalError' = 'authErrorLoginFailed',
  ): LoginResponse {
    if (response?.data && typeof response.data.accessToken === 'string' && response.data.user) {
      return response.data;
    }
    throw new Error(this.i18n.translateUi(fallbackKey));
  }

  private unwrapUserResponse(response: ApiServiceResponse<AuthUser | null>): AuthUser {
    if (response?.data && typeof response.data.login === 'string') {
      return response.data;
    }
    throw new Error(this.i18n.translateUi('authErrorRegisterFailed'));
  }

  private buildAuthError(error: unknown, fallbackKey: AuthErrorFallbackKey): AuthApiError {
    if (error instanceof AuthApiError) {
      return error;
    }

    const message = this.extractErrorMessage(error, fallbackKey);
    if (error instanceof HttpErrorResponse) {
      return new AuthApiError(message, this.extractMessageKey(error.error), error.status);
    }
    return new AuthApiError(message);
  }

  private buildExternalAuthError(error: unknown): AuthApiError {
    if (!(error instanceof HttpErrorResponse)) {
      return this.buildAuthError(error, 'authExternalError');
    }

    const messageKey = this.extractMessageKey(error.error);
    return new AuthApiError(
      this.resolveExternalErrorMessage(error.status, messageKey),
      messageKey,
      error.status,
    );
  }

  private resolveExternalErrorMessage(status: number, messageKey: string | null): string {
    switch (status) {
      case 400:
      case 401:
        return this.i18n.translateUi('authExternalError');
      case 403:
        return this.i18n.translateUi('authExternalAccountInactive');
      case 404:
        return this.i18n.translateUi('authExternalNotSupported');
      case 429:
        return this.i18n.translateUi('authExternalTooManyAttempts');
      case 503:
        return this.i18n.translateUi('authExternalUnavailable');
      default:
        if (messageKey === AUTH_MESSAGE_KEYS.externalProviderUnavailable) {
          return this.i18n.translateUi('authExternalUnavailable');
        }
        return this.i18n.translateUi('authErrorUnexpected');
    }
  }

  private extractMessageKey(body: unknown): string | null {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return null;
    }

    const record = body as Record<string, unknown>;
    const direct = record['messageKey'];
    if (typeof direct === 'string' && direct.trim().length > 0) {
      return direct.trim();
    }

    const errors = record['errors'];
    if (Array.isArray(errors) && errors.length > 0) {
      const first = errors[0] as Record<string, unknown> | null;
      const code = first && typeof first === 'object' ? first['code'] : null;
      if (typeof code === 'string' && code.trim().length > 0) {
        return code.trim();
      }
    }

    return null;
  }

  private translateMessageKey(messageKey: string | null): string | null {
    switch (messageKey) {
      case AUTH_MESSAGE_KEYS.accountPendingActivation:
        return this.i18n.translateUi('authAccountPendingActivation');
      case AUTH_MESSAGE_KEYS.activationTokenExpired:
        return this.i18n.translateUi('authActivateExpired');
      case AUTH_MESSAGE_KEYS.activationTokenInvalid:
        return this.i18n.translateUi('authActivateInvalid');
      case AUTH_MESSAGE_KEYS.temporaryPasswordExpired:
        return this.i18n.translateUi('authErrorTemporaryPasswordExpired');
      case AUTH_MESSAGE_KEYS.temporaryPasswordInvalid:
        return this.i18n.translateUi('authErrorTemporaryPasswordInvalid');
      default:
        return null;
    }
  }

  private extractErrorMessage(error: unknown, fallbackKey: AuthErrorFallbackKey): string {
    const unexpected = () => this.i18n.translateUi('authErrorUnexpected');

    if (error instanceof HttpErrorResponse) {
      if (error.status === 0 || error.status >= 500) {
        return unexpected();
      }

      const mapped = this.translateMessageKey(this.extractMessageKey(error.error));
      if (mapped !== null) {
        return mapped;
      }

      const fromBody = this.extractMessageFromHttpBody(error.error, unexpected);
      if (fromBody !== null) {
        return fromBody;
      }

      if (this.isTechnicalErrorMessage(error.message)) {
        return unexpected();
      }
    }

    if (error instanceof Error && this.isTechnicalErrorMessage(error.message)) {
      return unexpected();
    }

    return this.i18n.translateUi(fallbackKey);
  }

  private extractMessageFromHttpBody(body: unknown, unexpected: () => string): string | null {
    if (typeof body === 'string' && body.trim().length > 0) {
      return this.isTechnicalErrorMessage(body) ? unexpected() : body.trim();
    }

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return null;
    }

    const record = body as Record<string, unknown>;
    const fromErrors = this.extractMessageFromErrorsArray(record['errors']);
    if (fromErrors !== null) {
      return this.isTechnicalErrorMessage(fromErrors) ? unexpected() : fromErrors;
    }

    const message = record['message'];
    if (typeof message === 'string' && message.trim().length > 0) {
      const trimmed = message.trim();
      return this.isTechnicalErrorMessage(trimmed) ? unexpected() : trimmed;
    }

    return null;
  }

  private extractMessageFromErrorsArray(errors: unknown): string | null {
    if (!Array.isArray(errors) || errors.length === 0) {
      return null;
    }

    const first = errors[0];
    if (!first || typeof first !== 'object') {
      return null;
    }

    const firstRecord = first as Record<string, unknown>;
    const firstMsg =
      firstRecord['description'] ?? firstRecord['message'] ?? firstRecord['defaultMessage'];
    if (typeof firstMsg === 'string' && firstMsg.trim().length > 0) {
      return firstMsg.trim();
    }

    return null;
  }

  private isTechnicalErrorMessage(message: string): boolean {
    const normalized = message.trim().toLowerCase();
    if (!normalized) {
      return true;
    }

    return (
      normalized.includes('failed to fetch') ||
      normalized.includes('networkerror') ||
      normalized.includes('network request failed') ||
      normalized.includes('load failed') ||
      normalized.includes('http failure response') ||
      normalized.includes('unknown error') ||
      normalized.includes('err_connection') ||
      normalized.includes('err_name_not_resolved') ||
      normalized.includes('err_internet_disconnected') ||
      normalized.includes('cors') ||
      normalized.includes('timeout') ||
      normalized === 'fetch failed'
    );
  }
}
