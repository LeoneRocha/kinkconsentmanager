import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { faCheck, faChevronDown } from '@fortawesome/free-solid-svg-icons';
import { I18nService } from '../../../core/services/i18n.service';
import { AppIconComponent } from '../app-icon';
import { SchemaTranslatePipe } from '../../pipes/schema-translate.pipe';
import {
  CONTACT_SUPPORT_CATEGORIES,
  type ContactSupportCategoryMeta,
} from './contact-support-category.catalog';
import { ContactSupportCategory } from './contact-support-category.enum';

let nextInstanceId = 0;

// Sem acentos, caixa e espaços nas pontas, para "duvida" achar "Dúvida".
function toSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

/**
 * Seletor reutilizável de categoria de suporte: campo que abre uma lista com busca
 * (padrão ARIA combobox + listbox). Navegar pelas opções não escolhe.
 */
@Component({
  selector: 'app-contact-category-select',
  imports: [AppIconComponent, SchemaTranslatePipe],
  templateUrl: './contact-category-select.component.html',
  styleUrl: './contact-category-select.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(focusout)': 'onFocusOut($event)',
  },
})
export class ContactCategorySelectComponent {
  private readonly i18n = inject(I18nService);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly selectedCategory = input<ContactSupportCategory | null>(null);
  readonly excludedCategories = input<readonly ContactSupportCategory[]>([]);
  readonly disabled = input<boolean>(false);
  readonly errorId = input<string | null>(null);
  readonly groupLabelId = input<string | null>(null);
  readonly required = input<boolean>(false);

  readonly categoryChange = output<ContactSupportCategory>();

  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');

  protected readonly icons = { check: faCheck, chevron: faChevronDown } as const;

  private readonly idPrefix = `contact-category-select-${nextInstanceId++}`;
  protected readonly fallbackLabelId = `${this.idPrefix}-label`;
  protected readonly valueId = `${this.idPrefix}-value`;
  protected readonly listboxId = `${this.idPrefix}-listbox`;

  // Desabilitar fecha o painel, e reabilitar não o reabre.
  protected readonly isOpen = linkedSignal({ source: this.disabled, computation: () => false });
  protected readonly query = signal('');
  protected readonly activeIndex = signal(0);

  protected readonly availableCategories = computed<readonly ContactSupportCategoryMeta[]>(() => {
    const excluded = new Set(this.excludedCategories());
    return CONTACT_SUPPORT_CATEGORIES.filter((item) => !excluded.has(item.value));
  });

  protected readonly filteredCategories = computed<readonly ContactSupportCategoryMeta[]>(() => {
    const term = toSearchText(this.query());
    const items = this.availableCategories();
    if (!term) {
      return items;
    }
    this.i18n.currentLang();
    return items.filter((item) =>
      [item.labelKey, item.descriptionKey].some((key) =>
        toSearchText(this.i18n.translateUi(key)).includes(term),
      ),
    );
  });

  protected readonly selectedMeta = computed<ContactSupportCategoryMeta | null>(
    () => CONTACT_SUPPORT_CATEGORIES.find((item) => item.value === this.selectedCategory()) ?? null,
  );

  protected readonly activeOptionId = computed<string | null>(() => {
    const item = this.filteredCategories()[this.activeIndex()];
    return item ? this.optionId(item.value) : null;
  });

  focus(): void {
    this.trigger().nativeElement.focus();
  }

  protected optionId(value: ContactSupportCategory): string {
    return `${this.idPrefix}-option-${value}`;
  }

  protected onTriggerClick(): void {
    if (this.isOpen()) {
      this.close();
    } else {
      this.open();
    }
  }

  protected onTriggerKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      this.open();
    } else if (event.key === 'Escape' && this.isOpen()) {
      this.closeFromKeyboard(event);
    }
  }

  protected onPanelKeydown(event: KeyboardEvent): void {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.moveActive(1);
        return;
      case 'ArrowUp':
        event.preventDefault();
        this.moveActive(-1);
        return;
      case 'Enter': {
        // Sempre consumido: o campo de busca fica dentro do formulário da página.
        event.preventDefault();
        event.stopPropagation();
        const item = this.filteredCategories()[this.activeIndex()];
        if (item && !event.isComposing) {
          this.choose(item.value);
        }
        return;
      }
      case 'Escape':
        this.closeFromKeyboard(event);
        return;
      case 'Tab':
        // Sem `preventDefault`: o foco segue para o próximo campo.
        this.close();
        return;
    }
  }

  protected onSearchInput(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
    this.activeIndex.set(0);
  }

  protected choose(value: ContactSupportCategory): void {
    if (this.disabled()) {
      return;
    }
    this.categoryChange.emit(value);
    this.close();
    this.focus();
  }

  protected onDocumentClick(event: Event): void {
    if (this.isOpen() && !event.composedPath().includes(this.host.nativeElement)) {
      this.close();
    }
  }

  protected onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget;
    // Sem destino (clique em área não focável) quem decide é o clique fora.
    if (next instanceof Node && !this.host.nativeElement.contains(next)) {
      this.close();
    }
  }

  private open(): void {
    if (this.disabled() || this.isOpen()) {
      return;
    }
    this.query.set('');
    const selected = this.availableCategories().findIndex(
      (item) => item.value === this.selectedCategory(),
    );
    this.activeIndex.set(Math.max(0, selected));
    this.isOpen.set(true);
    afterNextRender(
      () => {
        this.searchInput()?.nativeElement.focus({ preventScroll: true });
        this.panel()?.nativeElement.scrollIntoView?.({ block: 'nearest' });
        this.revealActiveOption();
      },
      { injector: this.injector },
    );
  }

  private close(): void {
    this.isOpen.set(false);
  }

  private closeFromKeyboard(event: KeyboardEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.close();
    this.focus();
  }

  private moveActive(step: 1 | -1): void {
    const count = this.filteredCategories().length;
    if (count === 0) {
      return;
    }
    this.activeIndex.update((index) => (index + step + count) % count);
    this.revealActiveOption();
  }

  private revealActiveOption(): void {
    const id = this.activeOptionId();
    if (id) {
      this.host.nativeElement.querySelector(`#${id}`)?.scrollIntoView?.({ block: 'nearest' });
    }
  }
}
