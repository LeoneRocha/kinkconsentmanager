import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { UserProfileDto } from '../../../../core/models';
import { API_BASE_URL, ProfileApiService, UiFeedbackHostService } from '../../../../core/services';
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

describe('ProfilePageComponent', () => {
  let profileApi: { getProfile: jest.Mock; upsertProfile: jest.Mock };

  beforeEach(async () => {
    profileApi = {
      getProfile: jest.fn(() => of(null)),
      upsertProfile: jest.fn(() => of(MOCK_PROFILE)),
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

  it('should render sections and show custom inputs after load', async () => {
    profileApi.getProfile.mockReturnValue(of(MOCK_PROFILE));
    const fixture = TestBed.createComponent(ProfilePageComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="profile-display-name"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="profile-theoretical-years"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="profile-relationship-custom"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="profile-account-security"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="change-password-panel"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="delete-account-panel"]')).not.toBeNull();
    expect(el.textContent).toContain('Your profile');
  });

  it('should keep account security panels available when profile load fails', async () => {
    // Cenário: GET /profile falha, mas o usuário autenticado ainda precisa alterar senha / apagar conta (LGPD).
    // Objetivo: Garantir que a seção de segurança da conta não dependa do sucesso do formulário de preferências.
    profileApi.getProfile.mockReturnValue(throwError(() => new Error('profile unavailable')));
    const fixture = TestBed.createComponent(ProfilePageComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="profile-display-name"]')).toBeNull();
    expect(el.querySelector('[data-testid="profile-account-security"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="change-password-panel"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="delete-account-panel"]')).not.toBeNull();
    expect(el.textContent).toContain('Could not load your profile.');
  });

  it('should call upsert on save', async () => {
    profileApi.getProfile.mockReturnValue(of(null));
    const fixture = TestBed.createComponent(ProfilePageComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const component = fixture.componentInstance;
    component['form'].patchValue({
      displayName: 'NewNick',
      roles: ['top'],
    });
    fixture.detectChanges();

    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('[data-testid="profile-save"]')
      ?.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(profileApi.upsertProfile).toHaveBeenCalled();
    const payload = profileApi.upsertProfile.mock.calls[0][0];
    expect(payload.displayName).toBe('NewNick');
    expect(payload.roles).toEqual(['top']);
    expect(payload.includeProfileInShareByDefault).toBe(false);
  });

  it('should load and toggle includeProfileInShareByDefault preference in separate card with green button', async () => {
    profileApi.getProfile.mockReturnValue(
      of({ ...MOCK_PROFILE, includeProfileInShareByDefault: true }),
    );
    const fixture = TestBed.createComponent(ProfilePageComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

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

    checkbox.click();
    fixture.detectChanges();
    expect(checkbox.checked).toBe(false);
    expect(shareButton.classList.contains('profile-page__share-btn--active')).toBe(false);

    checkbox.click();
    fixture.detectChanges();
    expect(checkbox.checked).toBe(true);
    expect(shareButton.classList.contains('profile-page__share-btn--active')).toBe(true);

    shareButton.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(profileApi.upsertProfile).toHaveBeenCalledWith(
      expect.objectContaining({ includeProfileInShareByDefault: true }),
    );
  });

  it('should restrict custom experience years input to max 2 numeric digits (0-99) and block invalid submit', async () => {
    profileApi.getProfile.mockReturnValue(of(null));
    const fixture = TestBed.createComponent(ProfilePageComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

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
    const fixture = TestBed.createComponent(ProfilePageComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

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
