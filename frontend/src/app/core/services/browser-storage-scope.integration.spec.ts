import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { UserProfileDto } from '../models';
import { ChecklistScaleLevelType } from '../models/enums';
import { BROWSER_STORAGE_REPOSITORY_TOKEN } from '../repositories';
import { CHECKLIST_CATALOG_ADAPTERS } from '../repositories/catalog-adapters/catalog-adapter.contract';
import { USER_PREFERENCES_REPOSITORY_TOKEN } from '../repositories/user-preferences.repository';
import { buildGroup, buildSchema } from '../testing/checklist-schema.fixtures';
import { AccessibilityService } from './accessibility.service';
import { AuthService } from './auth.service';
import { API_BASE_URL } from './base-data.service';
import { ChecklistCatalogService } from './checklist-catalog.service';
import { ChecklistCloudAutosaveService } from './checklist-cloud-autosave.service';
import { ChecklistLocalAutosaveService } from './checklist-local-autosave.service';
import { ChecklistSessionService } from './checklist-session.service';
import { ChecklistStateService } from './checklist-state.service';
import { CRYPTO_KEY_STORE_TOKEN, ICryptoKeyStore } from './crypto-key-store.service';
import { I18nService } from './i18n.service';
import { ThemeService } from './theme.service';
import { UserProfileStateService } from './user-profile-state.service';

const API = 'https://api.example.test/api/v1';

/** Chaves que existiam sem sufixo e hoje têm escopo. */
const DRAFT = 'kcm_checklist_autosave_enc_v1';
const PROFILE = 'kcm_user_profile_cache_enc_v1';
const PLAIN_LEGACY: Readonly<Record<string, string>> = {
  kcm_checklist_autosave_enabled_v1: 'true',
  kcm_checklist_online_autosave_enabled_v1: 'true',
  kcm_checklist_state_v1: JSON.stringify({ schemaVersion: '3.1', viewMode: 'full' }),
  kcm_checklist_edition_choice_v1: '0',
  kcm_checklist_chrome_v1: JSON.stringify({ legendExpanded: false }),
  kcm_theme_v1: 'light',
  kcm_lang_v1: 'pt-BR',
  kcm_a11y_v1: JSON.stringify({ fontScale: 'large' }),
  kcm_external_ux_mode_v1: 'redirect',
  kcm_export_layout_v1: JSON.stringify('classic'),
};
const LEGACY_KEYS: readonly string[] = [DRAFT, PROFILE, ...Object.keys(PLAIN_LEGACY)];

/** Preferências que uma conta nova herda do visitante. */
const SEEDED = [
  'kcm_accessibility_v1',
  'kcm_checklist_autosave_enabled_v1',
  'kcm_checklist_chrome_v1',
  'kcm_checklist_online_autosave_enabled_v1',
  'kcm_lang_v1',
  'kcm_theme_v1',
];

