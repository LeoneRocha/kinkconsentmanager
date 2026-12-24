import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { take } from 'rxjs';
import { ChecklistVersionType } from '../../../../core/models/enums';
import { CHECKLIST_CATALOG_DEFAULT_REQUEST } from '../../../../core/repositories';
import {
  ChecklistSchema,
  ItemDefinition,
  ItemResponseValue,
  ProfileChecklistDefaults,
  ResolvedRolePairLabels,
  ScaleOption,
} from '../../../../core/models';
import {
  AccessibilityService,
  ChecklistCatalogService,
  I18nService,
  QuestionTextService,
  SchemaKeyLookup,
} from '../../../../core/services';
import { buildCatalogRequestForVersion } from '../../../../core/utils/checklist-version.helper';
import {
  resolveQuestionSortMode,
  sortItemsForLanguage,
} from '../../../../core/utils/question-order.helpers';
import { DynamicQuestionItemComponent } from '../../../../shared/components';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import {
  answersToDefaults,
  ChecklistDefaultsDraft,
  defaultsToAnswers,
} from '../../utils/profile-checklist-defaults.helpers';

/** Linha renderizada: pergunta elegível com textos já resolvidos pelo `QuestionTextService`. */
interface ChecklistDefaultsRow {
  readonly item: ItemDefinition;
  readonly label: string;
  readonly tooltip: string;
  readonly optionLabels: Readonly<Record<string, string>>;
  readonly answer: ItemResponseValue | undefined;
}

/** Lista de escalas vazia: as perguntas elegíveis do perfil não usam matriz de escala. */
const NO_SCALES: readonly ScaleOption[] = [];
/** Mapa de rótulos de escala vazio, pelo mesmo motivo de `NO_SCALES`. */
const NO_LABELS: Readonly<Record<string, string>> = {};
/** Rótulos de papéis vazios, pelo mesmo motivo de `NO_SCALES`. */
const NO_ROLE_LABELS: ResolvedRolePairLabels = { primary: '' };

/**
 * Painel "Respostas padrão do checklist" do perfil (`/profile`).
 *
 * Renderiza só as perguntas `profileEligible` do catálogo da edição Completa (que contém as da Mínima), na ordem do
 * catálogo, reutilizando o `DynamicQuestionItemComponent`. O catálogo é carregado sem ativá-lo, então a edição ativa do
 * usuário não muda. O estado interno usa o ID legado (contrato do componente de pergunta); a conversão de/para UIDs do
 * payload é feita pelo `SchemaKeyLookup` do catálogo carregado. As respostas ficam só em memória
 * e nunca são logadas nem persistidas fora do perfil. Só os valores padrão do perfil (`ChecklistDefaults`)
 * ficam fora do link compartilhado; as respostas do checklist, inclusive as pré-preenchidas, aparecem no link.
 */
