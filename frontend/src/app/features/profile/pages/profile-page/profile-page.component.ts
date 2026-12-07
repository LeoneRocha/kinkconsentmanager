import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { map, take } from 'rxjs';
import {
  PROFILE_EXPERIENCE_LEVELS,
  PROFILE_CUSTOM_LIMITS,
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
import {
  ChangeLoginPanelComponent,
  ChangePasswordPanelComponent,
  DeleteAccountPanelComponent,
  LinkedAccountsPanelComponent,
} from '../../components';
import {
  areProfileSnapshotsEqual,
  buildProfileSnapshotFromDto,
  buildProfileSnapshotFromForm,
} from '../../utils';

type CustomSectionKey = 'relationship' | 'location' | 'interest';

/**
 * Página autenticada `/profile` — formulário de preferências do UserKinkProfile.
 */
@Component({
  selector: 'app-profile-page',
  imports: [
    ReactiveFormsModule,
    SchemaTranslatePipe,
    LinkedAccountsPanelComponent,
    ChangeLoginPanelComponent,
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
  private isDestroyed = false;

  protected readonly painTolerances = PROFILE_PAIN_TOLERANCES;
  protected readonly experienceLevels = PROFILE_EXPERIENCE_LEVELS;
  protected readonly relationshipKinds = PROFILE_RELATIONSHIP_TYPE_KINDS;
  protected readonly locationKinds = PROFILE_LOCATION_KINDS;
  protected readonly interestKinds = PROFILE_INTEREST_CATEGORY_KINDS;
  protected readonly roleIds = PROFILE_PARTICIPANT_ROLE_IDS;

  protected readonly isLoading = signal(true);
  protected readonly isSaving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly customTextMaxLength = PROFILE_CUSTOM_LIMITS.maxTextLength;
  protected readonly relationshipCustomItems = signal<readonly string[]>([]);
  protected readonly locationCustomItems = signal<readonly string[]>([]);
  protected readonly interestCustomItems = signal<readonly string[]>([]);
  protected readonly profileMeta = signal<Pick<
    UserProfileDto,
    'id' | 'accountKind' | 'planTier'
  > | null>(null);
  protected readonly maxCustomItems = computed<number>(() =>
    this.profileMeta()?.planTier === 'Paid'
      ? PROFILE_CUSTOM_LIMITS.paidMaxItemsPerSection
      : PROFILE_CUSTOM_LIMITS.freeMaxItemsPerSection,
  );

  protected readonly form = this.fb.nonNullable.group({
    displayName: ['', [Validators.required, Validators.maxLength(80)]],
    roles: this.fb.nonNullable.control<string[]>([]),
    painTolerance: this.fb.nonNullable.control<ProfilePainToleranceId>('dont_know'),
    theoreticalExperience: this.fb.nonNullable.control<ProfileExperienceLevelId>('none'),
    theoreticalExperienceYears: this.fb.control<number | null>(null, [
      Validators.min(0),
      Validators.max(99),
    ]),
    practicalExperience: this.fb.nonNullable.control<ProfileExperienceLevelId>('none'),
    practicalExperienceYears: this.fb.control<number | null>(null, [
      Validators.min(0),
      Validators.max(99),
    ]),
    relationshipKindsSelected: this.fb.nonNullable.control<ProfileRelationshipTypeKindId[]>([]),
    relationshipCustomText: [''],
    locationKindsSelected: this.fb.nonNullable.control<ProfileLocationKindId[]>([]),
    locationCustomText: [''],
    interestKindsSelected: this.fb.nonNullable.control<ProfileInterestCategoryKindId[]>([]),
    interestCustomText: [''],
    includeProfileInShareByDefault: this.fb.nonNullable.control<boolean>(false),
  });

  private readonly formValue = toSignal(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
    { initialValue: this.form.getRawValue() },
  );

  private readonly cachedBaselineSnapshot = computed(() =>
    buildProfileSnapshotFromDto(this.profileState.profile()),
  );

  private readonly currentFormSnapshot = computed(() => {
    const value = this.formValue();
    return buildProfileSnapshotFromForm({
      ...value,
      relationshipCustomItems: this.relationshipCustomItems(),
      locationCustomItems: this.locationCustomItems(),
      interestCustomItems: this.interestCustomItems(),
    });
  });

  protected readonly hasChanges = computed<boolean>(
    () => !areProfileSnapshotsEqual(this.currentFormSnapshot(), this.cachedBaselineSnapshot()),
  );

  protected readonly canSave = computed<boolean>(() => !this.isSaving() && this.hasChanges());

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => {
      this.isDestroyed = true;
    });
    if (typeof document !== 'undefined') {
      document.title = APP_ROUTE_TITLES.profile;
    }
    void this.loadProfile();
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
      this.clearCustomSection('relationship');
      return;
    }

    const next = checked
      ? Array.from(new Set([...control.value.filter((k) => k !== 'not_informed'), kind]))
      : control.value.filter((k) => k !== kind);
    control.setValue(next);
    if (kind === 'custom' && !checked) {
      this.clearCustomSection('relationship');
    }
  }

  protected toggleLocationKind(kind: ProfileLocationKindId, checked: boolean): void {
    const control = this.form.controls.locationKindsSelected;
    const next = checked
      ? Array.from(new Set([...control.value, kind]))
      : control.value.filter((k) => k !== kind);
    control.setValue(next);
    if (kind === 'custom' && !checked) {
      this.clearCustomSection('location');
    }
  }

  protected toggleInterestKind(kind: ProfileInterestCategoryKindId, checked: boolean): void {
    const control = this.form.controls.interestKindsSelected;
    const next = checked
      ? Array.from(new Set([...control.value, kind]))
      : control.value.filter((k) => k !== kind);
    control.setValue(next);
    if (kind === 'custom' && !checked) {
      this.clearCustomSection('interest');
    }
  }

  protected addCustomItem(section: CustomSectionKey): boolean {
    const draftControl = this.customDraftControl(section);
    const trimmed = draftControl.value.trim().slice(0, PROFILE_CUSTOM_LIMITS.maxTextLength);
    if (!trimmed) {
      return true;
    }

    const listSignal = this.customItemsSignal(section);
    const current = listSignal();
    if (current.length >= this.maxCustomItems()) {
      this.feedback.error(this.i18n.translateProfile('customLimitReached'));
      return false;
    }

    const duplicate = current.some((item) => item.toLowerCase() === trimmed.toLowerCase());
    if (duplicate) {
      this.feedback.error(this.i18n.translateProfile('customDuplicateError'));
      return false;
    }

    listSignal.set([...current, trimmed]);
    draftControl.setValue('');
    return true;
  }

  protected removeCustomItem(section: CustomSectionKey, index: number): void {
    const listSignal = this.customItemsSignal(section);
    listSignal.set(listSignal().filter((_, idx) => idx !== index));
  }

  protected canAddCustomItem(section: CustomSectionKey): boolean {
    const draft = this.customDraftControl(section).value.trim();
    return draft.length > 0 && this.customItemsSignal(section)().length < this.maxCustomItems();
  }

  protected onCustomDraftEnter(section: CustomSectionKey, event: Event): void {
    event.preventDefault();
    this.addCustomItem(section);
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

  protected onExperienceYearsKeydown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const allowedKeys = [
      'Backspace',
      'Delete',
      'Tab',
      'Escape',
      'Enter',
      'ArrowLeft',
      'ArrowRight',
      'ArrowUp',
      'ArrowDown',
      'Home',
      'End',
    ];
    if (allowedKeys.includes(event.key)) {
      return;
    }
    if (!/^\d$/.test(event.key)) {
      event.preventDefault();
    }
  }

  protected onExperienceYearsInput(
    controlName: 'theoreticalExperienceYears' | 'practicalExperienceYears',
    event: Event,
  ): void {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replaceAll(/\D+/g, '').slice(0, 2);
    if (input.value !== digits) {
      input.value = digits;
    }
    this.form.controls[controlName].setValue(digits === '' ? null : Number.parseInt(digits, 10), {
      emitModelToViewChange: false,
    });
  }

  protected onSubmit(): void {
    if (this.isSaving() || !this.hasChanges()) {
      return;
    }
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

    const theoreticalLevel = this.form.controls.theoreticalExperience.value;
    const theoreticalYears = this.form.controls.theoreticalExperienceYears.value;
    const practicalLevel = this.form.controls.practicalExperience.value;
    const practicalYears = this.form.controls.practicalExperienceYears.value;
    if (
      !this.isValidCustomYears(theoreticalLevel, theoreticalYears) ||
      !this.isValidCustomYears(practicalLevel, practicalYears)
    ) {
      this.feedback.error(this.i18n.translateProfile('validationExperienceYears'));
      return;
    }

    if (!this.commitPendingCustomDrafts()) {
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
          void this.profileState.updateCachedProfile(saved);
          this.feedback.success(this.i18n.translateProfile('saveSuccess'));
          this.isSaving.set(false);
        },
        error: () => {
          this.feedback.error(this.i18n.translateProfile('saveError'));
          this.isSaving.set(false);
        },
      });
  }

  private async loadProfile(): Promise<void> {
    this.loadError.set(null);

    if (this.profileState.isLoaded()) {
      const cached = this.profileState.profile();
      if (cached) {
        this.applyProfile(cached);
      }
      this.isLoading.set(false);
      return;
    }

    this.isLoading.set(true);
    const profile = await this.profileState.ensureLoadedAsync({ retryOnError: true });
    if (this.isDestroyed) {
      return;
    }

    if (this.profileState.hasError()) {
      this.loadError.set(this.i18n.translateProfile('loadError'));
      this.isLoading.set(false);
      return;
    }

    if (profile) {
      this.applyProfile(profile);
    }
    this.isLoading.set(false);
  }

  private applyProfile(profile: UserProfileDto): void {
    this.profileMeta.set({
      id: profile.id,
      accountKind: profile.accountKind,
      planTier: profile.planTier,
    });

    this.relationshipCustomItems.set(this.extractCustomTexts(profile.relationshipTypes));
    this.locationCustomItems.set(this.extractCustomTexts(profile.locations));
    this.interestCustomItems.set(this.extractCustomTexts(profile.interestCategories));

    this.form.patchValue({
      displayName: profile.displayName,
      roles: [...profile.roles],
      painTolerance: profile.painTolerance,
      theoreticalExperience: profile.theoreticalExperience,
      theoreticalExperienceYears: profile.theoreticalExperienceYears,
      practicalExperience: profile.practicalExperience,
      practicalExperienceYears: profile.practicalExperienceYears,
      relationshipKindsSelected: Array.from(new Set(profile.relationshipTypes.map((i) => i.kind))),
      relationshipCustomText: '',
      locationKindsSelected: Array.from(new Set(profile.locations.map((i) => i.kind))),
      locationCustomText: '',
      interestKindsSelected: Array.from(new Set(profile.interestCategories.map((i) => i.kind))),
      interestCustomText: '',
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
        this.relationshipCustomItems(),
      ),
      locations: this.buildKindCustomItems(value.locationKindsSelected, this.locationCustomItems()),
      interestCategories: this.buildKindCustomItems(
        value.interestKindsSelected,
        this.interestCustomItems(),
      ),
      includeProfileInShareByDefault: value.includeProfileInShareByDefault,
    };
  }

  private isValidCustomYears(level: ProfileExperienceLevelId, value: number | null): boolean {
    if (level !== 'custom') {
      return true;
    }
    return value !== null && Number.isInteger(value) && value >= 0 && value <= 99;
  }

  private clearCustomSection(section: CustomSectionKey): void {
    this.customDraftControl(section).setValue('');
    this.customItemsSignal(section).set([]);
  }

  private commitPendingCustomDrafts(): boolean {
    const activeSections: Array<[CustomSectionKey, boolean]> = [
      ['relationship', this.hasRelationshipCustom()],
      ['location', this.hasLocationCustom()],
      ['interest', this.hasInterestCustom()],
    ];
    for (const [section, active] of activeSections) {
      if (active && !this.addCustomItem(section)) {
        return false;
      }
    }
    return true;
  }

  private customItemsSignal(section: CustomSectionKey) {
    switch (section) {
      case 'relationship':
        return this.relationshipCustomItems;
      case 'location':
        return this.locationCustomItems;
      case 'interest':
        return this.interestCustomItems;
    }
  }

  private customDraftControl(section: CustomSectionKey) {
    switch (section) {
      case 'relationship':
        return this.form.controls.relationshipCustomText;
      case 'location':
        return this.form.controls.locationCustomText;
      case 'interest':
        return this.form.controls.interestCustomText;
    }
  }

  private extractCustomTexts<TKind extends string>(
    items: ReadonlyArray<{ readonly kind: TKind; readonly customText: string | null }>,
  ): string[] {
    return items
      .filter((item) => item.kind === 'custom')
      .map((item) => item.customText?.trim() ?? '')
      .filter((text) => text.length > 0);
  }

  /**
   * Monta itens Kind + CustomText (permite múltiplos itens `custom` dentro do limite do plano).
   */
  private buildKindCustomItems<TKind extends string>(
    kinds: readonly TKind[],
    customItems: readonly string[],
  ): Array<{ kind: TKind; customText: string | null }> {
    const result: Array<{ kind: TKind; customText: string | null }> = [];
    for (const kind of kinds) {
      if (kind === 'custom') {
        for (const text of customItems) {
          const trimmed = text.trim();
          if (trimmed.length > 0) {
            result.push({ kind, customText: trimmed });
          }
        }
      } else {
        result.push({ kind, customText: null });
      }
    }
    return result;
  }
}
