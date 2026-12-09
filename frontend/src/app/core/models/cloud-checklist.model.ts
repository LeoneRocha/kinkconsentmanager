import { ItemResponseValue, SupportedLanguage } from './checklist-answer.model';
import { SharedProfilePublicDto } from './user-profile.model';

export type AutosavePersistenceMode = 'local' | 'online';

export type ChecklistCompletionStatus = 'InProgress' | 'Completed' | 0 | 1;

export interface CloudChecklistDto {
  readonly id: number;
  readonly schemaVersion: string;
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
}

export interface UpsertCloudChecklistRequest {
  readonly schemaVersion: string;
  readonly language: SupportedLanguage;
  readonly answersJson: string;
  readonly clientUpdatedAtUtc: string;
  readonly expectedVersion?: number | null;
}

export interface StartNewCloudChecklistRequest {
  readonly schemaVersion?: string;
  readonly language?: SupportedLanguage;
}

export type ChecklistShareExpiresPreset = 'none' | '1' | '7' | '30' | '60' | '90' | 'custom';

export interface GenerateChecklistShareRequest {
  readonly regenerate?: boolean;
  /** Paid only; omit or `none` = no expiration (default for free and paid). */
  readonly expiresPreset?: ChecklistShareExpiresPreset | null;
  readonly expiresAtUtc?: string | null;
  readonly includeProfile?: boolean;
}

export interface UpdateChecklistShareMetadataRequest {
  readonly label?: string | null;
  readonly expiresPreset?: ChecklistShareExpiresPreset | null;
  readonly expiresAtUtc?: string | null;
}

export interface ChecklistShareDto {
  readonly shareToken: string;
  readonly isShareEnabled: boolean;
  readonly sharedAtUtc: string;
  readonly status: ChecklistCompletionStatus;
  readonly label: string;
  readonly expiresAtUtc: string | null;
  readonly canEditShareMetadata: boolean;
  readonly includeProfile?: boolean;
}

export interface SharedChecklistPublicDto {
  readonly schemaVersion: string;
  readonly language: SupportedLanguage;
  readonly answersJson: string;
  readonly completedAtUtc: string | null;
  readonly updatedAt: string;
  /** Public nick/login of the checklist owner (never email). */
  readonly owner: string;
  /** Optional Zero-PII profile interests snapshot attached by the owner. */
  readonly profile?: SharedProfilePublicDto | null;
  /** Optional UTC expiration timestamp for this share link. */
  readonly expiresAtUtc?: string | null;
}

export interface RestoredChecklistPayload {
  readonly schemaVersion: string;
  readonly language: SupportedLanguage;
  readonly answers: Readonly<Record<string, ItemResponseValue>>;
  readonly savedAt: string;
  readonly version: number;
}
