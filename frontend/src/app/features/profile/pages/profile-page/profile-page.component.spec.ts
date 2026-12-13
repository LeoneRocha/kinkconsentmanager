import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { UserProfileDto } from '../../../../core/models';
import {
  API_BASE_URL,
  AuthService,
  ProfileApiService,
  UiFeedbackHostService,
  USER_PROFILE_ENCRYPTED_CACHE_KEY,
  UserProfileStateService,
} from '../../../../core/services';
import { ProfilePageComponent } from './profile-page.component';

const MOCK_PROFILE: UserProfileDto = {
  id: 3,
  displayName: 'Nick',
  roles: ['top'],
  painTolerance: 'medium',
  theoreticalExperience: 'custom',
  theoreticalExperienceYears: 2,
  practicalExperience: 'none',
  practicalExperienceYears: null,
  relationshipTypes: [{ kind: 'custom', customText: 'DSN' }],
  locations: [{ kind: 'private', customText: null }],
  interestCategories: [{ kind: 'bondage', customText: null }],
  accountKind: 'General',
  planTier: 'Free',
  createdAt: '2026-12-05T12:00:00.000Z',
  updatedAt: '2026-12-05T12:00:00.000Z',
};

function seedAuthenticatedSession(): void {
  const authService = TestBed.inject(AuthService);
  const httpMock = TestBed.inject(HttpTestingController);
  authService.login({ loginOrEmail: 'nick.login', password: 'Strong@123' }).subscribe();
  httpMock.expectOne('https://api.example.test/api/v1/auth/login').flush({
    isSuccess: true,
    statusCode: 200,
    data: {
      user: {
        id: 10,
        login: 'nick.login',
        isActive: true,
        createdAt: '2026-01-01T00:00:00Z',
      },
      accessToken: 'jwt-token',
      expiresAtUtc: new Date(Date.now() + 60_000).toISOString(),
    },
  });
}

