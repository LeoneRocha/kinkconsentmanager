import { inject, Pipe, PipeTransform } from '@angular/core';
import { ChecklistCatalogService } from '../../core/services/checklist-catalog.service';
import { I18nService } from '../../core/services/i18n.service';
import { QuestionTextService } from '../../core/services/question-text.service';

/** Categorias de tradução suportadas pelo pipe. */
export type SchemaTranslationCategory =
  'ui' | 'profile' | 'scale' | 'groupTitle' | 'groupDesc' | 'itemLabel' | 'itemTooltip' | 'option';

/** Pipe impuro e reativo que resolve traduções de UI e do schema a partir dos signals do `I18nService`. */
@Pipe({
  name: 'schemaTranslate',
  standalone: true,
  pure: false,
})
export class SchemaTranslatePipe implements PipeTransform {
  private readonly i18nService = inject(I18nService);
  private readonly questionText = inject(QuestionTextService);
  private readonly catalog = inject(ChecklistCatalogService);

  /** Traduz o `id` conforme a categoria; retorna texto vazio quando o `id` é vazio. */
  transform(
    id: string,
    category: SchemaTranslationCategory,
    params?: Record<string, string | number>,
  ): string {
    // Inscreve os consumidores do template nas trocas de idioma em OnPush/zoneless.
    this.i18nService.currentLang();

    if (!id) {
      return '';
    }

    switch (category) {
      case 'ui':
        return this.i18nService.translateUi(id, params);
      case 'profile':
        return this.i18nService.translateProfile(id, params);
      case 'scale':
        return this.i18nService.getScaleLabel(id, this.catalog.current());
      case 'groupTitle':
        return this.questionText.groupTitle(this.resolveGroupKey(id));
      case 'groupDesc':
        return this.questionText.groupDescription(this.resolveGroupKey(id));
      case 'itemLabel':
        return this.questionText.questionLabel(this.resolveItemKey(id));
      case 'itemTooltip':
        return this.questionText.questionHelp(this.resolveItemKey(id));
      case 'option':
        return this.questionText.optionLabel(this.resolveOptionKey(id));
    }
  }

  /** Resolve a `languageStringKey` do grupo por ID legado ou UID; sem catálogo, usa o próprio ID. */
  private resolveGroupKey(id: string): string {
    return this.catalog.keyIndex()?.groups.get(id) ?? id;
  }

  /** Resolve a `languageStringKey` da pergunta por ID legado ou UID; sem catálogo, usa o próprio ID. */
  private resolveItemKey(id: string): string {
    return this.catalog.keyIndex()?.items.get(id) ?? id;
  }

  /** Resolve a `languageStringKey` da opção por ID legado ou UID; sem catálogo, usa o próprio ID. */
  private resolveOptionKey(id: string): string {
    return this.catalog.keyIndex()?.options.get(id) ?? id;
  }
}
