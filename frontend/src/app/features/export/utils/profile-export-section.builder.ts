import {
  ProfileExperienceLevelId,
  ResolvedProfileExportField,
  ResolvedProfileExportSection,
  SharedProfilePublicDto,
  UserProfileDto,
} from '../../../core/models';
import { I18nService } from '../../../core/services';

type ProfileLike = UserProfileDto | SharedProfilePublicDto;

function formatExperience(
  level: ProfileExperienceLevelId,
  years: number | null,
  i18n: I18nService,
): string {
  const baseLabel = i18n.translateProfile(`experienceLevels.${level}`);
  if (level === 'custom' && years !== null && years !== undefined) {
    return `${baseLabel}: ${years}`;
  }
  return baseLabel;
}

function formatKindList<TKind extends string>(
  items: ReadonlyArray<{ readonly kind: TKind; readonly customText: string | null }>,
  catalog: 'relationshipTypes' | 'locations' | 'interestCategories',
  i18n: I18nService,
  fallback: string,
): string {
  if (!items || items.length === 0) {
    return fallback;
  }

  const formatted = items.map((item) => {
    const label = i18n.translateProfile(`${catalog}.${item.kind}`);
    const custom = item.kind === 'custom' ? item.customText?.trim() : '';
    return custom ? `${label}: ${custom}` : label;
  });

  return formatted.join(', ');
}

function formatCapturedAt(
  capturedAtUtc: string | undefined,
  i18n: I18nService,
): string | undefined {
  if (!capturedAtUtc) {
    return undefined;
  }

  const date = new Date(capturedAtUtc);
  if (Number.isNaN(date.getTime())) {
    return capturedAtUtc;
  }

  try {
    return new Intl.DateTimeFormat(i18n.currentLang(), {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 16).replace('T', ' ');
  }
}

/**
 * Constrói a seção localizada e Zero-PII de interesses do perfil para preview e exports
 * (PDF, PNG, XLSX, CSV e Impressão) reutilizando os catálogos `profile.*` e `participantRoles`.
 */
export function buildProfileExportSection(
  profile: ProfileLike,
  i18n: I18nService,
): ResolvedProfileExportSection {
  const notInformed = i18n.translateUi('exportProfileNotInformed');
  const rolesText =
    profile.roles.length > 0
      ? profile.roles.map((roleId) => i18n.getParticipantRoleLabel(roleId)).join(', ')
      : notInformed;

  const fields: ResolvedProfileExportField[] = [
    {
      label: i18n.translateProfile('displayNameLabel'),
      value: profile.displayName.trim() || notInformed,
    },
    {
      label: i18n.translateProfile('rolesLabel'),
      value: rolesText,
    },
    {
      label: i18n.translateProfile('painToleranceLabel'),
      value: i18n.translateProfile(`painTolerance.${profile.painTolerance}`),
    },
    {
      label: i18n.translateProfile('theoreticalExperienceLabel'),
      value: formatExperience(
        profile.theoreticalExperience,
        profile.theoreticalExperienceYears,
        i18n,
      ),
    },
    {
      label: i18n.translateProfile('practicalExperienceLabel'),
      value: formatExperience(profile.practicalExperience, profile.practicalExperienceYears, i18n),
    },
    {
      label: i18n.translateProfile('relationshipTypesLabel'),
      value: formatKindList(profile.relationshipTypes, 'relationshipTypes', i18n, notInformed),
    },
    {
      label: i18n.translateProfile('locationsLabel'),
      value: formatKindList(profile.locations, 'locations', i18n, notInformed),
    },
    {
      label: i18n.translateProfile('interestCategoriesLabel'),
      value: formatKindList(profile.interestCategories, 'interestCategories', i18n, notInformed),
    },
  ];

  const capturedAtUtc = 'capturedAtUtc' in profile ? profile.capturedAtUtc : undefined;
  const capturedAtValue = formatCapturedAt(capturedAtUtc, i18n);

  return {
    title: i18n.translateUi('exportProfileSectionTitle'),
    sheetName: i18n.translateUi('exportProfileSheetName'),
    fieldHeader: i18n.translateUi('exportProfileFieldHeader'),
    valueHeader: i18n.translateUi('exportProfileValueHeader'),
    ...(capturedAtValue
      ? {
          capturedAtLabel: i18n.translateUi('exportProfileCapturedAtLabel'),
          capturedAtValue,
        }
      : {}),
    fields,
  };
}
