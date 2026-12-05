import { ItemResponseValue, SupportedLanguage } from './checklist-answer.model';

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

export interface GenerateChecklistShareRequest {
  readonly regenerate?: boolean;
}

export interface ChecklistShareDto {
  readonly shareToken: string;
  readonly isShareEnabled: boolean;
  readonly sharedAtUtc: string;
  readonly status: ChecklistCompletionStatus;
}

export interface SharedChecklistPublicDto {
  readonly schemaVersion: string;
  readonly language: SupportedLanguage;
  readonly answersJson: string;
  readonly completedAtUtc: string | null;
  readonly updatedAt: string;
  /** Public nick/login of the checklist owner (never email). */
  readonly owner: string;
}

export interface RestoredChecklistPayload {
  readonly schemaVersion: string;
  readonly language: SupportedLanguage;
  readonly answers: Readonly<Record<string, ItemResponseValue>>;
  readonly savedAt: string;
  readonly version: number;
}
