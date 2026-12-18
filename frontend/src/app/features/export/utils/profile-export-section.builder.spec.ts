import { TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { SharedProfilePublicDto, UserProfileDto } from '../../../core/models';
import { I18nService } from '../../../core/services';
import { buildProfileExportSection } from './profile-export-section.builder';

describe('buildProfileExportSection', () => {
  let i18n: I18nService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideTranslateService({ lang: 'en-US', fallbackLang: 'en-US' })],
    });

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('en-US', {
      ui: {
        exportProfileSectionTitle: 'Interests',
        exportProfileSheetName: 'Profile',
        exportProfileFieldHeader: 'Field',
        exportProfileValueHeader: 'Preference',
        exportProfileCapturedAtLabel: 'Snapshot captured at',
        exportProfileNotInformed: 'Not informed',
      },
      participantRoles: { top: 'Top', rigger: 'Rigger' },
      profile: {
        displayNameLabel: 'Display name',
        rolesLabel: 'Roles',
        painToleranceLabel: 'Pain tolerance',
        theoreticalExperienceLabel: 'Theoretical experience',
        practicalExperienceLabel: 'Practical experience',
        relationshipTypesLabel: 'Relationship types',
        locationsLabel: 'Locations',
        interestCategoriesLabel: 'Interests',
        painTolerance: { medium: 'Medium' },
        experienceLevels: { '0_3': '0–3 years', custom: 'Custom (enter years)' },
        relationshipTypes: { monogamy: 'Monogamy', custom: 'Custom (type)' },
        locations: { private: 'Private' },
        interestCategories: { bondage: 'Bondage', custom: 'Custom (type)' },
      },
    });

    i18n = TestBed.inject(I18nService);
  });

  it('should resolve localized labels, custom texts, and capturedAt without PII', () => {
    // Cenário: Construção da seção de perfil a partir de SharedProfilePublicDto com campos custom.
    // Objetivo: Garantir tradução via I18nService e preservação de customText.
    const dto: SharedProfilePublicDto = {
      displayName: 'Luna',
      painTolerance: 'medium',
      relationshipTypes: [
        { kind: 'monogamy', customText: null },
        { kind: 'custom', customText: 'DSN' },
        { kind: 'custom', customText: '24/7 custom agreement' },
      ],
      locations: [
        { kind: 'private', customText: null },
        { kind: 'custom', customText: 'Dungeon privada' },
      ],
      interestCategories: [{ kind: 'bondage', customText: null }],
      capturedAtUtc: '2026-12-05T18:00:00.000Z',
    };

    const section = buildProfileExportSection(dto, i18n);

    expect(section.title).toBe('Interests');
    expect(section.sheetName).toBe('Profile');
    expect(section.capturedAtLabel).toBe('Snapshot captured at');
    expect(section.capturedAtValue).toBeTruthy();
    expect(section.fields.some((f) => f.value === 'Luna')).toBe(false);
    expect(section.fields).toEqual([
      { label: 'Pain tolerance', value: 'Medium' },
      { label: 'Relationship types', value: 'Monogamy, DSN, 24/7 custom agreement' },
      { label: 'Locations', value: 'Private, Dungeon privada' },
      { label: 'Interests', value: 'Bondage' },
    ]);
  });

  it('should omit roles and theoretical/practical experience from the section', () => {
    // Cenário: Perfil do dono (GET /profile) com papéis e experiências preenchidos.
    // Objetivo: Garantir que esses campos não saem na prévia nem nos exports.
    // Arrange
    const dto: UserProfileDto = {
      id: 1,
      displayName: 'Luna',
      roles: ['top', 'rigger'],
      painTolerance: 'medium',
      theoreticalExperience: 'custom',
      theoreticalExperienceYears: 12,
      practicalExperience: '0_3',
      practicalExperienceYears: null,
      relationshipTypes: [],
      locations: [],
      interestCategories: [],
      accountKind: 'General',
      planTier: 'Free',
      createdAt: '2026-12-05T12:00:00.000Z',
      updatedAt: '2026-12-05T12:00:00.000Z',
    };

    // Act
    const section = buildProfileExportSection(dto, i18n);

    // Assert
    const labels = section.fields.map((field) => field.label);
    expect(labels).not.toContain('Roles');
    expect(labels).not.toContain('Theoretical experience');
    expect(labels).not.toContain('Practical experience');
    expect(JSON.stringify(section)).not.toContain('Top');
    expect(JSON.stringify(section)).not.toContain('0–3 years');
  });

  // Cenário: Perfil do dono carrega respostas padrão do checklist em memória.
  // Objetivo: Garantir que a seção de exportação do perfil nunca inclua os defaults e que o snapshot público não os declare.
  it('should never include checklist defaults in the profile export section', () => {
    const owner: UserProfileDto = {
      id: 1,
      displayName: 'Luna',
      roles: ['top'],
      painTolerance: 'medium',
      theoreticalExperience: '0_3',
      theoreticalExperienceYears: null,
      practicalExperience: '0_3',
      practicalExperienceYears: null,
      relationshipTypes: [],
      locations: [],
      interestCategories: [],
      accountKind: 'General',
      planTier: 'Free',
      createdAt: '2026-12-05T12:00:00.000Z',
      updatedAt: '2026-12-05T12:00:00.000Z',
      checklistDefaults: { question_x: { customText: 'Sensitive allergy text' } },
    };

    const section = buildProfileExportSection(owner, i18n);

    expect(JSON.stringify(section)).not.toContain('Sensitive allergy text');
    expect(section.fields.map((field) => field.label)).not.toContain('Checklist defaults');

    const publicDto: SharedProfilePublicDto = {
      displayName: 'Luna',
      painTolerance: 'medium',
      relationshipTypes: [],
      locations: [],
      interestCategories: [],
      capturedAtUtc: '2026-12-05T18:00:00.000Z',
      // @ts-expect-error SharedProfilePublicDto must not declare checklistDefaults.
      checklistDefaults: {},
    };
    const legacyPublicDto: SharedProfilePublicDto = {
      displayName: 'Luna',
      painTolerance: 'medium',
      relationshipTypes: [],
      locations: [],
      interestCategories: [],
      capturedAtUtc: '2026-12-05T18:00:00.000Z',
      // @ts-expect-error SharedProfilePublicDto must not declare roles (removed from the public contract).
      roles: ['top'],
    };
    expect(publicDto).toBeDefined();
    expect(legacyPublicDto).toBeDefined();
  });
});
