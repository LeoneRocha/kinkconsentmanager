import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { take } from 'rxjs';
import {
  PROFILE_EXPERIENCE_LEVELS,
  PROFILE_INTEREST_CATEGORY_KINDS,
  PROFILE_LOCATION_KINDS,
  PROFILE_PAIN_TOLERANCES,
  PROFILE_PARTICIPANT_ROLE_IDS,
  PROFILE_RELATIONSHIP_TYPE_KINDS,
  ProfileExperienceLevelId,
  ProfileInterestCategoryKindId,
  ProfileLocationKindId,
  ProfilePainToleranceId,
  ProfileRelationshipTypeKindId,
  UpsertUserProfileRequest,
  UserProfileDto,
} from '../../../../core/models';
import { APP_ROUTE_TITLES } from '../../../../core/routes';
import {
  I18nService,
  ProfileApiService,
  UiFeedbackHostService,
  UserProfileStateService,
} from '../../../../core/services';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import { ChangePasswordPanelComponent, DeleteAccountPanelComponent } from '../../components';

/**
 * Página autenticada `/profile` — formulário de preferências do UserKinkProfile.
 */
@Component({
  selector: 'app-profile-page',
  imports: [
    ReactiveFormsModule,
    SchemaTranslatePipe,
    ChangePasswordPanelComponent,
    DeleteAccountPanelComponent,
  ],
  templateUrl: './profile-page.component.html',
  styleUrl: './profile-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfilePageComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly profileApi = inject(ProfileApiService);
  private readonly profileState = inject(UserProfileStateService);
  private readonly feedback = inject(UiFeedbackHostService);
  private readonly i18n = inject(I18nService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly painTolerances = PROFILE_PAIN_TOLERANCES;
  protected readonly experienceLevels = PROFILE_EXPERIENCE_LEVELS;
  protected readonly relationshipKinds = PROFILE_RELATIONSHIP_TYPE_KINDS;
  protected readonly locationKinds = PROFILE_LOCATION_KINDS;
  protected readonly interestKinds = PROFILE_INTEREST_CATEGORY_KINDS;
  protected readonly roleIds = PROFILE_PARTICIPANT_ROLE_IDS;

  protected readonly isLoading = signal(true);
  protected readonly isSaving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly profileMeta = signal<Pick<
    UserProfileDto,
    'id' | 'accountKind' | 'planTier'
  > | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    displayName: ['', [Validators.required, Validators.maxLength(80)]],
    roles: this.fb.nonNullable.control<string[]>([]),
    painTolerance: this.fb.nonNullable.control<ProfilePainToleranceId>('dont_know'),
    theoreticalExperience: this.fb.nonNullable.control<ProfileExperienceLevelId>('none'),
    theoreticalExperienceYears: this.fb.control<number | null>(null),
    practicalExperience: this.fb.nonNullable.control<ProfileExperienceLevelId>('none'),
    practicalExperienceYears: this.fb.control<number | null>(null),
    relationshipKindsSelected: this.fb.nonNullable.control<ProfileRelationshipTypeKindId[]>([]),
    relationshipCustomText: [''],
    locationKindsSelected: this.fb.nonNullable.control<ProfileLocationKindId[]>([]),
    locationCustomText: [''],
    interestKindsSelected: this.fb.nonNullable.control<ProfileInterestCategoryKindId[]>([]),
    interestCustomText: [''],
    includeProfileInShareByDefault: this.fb.nonNullable.control<boolean>(false),
  });

  ngOnInit(): void {
    if (typeof document !== 'undefined') {
      document.title = APP_ROUTE_TITLES.profile;
    }
    this.loadProfile();
  }

  protected isTheoreticalCustom(): boolean {
    return this.form.controls.theoreticalExperience.value === 'custom';
  }

  protected isPracticalCustom(): boolean {
    return this.form.controls.practicalExperience.value === 'custom';
  }

  protected hasRelationshipCustom(): boolean {
    return this.form.controls.relationshipKindsSelected.value.includes('custom');
  }

  protected hasLocationCustom(): boolean {
    return this.form.controls.locationKindsSelected.value.includes('custom');
  }

  protected hasInterestCustom(): boolean {
    return this.form.controls.interestKindsSelected.value.includes('custom');
  }

  protected toggleRole(roleId: string, checked: boolean): void {
    const current = this.form.controls.roles.value;
    const next = checked
      ? Array.from(new Set([...current, roleId]))
      : current.filter((id) => id !== roleId);
    this.form.controls.roles.setValue(next);
  }

  protected toggleRelationshipKind(kind: ProfileRelationshipTypeKindId, checked: boolean): void {
    const control = this.form.controls.relationshipKindsSelected;
    if (kind === 'not_informed' && checked) {
      control.setValue(['not_informed']);
      this.form.controls.relationshipCustomText.setValue('');
      return;
    }

    let next = checked
      ? Array.from(new Set([...control.value.filter((k) => k !== 'not_informed'), kind]))
      : control.value.filter((k) => k !== kind);
    control.setValue(next);
  }

  protected toggleLocationKind(kind: ProfileLocationKindId, checked: boolean): void {
    const control = this.form.controls.locationKindsSelected;
    const next = checked
      ? Array.from(new Set([...control.value, kind]))
      : control.value.filter((k) => k !== kind);
    control.setValue(next);
  }

  protected toggleInterestKind(kind: ProfileInterestCategoryKindId, checked: boolean): void {
    const control = this.form.controls.interestKindsSelected;
    const next = checked
      ? Array.from(new Set([...control.value, kind]))
      : control.value.filter((k) => k !== kind);
    control.setValue(next);
  }

  protected isRoleSelected(roleId: string): boolean {
    return this.form.controls.roles.value.includes(roleId);
  }

  protected isRelationshipSelected(kind: ProfileRelationshipTypeKindId): boolean {
    return this.form.controls.relationshipKindsSelected.value.includes(kind);
  }

  protected isLocationSelected(kind: ProfileLocationKindId): boolean {
    return this.form.controls.locationKindsSelected.value.includes(kind);
  }

  protected isInterestSelected(kind: ProfileInterestCategoryKindId): boolean {
    return this.form.controls.interestKindsSelected.value.includes(kind);
  }

  protected isShareDefaultEnabled(): boolean {
    return this.form.controls.includeProfileInShareByDefault.value;
  }

  protected roleLabel(roleId: string): string {
    return this.i18n.getParticipantRoleLabel(roleId);
  }

  protected onSubmit(): void {
    this.form.markAllAsTouched();
    const displayName = this.form.controls.displayName.value.trim();
    const roles = this.form.controls.roles.value;
    if (!displayName || roles.length === 0) {
      this.feedback.error(
        !displayName
          ? this.i18n.translateProfile('validationDisplayName')
          : this.i18n.translateProfile('validationRoles'),
      );
      return;
    }

    const payload = this.buildRequest();
    this.isSaving.set(true);
    this.profileApi
      .upsertProfile(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (saved) => {
          this.applyProfile(saved);
          this.profileState.setDisplayName(saved.displayName);
          this.feedback.success(this.i18n.translateProfile('saveSuccess'));
          this.isSaving.set(false);
        },
        error: () => {
          this.feedback.error(this.i18n.translateProfile('saveError'));
          this.isSaving.set(false);
        },
      });
  }

  private loadProfile(): void {
    this.isLoading.set(true);
    this.loadError.set(null);
    this.profileApi
      .getProfile()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (profile) => {
          if (profile) {
            this.applyProfile(profile);
          }
          this.isLoading.set(false);
        },
        error: () => {
          this.loadError.set(this.i18n.translateProfile('loadError'));
          this.isLoading.set(false);
        },
      });
  }

  private applyProfile(profile: UserProfileDto): void {
    this.profileMeta.set({
      id: profile.id,
      accountKind: profile.accountKind,
      planTier: profile.planTier,
    });

    this.form.patchValue({
      displayName: profile.displayName,
      roles: [...profile.roles],
      painTolerance: profile.painTolerance,
      theoreticalExperience: profile.theoreticalExperience,
      theoreticalExperienceYears: profile.theoreticalExperienceYears,
      practicalExperience: profile.practicalExperience,
      practicalExperienceYears: profile.practicalExperienceYears,
      relationshipKindsSelected: profile.relationshipTypes.map((i) => i.kind),
      relationshipCustomText:
        profile.relationshipTypes.find((i) => i.kind === 'custom')?.customText ?? '',
      locationKindsSelected: profile.locations.map((i) => i.kind),
      locationCustomText: profile.locations.find((i) => i.kind === 'custom')?.customText ?? '',
      interestKindsSelected: profile.interestCategories.map((i) => i.kind),
      interestCustomText:
        profile.interestCategories.find((i) => i.kind === 'custom')?.customText ?? '',
      includeProfileInShareByDefault: Boolean(profile.includeProfileInShareByDefault),
    });
  }

  private buildRequest(): UpsertUserProfileRequest {
    const value = this.form.getRawValue();
    const theoreticalExperience = value.theoreticalExperience;
    const practicalExperience = value.practicalExperience;

    return {
      displayName: value.displayName.trim(),
      roles: value.roles,
      painTolerance: value.painTolerance,
      theoreticalExperience,
      theoreticalExperienceYears:
        theoreticalExperience === 'custom' ? Number(value.theoreticalExperienceYears ?? 0) : null,
      practicalExperience,
      practicalExperienceYears:
        practicalExperience === 'custom' ? Number(value.practicalExperienceYears ?? 0) : null,
      relationshipTypes: this.buildKindCustomItems(
        value.relationshipKindsSelected,
        value.relationshipCustomText,
      ),
      locations: this.buildKindCustomItems(value.locationKindsSelected, value.locationCustomText),
      interestCategories: this.buildKindCustomItems(
        value.interestKindsSelected,
        value.interestCustomText,
      ),
      includeProfileInShareByDefault: value.includeProfileInShareByDefault,
    };
  }

  /**
   * Monta itens Kind + CustomText (texto só quando Kind é `custom`).
   */
  private buildKindCustomItems<TKind extends string>(
    kinds: readonly TKind[],
    customText: string,
  ): Array<{ kind: TKind; customText: string | null }> {
    const trimmedCustom = customText.trim();
    return kinds.map((kind) => ({
      kind,
      customText: kind === 'custom' ? trimmedCustom || null : null,
    }));
  }
}
