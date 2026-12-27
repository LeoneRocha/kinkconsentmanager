import { inject, Injectable } from '@angular/core';
import {
  ChecklistDraft,
  ChecklistVersionType,
  DRAFT_FORMAT_VERSION,
  DraftAnswerEntry,
  DraftValidationResult,
  ExportResult,
  ItemResponseValue,
} from '../../../core/models';
import { AnswerKeyResolver, parseAndValidateDraftContent } from '../../../core/services';
import { FileDownloadService } from './file-download.service';

/** Cópia rasa de `source` sem as chaves informadas; o original não é alterado. */
function omit<T extends object, K extends keyof T>(source: T, keys: readonly K[]): Omit<T, K> {
  const copy: { -readonly [P in keyof T]?: T[P] } = { ...source };
  for (const key of keys) {
    delete copy[key];
  }
  return copy as Omit<T, K>;
}

/** Exporta e valida rascunhos JSON portáteis do checklist para backup e restauração. */
@Injectable({ providedIn: 'root' })
export class JsonDraftService {
  private readonly fileDownload = inject(FileDownloadService);
  private readonly answerKeys = inject(AnswerKeyResolver);

  /** Serializa o rascunho e baixa como arquivo JSON formatado, retornando o resultado da exportação. */
  exportDraft(draft: ChecklistDraft, filename?: string): ExportResult {
    const resolvedFilename = this.resolveFilename(filename);

    try {
      const json = JSON.stringify(this.toPortableDraft(draft), null, 2);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const delivery = this.fileDownload.downloadBlob(blob, resolvedFilename);

      return {
        format: 'json',
        filename: resolvedFilename,
        success: true,
        ...(delivery && { delivery }),
      };
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unexpected error during JSON draft export.';
      return {
        format: 'json',
        filename: resolvedFilename,
        success: false,
        errorMessage,
      };
    }
  }

  /** Lê o texto JSON e valida a estrutura e a compatibilidade da versão principal do schema. */
  parseAndValidateDraft(rawContent: string, expectedSchemaVersion: string): DraftValidationResult {
    return parseAndValidateDraftContent(rawContent, expectedSchemaVersion);
  }

  /** Monta o rascunho no formato 3 (enumeradores numéricos, sem os valores brutos não mapeados); chaves que o catálogo não resolve saem apenas com os dados legados, sem inventar UIDs. */
  private toPortableDraft(draft: ChecklistDraft): ChecklistDraft {
    const answers: Record<string, DraftAnswerEntry> = {};
    for (const [key, response] of Object.entries(draft.answers)) {
      answers[key] = this.withUids(key, this.withoutRawValues(response));
    }

    return {
      formatVersion: DRAFT_FORMAT_VERSION,
      schemaVersion: draft.schemaVersion,
      exportedAt: draft.exportedAt,
      language: draft.language,
      versionType: draft.versionType ?? ChecklistVersionType.Minimal,
      answers,
    };
  }

  /** Remove os campos `raw*` (valores não mapeados), que nunca entram no rascunho exportado. */
  private withoutRawValues(response: ItemResponseValue): ItemResponseValue {
    return omit(response, [
      'rawPrimaryScale',
      'rawSecondaryScale',
      'rawOrigin',
      'rawReviewStatus',
      'rawOptOut',
    ] as const);
  }

  /** Enriquece a resposta com os UIDs da pergunta e das opções selecionadas, quando o catálogo os resolve. */
  private withUids(key: string, response: ItemResponseValue): DraftAnswerEntry {
    const item = this.answerKeys.itemByKey(key);
    if (!item) {
      return { ...response };
    }

    const { selectedOption, selectedOptions } = response;
    const selectedOptionUid = selectedOption
      ? this.answerKeys.optionUid(item.questionUid, selectedOption)
      : null;
    const optionUids = selectedOptions?.map((option) =>
      this.answerKeys.optionUid(item.questionUid, option),
    );

    return {
      questionUid: item.questionUid,
      legacyId: item.id,
      ...response,
      ...(selectedOptions ? { selectedOptions: [...selectedOptions] } : {}),
      ...(selectedOptionUid ? { selectedOptionUid } : {}),
      ...(optionUids?.some((uid) => uid !== null) ? { selectedOptionUids: optionUids } : {}),
    };
  }

  /** Normaliza o nome do arquivo com extensão `.json`, ou gera um nome padrão com a data. */
  private resolveFilename(filename?: string): string {
    const trimmed = filename?.trim();
    if (trimmed && trimmed.length > 0) {
      return trimmed.toLowerCase().endsWith('.json') ? trimmed : `${trimmed}.json`;
    }
    const dateStamp = new Date().toISOString().slice(0, 10);
    return `kink-consent-draft-${dateStamp}.json`;
  }
}
