import { inject, Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { I18nService } from '../i18n.service';
import {
  QuestionTextParams,
  QuestionTextProvider,
  QuestionTextProviderKind,
} from './question-text-provider.contract';

/**
 * Provider de textos do catálogo baseado nos bundles `assets/i18n/questions/**`.
 * Usa o `I18nService`, que mantém o ngx-translate encapsulado.
 */
@Injectable({ providedIn: 'root' })
export class I18nQuestionTextProvider implements QuestionTextProvider {
  private readonly i18n = inject(I18nService);

  /** Identifica este provider como o baseado em i18n. */
  readonly kind: QuestionTextProviderKind = 'i18n';

  /** Valor numérico da chave no idioma pedido, sem fallback para outro idioma; `null` quando ausente. */
  resolveNumberSync(textKey: string, language: string): number | null {
    return this.i18n.translateNumberKey(textKey, language);
  }

  /** Versão assíncrona de `resolveSync`, que emite o mesmo valor imediatamente. */
  resolveSync(textKey: string, language: string, params?: QuestionTextParams): string | null {
    return this.i18n.translateKey(textKey, params, language);
  }

  resolve(
    textKey: string,
    language: string,
    params?: QuestionTextParams,
  ): Observable<string | null> {
    return of(this.resolveSync(textKey, language, params));
  }
}