@Component({
  selector: 'app-checklist-defaults-panel',
  imports: [DynamicQuestionItemComponent, SchemaTranslatePipe],
  templateUrl: './checklist-defaults-panel.component.html',
  styleUrl: './checklist-defaults-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChecklistDefaultsPanelComponent {
  private readonly catalog = inject(ChecklistCatalogService);
  private readonly catalogRequest = inject(CHECKLIST_CATALOG_DEFAULT_REQUEST);
  private readonly questionText = inject(QuestionTextService);
  private readonly i18n = inject(I18nService);
  private readonly accessibility = inject(AccessibilityService);
  private readonly destroyRef = inject(DestroyRef);

  /** Respostas padrão salvas no perfil (baseline, em UIDs). */
  readonly defaults = input<ProfileChecklistDefaults | null | undefined>(null);

  /** Emitido a cada edição do usuário, com o conjunto completo em UIDs (`{}` ao limpar). */
  readonly defaultsChange = output<ChecklistDefaultsDraft>();

  /** Escalas repassadas ao componente de pergunta (sempre vazias). */
  protected readonly scales = NO_SCALES;
  /** Rótulos de escala repassados ao componente de pergunta (sempre vazios). */
  protected readonly scaleLabels = NO_LABELS;
  /** Rótulos de papéis repassados ao componente de pergunta (sempre vazios). */
  protected readonly roleLabels = NO_ROLE_LABELS;

  /** Schema do catálogo carregado; `null` até a carga terminar. */
  private readonly schema = signal<ChecklistSchema | null>(null);
  /** Consulta de chaves sobre o catálogo carregado aqui, independente do catálogo ativo. */
  private readonly resolver = computed(() => new SchemaKeyLookup(this.schema()));
  /** Indica se o catálogo ainda está sendo carregado. */
  protected readonly isLoading = signal(true);

  /** Perguntas `profileEligible` do catálogo: grupos na ordem do catálogo e, dentro deles, a ordem da edição. */
  protected readonly eligibleItems = computed<readonly ItemDefinition[]>(() => {
    const schema = this.schema();
    if (!schema) {
      return [];
    }
    const mode = resolveQuestionSortMode(schema);
    return schema.groups.flatMap((group) => {
      const eligible = group.items.filter((item) => item.profileEligible);
      return sortItemsForLanguage(eligible, mode, this.questionText.orderingContext(eligible));
    });
  });

  /** Estado interno chaveado pelo ID legado; reinicia a partir do baseline sempre que ele muda. */
  protected readonly answers = linkedSignal<
    { defaults: ProfileChecklistDefaults | null | undefined; schema: ChecklistSchema | null },
    Record<string, ItemResponseValue>
  >({
    source: () => ({ defaults: this.defaults(), schema: this.schema() }),
    computation: ({ defaults, schema }) =>
      schema ? defaultsToAnswers(defaults, this.resolver()) : {},
  });

  /** Linhas renderizadas, com rótulos, ajuda, opções traduzidas e resposta atual. */
  protected readonly rows = computed<readonly ChecklistDefaultsRow[]>(() => {
    const answers = this.answers();
    return this.eligibleItems().map((item) => ({
      item,
      label: this.questionText.questionLabel(item),
      tooltip: this.questionText.questionHelp(item),
      optionLabels: this.buildOptionLabels(item),
      answer: answers[item.id],
    }));
  });

  /** Rótulo da opção "outro". */
  protected readonly otherLabel = computed<string>(() => {
    this.i18n.currentLang();
    return this.i18n.translateUi('otherOptionLabel');
  });

  /** Placeholder do campo de texto da opção "outro". */
  protected readonly otherPlaceholder = computed<string>(() => {
    this.i18n.currentLang();
    return this.i18n.translateUi('otherOptionPlaceholder');
  });

  /** Rótulo acessível do botão de leitura em voz alta. */
  protected readonly readAloudLabel = computed<string>(() => {
    this.i18n.currentLang();
    return this.i18n.translateUi('accessibilityReadAloudItem');
  });

  /** Indica se existe alguma resposta padrão (inclusive um "outro" ainda sem texto). */
  protected readonly hasAnyAnswer = computed<boolean>(() => {
    const draft = answersToDefaults(this.answers(), this.eligibleItems(), this.resolver());
    return Object.keys(draft.defaults).length > 0 || draft.hasIncompleteOther;
  });

  /** Carrega o catálogo da Completa sem ativá-lo; em caso de falha, o painel permanece vazio. */
  constructor() {
    this.catalog
      .load(buildCatalogRequestForVersion(this.catalogRequest, ChecklistVersionType.Complete))
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (schema) => {
          this.schema.set(schema);
          this.isLoading.set(false);
        },
        error: () => {
          // Sem catálogo não há o que editar; o painel cai no estado vazio (sem log de dados).
          this.isLoading.set(false);
        },
      });
  }

  /** Aplica o patch à resposta do item e emite o rascunho atualizado. */
  protected onAnswerChange(item: ItemDefinition, patch: Partial<ItemResponseValue>): void {
    this.answers.update((current) => ({
      ...current,
      [item.id]: { ...current[item.id], ...patch },
    }));
    this.emitDraft();
  }

  /** Limpa todas as respostas padrão e emite o conjunto vazio. */
  protected onClear(): void {
    this.answers.set({});
    this.defaultsChange.emit({ defaults: {}, hasIncompleteOther: false });
  }

  /** Lê em voz alta o rótulo e a ajuda da pergunta. */
  protected onReadAloud(row: ChecklistDefaultsRow): void {
    const parts = [row.label, row.tooltip].filter((part) => part.trim().length > 0);
    this.accessibility.speak(parts.join('. '), { force: true });
  }

  /** Converte o estado interno em UIDs e emite o rascunho das respostas padrão. */
  private emitDraft(): void {
    this.defaultsChange.emit(
      answersToDefaults(this.answers(), this.eligibleItems(), this.resolver()),
    );
  }

  /** Monta o mapa de rótulos traduzidos das opções, indexado por `id` e por valor. */
  private buildOptionLabels(item: ItemDefinition): Readonly<Record<string, string>> {
    const labels: Record<string, string> = {};
    for (const option of item.options ?? []) {
      const label = this.questionText.optionLabel(option);
      labels[option.id] = label;
      labels[option.value] = label;
    }
    return labels;
  }
}