describe('ProfilePageComponent', () => {
  let profileApi: { getProfile: jest.Mock; upsertProfile: jest.Mock };

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();

    profileApi = {
      getProfile: jest.fn(() => of(null)),
      upsertProfile: jest.fn((payload) =>
        of({
          ...MOCK_PROFILE,
          ...payload,
        }),
      ),
    };

    await TestBed.configureTestingModule({
      imports: [ProfilePageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTranslateService({ lang: 'en-US', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: 'https://api.example.test' },
        { provide: ProfileApiService, useValue: profileApi },
        {
          provide: UiFeedbackHostService,
          useValue: {
            success: jest.fn(),
            error: jest.fn(),
            info: jest.fn(),
          },
        },
      ],
    }).compileComponents();

    seedAuthenticatedSession();

    TestBed.inject(TranslateService).setTranslation('en-US', {
      profile: {
        title: 'Your profile',
        subtitle: 'Complete your preferences.',
        displayNameLabel: 'Display name',
        displayNameHint: 'Hint',
        displayNamePlaceholder: 'Nick',
        rolesLabel: 'Roles',
        rolesHint: 'Pick one',
        painToleranceLabel: 'Pain',
        theoreticalExperienceLabel: 'Theoretical',
        practicalExperienceLabel: 'Practical',
        experienceYearsLabel: 'Years',
        experienceYearsPlaceholder: '0-99',
        relationshipTypesLabel: 'Relationships',
        locationsLabel: 'Locations',
        interestCategoriesLabel: 'Interests',
        customTextLabel: 'Custom',
        customTextPlaceholder: 'Describe',
        customAddButton: 'Add',
        customRemoveButton: 'Remove',
        customLimitHint: 'Free plan: up to 3 custom items',
        customLimitReached: 'Limit reached',
        customDuplicateError: 'Duplicate item',
        saveButton: 'Save',
        savingButton: 'Saving',
        emptyStateHint: 'Empty',
        saveSuccess: 'Saved',
        saveError: 'Save failed.',
        loadError: 'Could not load your profile.',
        validationDisplayName: 'Name required',
        validationRoles: 'Roles required',
        validationExperienceYears: 'Enter 0 to 99 years',
        accountKindLabel: 'Account',
        planTierLabel: 'Plan',
        painTolerance: { dont_know: '?', medium: 'Medium' },
        experienceLevels: { none: 'None', custom: 'Custom' },
        relationshipTypes: { custom: 'Custom', not_informed: 'N/A' },
        locations: { private: 'Private' },
        interestCategories: { bondage: 'Bondage' },
        accountSecurityTitle: 'Account security',
        accountSecurityHint: 'Manage your password or delete your account.',
        sharePreferencesTitle: 'Sharing and export',
        includeProfileInShareByDefaultLabel: 'Include by default',
        includeProfileInShareByDefaultHint: 'Pre-checks share and export toggles.',
        sharePreferencesSaveButton: 'Save and share profile',
        sharePreferencesActiveBadge: 'Default sharing enabled',
        sharePreferencesInactiveBadge: 'Default sharing disabled',
        account: {
          changePassword: {
            title: 'Change password',
            subtitle: 'Update password.',
            currentPasswordLabel: 'Current password',
            currentPasswordPlaceholder: 'Current',
            newPasswordLabel: 'New password',
            newPasswordPlaceholder: 'New',
            newPasswordHint: 'Hint',
            confirmPasswordLabel: 'Confirm',
            confirmPasswordPlaceholder: 'Confirm',
            showPassword: 'Show',
            hidePassword: 'Hide',
            submitButton: 'Save new password',
            submittingButton: 'Changing',
          },
          delete: {
            title: 'Danger zone',
            description: 'Delete account.',
            openButton: 'Delete account',
          },
        },
      },
      participantRoles: { top: 'Top', bottom: 'Bottom', switch: 'Switch' },
    });
  });

  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    jest.restoreAllMocks();
  });

  async function renderLoadedProfilePage() {
    const fixture = TestBed.createComponent(ProfilePageComponent);
    fixture.detectChanges();
    await TestBed.inject(UserProfileStateService).ensureLoadedAsync();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('should render sections, show custom inputs, and keep save disabled when unchanged', async () => {
    profileApi.getProfile.mockReturnValue(of(MOCK_PROFILE));
    const fixture = await renderLoadedProfilePage();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="profile-display-name"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="profile-theoretical-years"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="profile-relationship-custom"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="profile-account-security"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="change-password-panel"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="delete-account-panel"]')).not.toBeNull();
    expect(el.textContent).toContain('Your profile');

    const saveBtn = el.querySelector<HTMLButtonElement>('[data-testid="profile-save"]')!;
    const shareSaveBtn = el.querySelector<HTMLButtonElement>('[data-testid="profile-share-save"]')!;
    expect(saveBtn.disabled).toBe(true);
    expect(shareSaveBtn.disabled).toBe(true);
  });

  // Cenário: Reabertura da rota `/profile` quando o cache já está carregado em memória.
  // Objetivo: Hidratar o formulário imediatamente do cache sem disparar novo GET /api/v1/profile.
  it('should hydrate from in-memory cache on revisit without calling getProfile again', async () => {
    profileApi.getProfile.mockReturnValue(of(MOCK_PROFILE));

    const firstFixture = await renderLoadedProfilePage();
    firstFixture.destroy();

    expect(profileApi.getProfile).toHaveBeenCalledTimes(1);

    const secondFixture = await renderLoadedProfilePage();

    const el = secondFixture.nativeElement as HTMLElement;
    expect(el.querySelector<HTMLInputElement>('[data-testid="profile-display-name"]')?.value).toBe(
      'Nick',
    );
    expect(profileApi.getProfile).toHaveBeenCalledTimes(1);
    expect(el.querySelector<HTMLButtonElement>('[data-testid="profile-save"]')?.disabled).toBe(
      true,
    );
  });

  // Cenário: Alteração e reversão de campo em `/profile` comparando formulário vs cache.
  // Objetivo: Habilitar Salvar apenas com mudança real e desabilitar ao reverter para o valor em cache.
  it('should enable save only when form differs from cache and disable again when reverted', async () => {
    profileApi.getProfile.mockReturnValue(of(MOCK_PROFILE));
    const fixture = await renderLoadedProfilePage();

    const el = fixture.nativeElement as HTMLElement;
    const nameInput = el.querySelector<HTMLInputElement>('[data-testid="profile-display-name"]')!;
    const saveBtn = el.querySelector<HTMLButtonElement>('[data-testid="profile-save"]')!;

    expect(saveBtn.disabled).toBe(true);
    saveBtn.click();
    expect(profileApi.upsertProfile).not.toHaveBeenCalled();

    nameInput.value = 'Nick Edited';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(saveBtn.disabled).toBe(false);

    nameInput.value = 'Nick';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(saveBtn.disabled).toBe(true);
  });

  it('should keep account security panels available when profile load fails', async () => {
    // Cenário: GET /profile falha, mas o usuário autenticado ainda precisa alterar senha / apagar conta (LGPD).
    // Objetivo: Garantir que a seção de segurança da conta não dependa do sucesso do formulário de preferências.
    profileApi.getProfile.mockReturnValue(throwError(() => new Error('profile unavailable')));
    const fixture = await renderLoadedProfilePage();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="profile-display-name"]')).toBeNull();
    expect(el.querySelector('[data-testid="profile-account-security"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="change-password-panel"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="delete-account-panel"]')).not.toBeNull();
    expect(el.textContent).toContain('Could not load your profile.');
  });

  it('should call upsert on save, update memory and encrypted caches, and disable save after success', async () => {
    profileApi.getProfile.mockReturnValue(of(null));
    const fixture = await renderLoadedProfilePage();

    const saveBtn = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '[data-testid="profile-save"]',
    )!;
    expect(saveBtn.disabled).toBe(true);

    const component = fixture.componentInstance;
    component['form'].patchValue({
      displayName: 'NewNick',
      roles: ['top'],
    });
    fixture.detectChanges();
    expect(saveBtn.disabled).toBe(false);

    saveBtn.click();
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve, 20));
    fixture.detectChanges();

    expect(profileApi.upsertProfile).toHaveBeenCalled();
    const payload = profileApi.upsertProfile.mock.calls[0][0];
    expect(payload.displayName).toBe('NewNick');
    expect(payload.roles).toEqual(['top']);
    expect(payload.includeProfileInShareByDefault).toBe(false);

    const profileState = TestBed.inject(UserProfileStateService);
    expect(profileState.profile()?.displayName).toBe('NewNick');
    expect(localStorage.getItem(USER_PROFILE_ENCRYPTED_CACHE_KEY)).toContain(
      '"__kcmEncryptedEnvelope":true',
    );
    expect(saveBtn.disabled).toBe(true);
  });

  // Cenário: Falha no PUT /api/v1/profile ao salvar alterações.
  // Objetivo: Preservar o cache anterior intacto e manter Salvar habilitado para nova tentativa.
  it('should not update cache when upsert fails', async () => {
    profileApi.getProfile.mockReturnValue(of(MOCK_PROFILE));
    profileApi.upsertProfile.mockReturnValue(throwError(() => new Error('save failed')));

    const fixture = await renderLoadedProfilePage();

    const el = fixture.nativeElement as HTMLElement;
    const nameInput = el.querySelector<HTMLInputElement>('[data-testid="profile-display-name"]')!;
    const saveBtn = el.querySelector<HTMLButtonElement>('[data-testid="profile-save"]')!;

    nameInput.value = 'UnsavedNick';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    saveBtn.click();
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve, 20));
    fixture.detectChanges();

    const profileState = TestBed.inject(UserProfileStateService);
    expect(profileState.profile()?.displayName).toBe('Nick');
    expect(saveBtn.disabled).toBe(false);
    expect(TestBed.inject(UiFeedbackHostService).error).toHaveBeenCalledWith('Save failed.');
  });

  it('should load and toggle includeProfileInShareByDefault preference in separate card with green button', async () => {
    profileApi.getProfile.mockReturnValue(
      of({ ...MOCK_PROFILE, includeProfileInShareByDefault: true }),
    );
    const fixture = await renderLoadedProfilePage();

    const hostEl = fixture.nativeElement as HTMLElement;
    const shareCard = hostEl.querySelector('[data-testid="profile-share-defaults"]')!;
    expect(shareCard.closest('form')).toBeNull();

    const checkbox = hostEl.querySelector<HTMLInputElement>(
      '[data-testid="profile-include-share-default"]',
    )!;
    const shareButton = hostEl.querySelector<HTMLButtonElement>(
      '[data-testid="profile-share-save"]',
    )!;
    expect(checkbox.checked).toBe(true);
    expect(shareButton.classList.contains('profile-page__share-btn--active')).toBe(true);
    expect(shareButton.disabled).toBe(true);

    checkbox.click();
    fixture.detectChanges();
    expect(checkbox.checked).toBe(false);
    expect(shareButton.classList.contains('profile-page__share-btn--active')).toBe(false);
    expect(shareButton.disabled).toBe(false);

    checkbox.click();
    fixture.detectChanges();
    expect(checkbox.checked).toBe(true);
    expect(shareButton.classList.contains('profile-page__share-btn--active')).toBe(true);
    expect(shareButton.disabled).toBe(true);

    checkbox.click();
    fixture.detectChanges();
    expect(shareButton.disabled).toBe(false);

    shareButton.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(profileApi.upsertProfile).toHaveBeenCalledWith(
      expect.objectContaining({ includeProfileInShareByDefault: false }),
    );
    expect(shareButton.disabled).toBe(true);
  });

  it('should restrict custom experience years input to max 2 numeric digits (0-99) and block invalid submit', async () => {
    profileApi.getProfile.mockReturnValue(of(null));
    const fixture = await renderLoadedProfilePage();

    const component = fixture.componentInstance;
    component['form'].patchValue({
      displayName: 'NewNick',
      roles: ['top'],
      theoreticalExperience: 'custom',
    });
    fixture.detectChanges();

    const yearsInput = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      '[data-testid="profile-theoretical-years"]',
    )!;
    yearsInput.value = '88abc8888';
    yearsInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(yearsInput.value).toBe('88');
    expect(component['form'].controls.theoreticalExperienceYears.value).toBe(88);

    const keyEvent = new KeyboardEvent('keydown', { key: 'a', cancelable: true });
    yearsInput.dispatchEvent(keyEvent);
    expect(keyEvent.defaultPrevented).toBe(true);

    // Invalid >99 or null when custom blocks submit
    component['form'].controls.theoreticalExperienceYears.setValue(100);
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('[data-testid="profile-save"]')
      ?.click();
    fixture.detectChanges();

    const feedback = TestBed.inject(UiFeedbackHostService);
    expect(feedback.error).toHaveBeenCalledWith('Enter 0 to 99 years');
    expect(profileApi.upsertProfile).not.toHaveBeenCalled();
  });

  it('should allow adding up to 3 custom items on Free plan, allow removing, and submit all items', async () => {
    profileApi.getProfile.mockReturnValue(of(null));
    const fixture = await renderLoadedProfilePage();

    const component = fixture.componentInstance;
    component['form'].patchValue({
      displayName: 'NewNick',
      roles: ['top'],
      relationshipKindsSelected: ['custom'],
    });
    fixture.detectChanges();

    const hostEl = fixture.nativeElement as HTMLElement;
    const draftInput = hostEl.querySelector<HTMLInputElement>(
      '[data-testid="profile-relationship-custom"]',
    )!;
    const addBtn = hostEl.querySelector<HTMLButtonElement>(
      '[data-testid="profile-relationship-custom-add"]',
    )!;

    for (const label of ['Acordo 1', 'Acordo 2', 'Acordo 3']) {
      draftInput.value = label;
      draftInput.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      addBtn.click();
      fixture.detectChanges();
    }

    expect(component['relationshipCustomItems']()).toEqual(['Acordo 1', 'Acordo 2', 'Acordo 3']);
    expect(addBtn.disabled).toBe(true);

    // Tentativa de adicionar 4o item via método dispara erro de limite
    draftInput.value = 'Acordo 4';
    draftInput.dispatchEvent(new Event('input'));
    component['addCustomItem']('relationship');
    const feedback = TestBed.inject(UiFeedbackHostService);
    expect(feedback.error).toHaveBeenCalledWith('Limit reached');

    // Remove o 2o item e limpa rascunho antes de salvar
    hostEl
      .querySelectorAll<HTMLButtonElement>('[data-testid="profile-relationship-custom-remove"]')[1]
      .click();
    draftInput.value = '';
    draftInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(component['relationshipCustomItems']()).toEqual(['Acordo 1', 'Acordo 3']);

    hostEl.querySelector<HTMLButtonElement>('[data-testid="profile-save"]')?.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(profileApi.upsertProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        relationshipTypes: [
          { kind: 'custom', customText: 'Acordo 1' },
          { kind: 'custom', customText: 'Acordo 3' },
        ],
      }),
    );
  });
});
