/**
 * Categorias de suporte do formulário de contato (wire JSON snake_case).
 * Deve permanecer sincronizado com `ContactSupportCategory.cs` no backend.
 */
export enum ContactSupportCategory {
  Suggestion = 'suggestion',
  Complaint = 'complaint',
  Help = 'help',
  UsageQuestion = 'usage_question',
  TechnicalBug = 'technical_bug',
  AccountAccess = 'account_access',
  PrivacyLgpd = 'privacy_lgpd',
  SecurityAbuse = 'security_abuse',
  PartnershipPress = 'partnership_press',
  Other = 'other',
}
