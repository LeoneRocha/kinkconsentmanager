import {
  faBug,
  faCircleExclamation,
  faCircleQuestion,
  faEllipsis,
  faHandshake,
  faKey,
  faLifeRing,
  faLightbulb,
  faShieldHalved,
  faTriangleExclamation,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import { ContactSupportCategory } from './contact-support-category.enum';

/** Metadados de apresentação de uma categoria de suporte. */
export interface ContactSupportCategoryMeta {
  readonly value: ContactSupportCategory;
  readonly labelKey: string;
  readonly descriptionKey: string;
  readonly icon: IconDefinition;
}

/** Catálogo ordenado das 10 categorias de suporte exibidas no seletor. */
export const CONTACT_SUPPORT_CATEGORIES: readonly ContactSupportCategoryMeta[] = [
  {
    value: ContactSupportCategory.Suggestion,
    labelKey: 'contactCategorySuggestionLabel',
    descriptionKey: 'contactCategorySuggestionDesc',
    icon: faLightbulb,
  },
  {
    value: ContactSupportCategory.Complaint,
    labelKey: 'contactCategoryComplaintLabel',
    descriptionKey: 'contactCategoryComplaintDesc',
    icon: faCircleExclamation,
  },
  {
    value: ContactSupportCategory.Help,
    labelKey: 'contactCategoryHelpLabel',
    descriptionKey: 'contactCategoryHelpDesc',
    icon: faLifeRing,
  },
  {
    value: ContactSupportCategory.UsageQuestion,
    labelKey: 'contactCategoryUsageQuestionLabel',
    descriptionKey: 'contactCategoryUsageQuestionDesc',
    icon: faCircleQuestion,
  },
  {
    value: ContactSupportCategory.TechnicalBug,
    labelKey: 'contactCategoryTechnicalBugLabel',
    descriptionKey: 'contactCategoryTechnicalBugDesc',
    icon: faBug,
  },
  {
    value: ContactSupportCategory.AccountAccess,
    labelKey: 'contactCategoryAccountAccessLabel',
    descriptionKey: 'contactCategoryAccountAccessDesc',
    icon: faKey,
  },
  {
    value: ContactSupportCategory.PrivacyLgpd,
    labelKey: 'contactCategoryPrivacyLgpdLabel',
    descriptionKey: 'contactCategoryPrivacyLgpdDesc',
    icon: faShieldHalved,
  },
  {
    value: ContactSupportCategory.SecurityAbuse,
    labelKey: 'contactCategorySecurityAbuseLabel',
    descriptionKey: 'contactCategorySecurityAbuseDesc',
    icon: faTriangleExclamation,
  },
  {
    value: ContactSupportCategory.PartnershipPress,
    labelKey: 'contactCategoryPartnershipPressLabel',
    descriptionKey: 'contactCategoryPartnershipPressDesc',
    icon: faHandshake,
  },
  {
    value: ContactSupportCategory.Other,
    labelKey: 'contactCategoryOtherLabel',
    descriptionKey: 'contactCategoryOtherDesc',
    icon: faEllipsis,
  },
];
