import { ItemResponseValue, SupportedLanguage } from './checklist-answer.model';
import { ChecklistVersionType } from './enums/checklist-version-type';
import { SharedProfilePublicDto } from './user-profile.model';

/** Destino do autosave: `local` (visitante) ou `online` (usuário autenticado). */
export type AutosavePersistenceMode = 'local' | 'online';

/** Versão do formato de respostas, lida do `formatVersion` do conteúdo: 1 = mapa plano pelo ID legado; 2 = envelope por UID (strings); 3 = envelope por UID (números). A API responde sempre em v3. */
export type AnswersFormatVersion = 1 | 2 | 3;

/** Situação de conclusão do checklist, aceita por nome ou por valor numérico. */
export type ChecklistCompletionStatus = 'InProgress' | 'Completed' | 0 | 1;

/** Checklist salvo na conta do usuário, com versão para concorrência otimista e dados de compartilhamento. */
export interface CloudChecklistDto {
  readonly id: number;
  readonly schemaVersion: string;
  /** Versão do checklist; ausente (resposta antiga) equivale a Mínima. */
  readonly versionType?: ChecklistVersionType;
  readonly language: SupportedLanguage;
  readonly answersJson: string;
  readonly clientUpdatedAtUtc: string;
  readonly version: number;
  readonly status: ChecklistCompletionStatus;
  readonly isComplete: boolean;
  readonly completedAtUtc: string | null;
  readonly isShareEnabled: boolean;
  readonly shareToken: string | null;
  readonly sharedAtUtc: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly shareLabel?: string | null;
  readonly shareExpiresAtUtc?: string | null;
  readonly canEditShareMetadata?: boolean;
  readonly shareIncludeProfile?: boolean;
  /** Indica se o link ativo permite que quem o abrir exporte ou imprima; ausente equivale a permitido (`true`). */
  readonly shareAllowPartnerExport?: boolean;
}

/** Corpo do salvamento do checklist; `expectedVersion` ativa a concorrência otimista. */
export interface UpsertCloudChecklistRequest {
  readonly schemaVersion: string;
  /** Versão do checklist; ausente (resposta antiga) equivale a Mínima. */
  readonly versionType?: ChecklistVersionType;
  readonly language: SupportedLanguage;
  readonly answersJson: string;
  readonly clientUpdatedAtUtc: string;
  readonly expectedVersion?: number | null;
}

/** Corpo da criação de um novo checklist; os campos são opcionais. */
export interface StartNewCloudChecklistRequest {
  readonly schemaVersion?: string;
  /** Versão do checklist; ausente (resposta antiga) equivale a Mínima. */
  readonly versionType?: ChecklistVersionType;
  readonly language?: SupportedLanguage;
}

/** Prazos predefinidos de expiração do link, em dias, ou `custom` para data própria. */
export type ChecklistShareExpiresPreset = 'none' | '1' | '7' | '30' | '60' | '90' | 'custom';

/** Corpo da geração ou regeneração do link de compartilhamento. */
export interface GenerateChecklistShareRequest {
  readonly regenerate?: boolean;
  /** Disponível só em plano pago; omitido ou `none` significa sem expiração. */
  readonly expiresPreset?: ChecklistShareExpiresPreset | null;
  /** Data UTC opcional de expiração deste link. */
  readonly expiresAtUtc?: string | null;
  readonly includeProfile?: boolean;
  /** Quando informado, define se quem abrir o link pode exportar ou imprimir. */
  readonly allowPartnerExport?: boolean;
}

/** Corpo da atualização de rótulo e expiração do link ativo. */
export interface UpdateChecklistShareMetadataRequest {
  readonly label?: string | null;
  readonly expiresPreset?: ChecklistShareExpiresPreset | null;
  readonly expiresAtUtc?: string | null;
}

/** Dados do link de compartilhamento do checklist. */
export interface ChecklistShareDto {
  readonly shareToken: string;
  readonly isShareEnabled: boolean;
  readonly sharedAtUtc: string;
  readonly status: ChecklistCompletionStatus;
  readonly label: string;
  readonly expiresAtUtc: string | null;
  readonly canEditShareMetadata: boolean;
  readonly includeProfile?: boolean;
  /** Indica se quem abrir o link pode exportar ou imprimir; ausente equivale a permitido (`true`). */
  readonly allowPartnerExport?: boolean;
}

/** Checklist compartilhado visto publicamente, sem dados pessoais. */
export interface SharedChecklistPublicDto {
  readonly schemaVersion: string;
  /** Versão do checklist; ausente (resposta antiga) equivale a Mínima. */
  readonly versionType?: ChecklistVersionType;
  readonly language: SupportedLanguage;
  readonly answersJson: string;
  readonly completedAtUtc: string | null;
  readonly updatedAt: string;
  /** Nick ou login público do dono do checklist; nunca o e-mail. */
  readonly owner: string;
  /** Resumo opcional dos interesses do perfil, sem dados pessoais, anexado pelo dono. */
  readonly profile?: SharedProfilePublicDto | null;
  /** Data UTC opcional de expiração do link de compartilhamento. */
  readonly expiresAtUtc?: string | null;
  /** Indica se quem abrir o link pode exportar ou imprimir; ausente equivale a permitido (`true`). */
  readonly allowPartnerExport?: boolean;
}

/** Respostas restauradas de uma fonte persistida, com idioma, data e versão. */
export interface RestoredChecklistPayload {
  readonly schemaVersion: string;
  /** Versão do checklist; ausente (resposta antiga) equivale a Mínima. */
  readonly versionType?: ChecklistVersionType;
  readonly language: SupportedLanguage;
  readonly answers: Readonly<Record<string, ItemResponseValue>>;
  readonly savedAt: string;
  readonly version: number;
}
