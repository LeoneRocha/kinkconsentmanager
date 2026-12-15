import { UserProfileDto } from '../../../core/models';
import {
  areProfileSnapshotsEqual,
  buildProfileSnapshotFromDto,
  buildProfileSnapshotFromForm,
  ProfileFormComparableInput,
} from './profile-form-diff.helpers';

const SAMPLE_PROFILE: UserProfileDto = {
  id: 7,
  displayName: 'Senhor Leo',
  roles: ['switch', 'top'],
  painTolerance: 'medium',
  theoreticalExperience: 'custom',
  theoreticalExperienceYears: 4,
  practicalExperience: '0_3',
  practicalExperienceYears: null,
  relationshipTypes: [
    { kind: 'monogamy', customText: null },
    { kind: 'custom', customText: 'DSN' },
  ],
  locations: [{ kind: 'private', customText: null }],
  interestCategories: [{ kind: 'bondage', customText: null }],
  accountKind: 'General',
  planTier: 'Free',
  createdAt: '2026-12-05T12:00:00.000Z',
  updatedAt: '2026-12-05T12:00:00.000Z',
  includeProfileInShareByDefault: true,
};

function createEmptyFormInput(
  overrides: Partial<ProfileFormComparableInput> = {},
): ProfileFormComparableInput {
  return {
    displayName: '',
    roles: [],
    painTolerance: 'dont_know',
    theoreticalExperience: 'none',
    theoreticalExperienceYears: null,
    practicalExperience: 'none',
    practicalExperienceYears: null,
    relationshipKindsSelected: [],
    relationshipCustomText: '',
    relationshipCustomItems: [],
    locationKindsSelected: [],
    locationCustomText: '',
    locationCustomItems: [],
    interestKindsSelected: [],
    interestCustomText: '',
    interestCustomItems: [],
    includeProfileInShareByDefault: false,
    ...overrides,
  };
}

describe('profile-form-diff.helpers', () => {
  // Cenário: Comparação inicial quando o usuário ainda não possui perfil salvo (404).
  // Objetivo: Garantir que o formulário padrão vazio corresponda exatamente ao baseline nulo.
  it('should treat default empty form as equal to null profile baseline', () => {
    const baseline = buildProfileSnapshotFromDto(null);
    const formSnapshot = buildProfileSnapshotFromForm(createEmptyFormInput());

    expect(areProfileSnapshotsEqual(baseline, formSnapshot)).toBe(true);
  });

  // Cenário: Perfil carregado com arrays em ordem diferente e espaços extras em displayName.
  // Objetivo: Normalizar ordem, trim e anos não customizados antes de comparar.
  it('should consider DTO and form equal regardless of array ordering and displayName padding', () => {
    const baseline = buildProfileSnapshotFromDto(SAMPLE_PROFILE);
    const formSnapshot = buildProfileSnapshotFromForm(
      createEmptyFormInput({
        displayName: '  Senhor Leo  ',
        roles: ['top', 'switch'],
        painTolerance: 'medium',
        theoreticalExperience: 'custom',
        theoreticalExperienceYears: 4,
        practicalExperience: '0_3',
        practicalExperienceYears: 9,
        relationshipKindsSelected: ['custom', 'monogamy'],
        relationshipCustomItems: ['DSN'],
        locationKindsSelected: ['private'],
        interestKindsSelected: ['bondage'],
        includeProfileInShareByDefault: true,
      }),
    );

    expect(areProfileSnapshotsEqual(baseline, formSnapshot)).toBe(true);
  });

  // Cenário: Diferença entre 0 anos e null para experiência personalizada, ou texto em rascunho custom.
  // Objetivo: Detectar alterações reais em anos (0 vs null), rascunho pendente e toggle de share.
  it('should detect differences in custom years (0 vs null), pending custom draft, and share toggle', () => {
    const baseline = buildProfileSnapshotFromDto(SAMPLE_PROFILE);

    const changedShare = buildProfileSnapshotFromForm(
      createEmptyFormInput({
        displayName: 'Senhor Leo',
        roles: ['top', 'switch'],
        painTolerance: 'medium',
        theoreticalExperience: 'custom',
        theoreticalExperienceYears: 4,
        practicalExperience: '0_3',
        relationshipKindsSelected: ['monogamy', 'custom'],
        relationshipCustomItems: ['DSN'],
        locationKindsSelected: ['private'],
        interestKindsSelected: ['bondage'],
        includeProfileInShareByDefault: false,
      }),
    );
    expect(areProfileSnapshotsEqual(baseline, changedShare)).toBe(false);

    const pendingDraft = buildProfileSnapshotFromForm(
      createEmptyFormInput({
        displayName: 'Senhor Leo',
        roles: ['top', 'switch'],
        painTolerance: 'medium',
        theoreticalExperience: 'custom',
        theoreticalExperienceYears: 4,
        practicalExperience: '0_3',
        relationshipKindsSelected: ['monogamy', 'custom'],
        relationshipCustomItems: ['DSN'],
        relationshipCustomText: 'Novo acordo',
        locationKindsSelected: ['private'],
        interestKindsSelected: ['bondage'],
        includeProfileInShareByDefault: true,
      }),
    );
    expect(areProfileSnapshotsEqual(baseline, pendingDraft)).toBe(false);

    const zeroYearsVsNull = areProfileSnapshotsEqual(
      buildProfileSnapshotFromDto({
        ...SAMPLE_PROFILE,
        theoreticalExperience: 'custom',
        theoreticalExperienceYears: null,
      }),
      buildProfileSnapshotFromForm(
        createEmptyFormInput({
          displayName: 'Senhor Leo',
          roles: ['switch', 'top'],
          painTolerance: 'medium',
          theoreticalExperience: 'custom',
          theoreticalExperienceYears: 0,
          practicalExperience: '0_3',
          relationshipKindsSelected: ['monogamy', 'custom'],
          relationshipCustomItems: ['DSN'],
          locationKindsSelected: ['private'],
          interestKindsSelected: ['bondage'],
          includeProfileInShareByDefault: true,
        }),
      ),
    );
    expect(zeroYearsVsNull).toBe(false);
  });
  // Cenário: respostas padrão do checklist entram no diff do formulário.
  // Objetivo: detectar alteração e reversão, tratando `{}` e ausência como equivalentes.
  it('should include checklist defaults in the snapshot comparison', () => {
    const baseline = buildProfileSnapshotFromDto({
      ...SAMPLE_PROFILE,
      checklistDefaults: { question_a: { customText: 'Latex' } },
    });
    const formInput = createEmptyFormInput({
      displayName: 'Senhor Leo',
      roles: ['switch', 'top'],
      painTolerance: 'medium',
      theoreticalExperience: 'custom',
      theoreticalExperienceYears: 4,
      practicalExperience: '0_3',
      relationshipKindsSelected: ['monogamy', 'custom'],
      relationshipCustomItems: ['DSN'],
      locationKindsSelected: ['private'],
      interestKindsSelected: ['bondage'],
      includeProfileInShareByDefault: true,
    });

    const same = buildProfileSnapshotFromForm({
      ...formInput,
      checklistDefaults: { question_a: { customText: 'Latex' } },
    });
    const cleared = buildProfileSnapshotFromForm({ ...formInput, checklistDefaults: {} });

    expect(areProfileSnapshotsEqual(same, baseline)).toBe(true);
    expect(areProfileSnapshotsEqual(cleared, baseline)).toBe(false);
    expect(
      areProfileSnapshotsEqual(cleared, buildProfileSnapshotFromDto({ ...SAMPLE_PROFILE })),
    ).toBe(true);
  });
});
