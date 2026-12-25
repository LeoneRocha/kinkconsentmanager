import { ItemResponseValue, SupportedLanguage } from '../models';

/** Partes do preenchimento que, quando mudam, precisam ser gravadas. */
export interface ChecklistFingerprintParts {
  readonly answers: Readonly<Record<string, ItemResponseValue>>;
  readonly viewMode: string;
  readonly activeCategoryIndex: number;
  readonly activeGroupUid: string | null;
  readonly language: SupportedLanguage;
}

/** Impressão digital do preenchimento: serializa respostas, navegação e idioma numa ordem fixa. */
export function checklistFingerprint(parts: ChecklistFingerprintParts): string {
  return JSON.stringify({
    answers: parts.answers,
    viewMode: parts.viewMode,
    activeCategoryIndex: parts.activeCategoryIndex,
    activeGroupUid: parts.activeGroupUid,
    language: parts.language,
  });
}