describe('browser storage scope from a legacy browser to account deletion', () => {
  let storedKey: CryptoKey | null = null;
  const keyStore: ICryptoKeyStore = {
    getKey: async () => storedKey,
    saveKey: async (key: CryptoKey) => {
      storedKey = key;
    },
  };

  const appKeys = (): string[] =>
    Object.keys(localStorage)
      .filter((key) => key.startsWith('kcm_'))
      .sort();
  const scoped = (suffix: string, ...baseKeys: string[]): string[] =>
    baseKeys.map((baseKey) => `${baseKey}${suffix}`);

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    storedKey = null;
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: 'https://api.example.test' },
        { provide: CRYPTO_KEY_STORE_TOKEN, useValue: keyStore },
        {
          provide: CHECKLIST_CATALOG_ADAPTERS,
          useValue: {
            kind: 'static',
            load: () =>
              of(
                buildSchema({
                  groups: [buildGroup({ id: 'g_rope', items: [{ id: 'item_rope' }] })],
                }),
              ),
          },
          multi: true,
        },
      ],
    });
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    localStorage.clear();
    sessionStorage.clear();
  });

  // Cenário: navegador com todas as chaves antigas passa por visitante, conta 19, logout, conta 42 e exclusão da 42.
  // Objetivo: cada etapa deixa só as chaves do seu escopo e nenhuma chave antiga sobra.
  it('should keep each identity under its own keys', async () => {
    // Arrange
    for (const [key, value] of Object.entries(PLAIN_LEGACY)) {
      localStorage.setItem(key, value);
    }
    const repository = TestBed.inject(BROWSER_STORAGE_REPOSITORY_TOKEN);
    await repository.setEncrypted(DRAFT, {
      schemaVersion: '3.1',
      savedAt: '2026-12-01T00:00:00.000Z',
      language: 'pt-BR',
      activeCategoryIndex: 0,
      answers: { item_rope: { primaryScale: ChecklistScaleLevelType.Curious } },
    });
    await repository.setEncrypted(PROFILE, { userId: 19, profile: {} });
    const http = TestBed.inject(HttpTestingController);

    const signIn = (id: number): void => {
      TestBed.inject(AuthService)
        .login({ loginOrEmail: `user-${id}`, password: 'Strong@123' })
        .subscribe();
      http.expectOne(`${API}/auth/login`).flush({
        isSuccess: true,
        statusCode: 200,
        data: {
          user: { id, login: `user-${id}`, isActive: true, createdAt: '2026-01-01T00:00:00Z' },
          accessToken: 'token',
          expiresAtUtc: new Date(Date.now() + 3600_000).toISOString(),
        },
      });
      TestBed.tick();
      http
        .match(`${API}/profile`)
        .forEach((request) => request.flush(null, { status: 404, statusText: 'Not Found' }));
    };
    const fill = async (): Promise<void> => {
      TestBed.inject(ChecklistStateService).setItemAnswer('item_rope', {
        primaryScale: ChecklistScaleLevelType.Favorite,
      });
      TestBed.inject(ChecklistStateService).setViewMode('classic');
      await TestBed.inject(ChecklistLocalAutosaveService).save();
      await TestBed.inject(UserProfileStateService).updateCachedProfile({
        id: 1,
        displayName: 'Nick',
      } as UserProfileDto);
    };

    // Act: visitante abre o app e o checklist.
    TestBed.inject(ThemeService);
    TestBed.inject(I18nService);
    TestBed.inject(AccessibilityService);
    TestBed.inject(UserProfileStateService);
    TestBed.inject(ChecklistCloudAutosaveService);
    const session = TestBed.inject(ChecklistSessionService);
    TestBed.inject(ChecklistCatalogService).load({ version: '2.0', source: 'static' }).subscribe();
    const preferences = TestBed.inject(USER_PREFERENCES_REPOSITORY_TOKEN);
    preferences.getChecklistChrome();
    preferences.getEditionChoice();
    preferences.getExportLayout();
    preferences.getExternalUxMode();
    await TestBed.inject(ChecklistLocalAutosaveService).migrateLegacyDraftIfNeeded();
    const asGuest = appKeys();

    signIn(19);
    await fill();
    const asFirstAccount = appKeys();

    TestBed.inject(AuthService)
      .logout()
      .subscribe(() => session.clearSessionCaches());
    http.expectOne(`${API}/auth/logout`).flush({ isSuccess: true, statusCode: 200, data: true });
    TestBed.tick();
    const afterLogout = appKeys();

    signIn(42);
    await fill();
    const asSecondAccount = appKeys();

    session.clearSessionCaches();
    TestBed.inject(AuthService).clearSession();
    session.purgeAccountStorage(42);
    TestBed.tick();
    const afterDeletion = appKeys();

    // Assert
    const guestKeys = scoped(
      '_anonymous',
      DRAFT,
      ...Object.keys(PLAIN_LEGACY).map((key) =>
        key === 'kcm_a11y_v1' ? 'kcm_accessibility_v1' : key,
      ),
    );
    const keptByFirst = scoped('_user_19', ...SEEDED, 'kcm_checklist_state_v1');
    const signedIn = (id: number): string[] => [
      'kcm_session_hint_v1',
      'kcm_storage_scope_hint_v1',
      ...scoped(`_user_${id}`, DRAFT, PROFILE),
    ];
    expect(asGuest).toEqual([...guestKeys].sort());
    expect(asFirstAccount).toEqual([...guestKeys, ...keptByFirst, ...signedIn(19)].sort());
    expect(afterLogout).toEqual([...guestKeys, ...keptByFirst].sort());
    expect(asSecondAccount).toEqual(
      [
        ...guestKeys,
        ...keptByFirst,
        ...scoped('_user_42', ...SEEDED, 'kcm_checklist_state_v1'),
        ...signedIn(42),
      ].sort(),
    );
    expect(afterDeletion).toEqual([...guestKeys, ...keptByFirst].sort());
    expect(appKeys().filter((key) => LEGACY_KEYS.includes(key))).toEqual([]);
  });
});
