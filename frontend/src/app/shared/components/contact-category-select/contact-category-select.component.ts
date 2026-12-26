import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  output,
  viewChildren,
} from '@angular/core';
import { AppIconComponent } from '../app-icon';
import { SchemaTranslatePipe } from '../../pipes/schema-translate.pipe';
import {
  CONTACT_SUPPORT_CATEGORIES,
  type ContactSupportCategoryMeta,
} from './contact-support-category.catalog';
import { ContactSupportCategory } from './contact-support-category.enum';

export type ContactCategorySelectLayout = 'grid' | 'select';

/**
 * Seletor reutilizável de categoria de suporte.
 * Suporta layout em grade (`radiogroup` acessível com roaming tabindex) ou `<select>` nativo.
 */
@Component({
  selector: 'app-contact-category-select',
  imports: [AppIconComponent, SchemaTranslatePipe],
  templateUrl: './contact-category-select.component.html',
  styleUrl: './contact-category-select.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContactCategorySelectComponent {
  readonly selectedCategory = input<ContactSupportCategory | null>(null);
  readonly layout = input<ContactCategorySelectLayout>('grid');
  readonly excludedCategories = input<readonly ContactSupportCategory[]>([]);
  readonly disabled = input<boolean>(false);
  readonly errorId = input<string | null>(null);
  readonly groupLabelId = input<string | null>(null);
  readonly required = input<boolean>(false);

  readonly categoryChange = output<ContactSupportCategory>();

  private readonly optionButtons = viewChildren<ElementRef<HTMLButtonElement>>('categoryBtn');

  protected readonly availableCategories = computed<readonly ContactSupportCategoryMeta[]>(() => {
    const excluded = new Set(this.excludedCategories());
    return CONTACT_SUPPORT_CATEGORIES.filter((item) => !excluded.has(item.value));
  });

  protected readonly focusableCategory = computed<ContactSupportCategory | null>(() => {
    const items = this.availableCategories();
    if (items.length === 0) {
      return null;
    }
    const selected = this.selectedCategory();
    if (selected !== null && items.some((item) => item.value === selected)) {
      return selected;
    }
    return items[0].value;
  });

  protected isSelected(value: ContactSupportCategory): boolean {
    return this.selectedCategory() === value;
  }

  protected onSelect(value: ContactSupportCategory): void {
    if (this.disabled()) {
      return;
    }
    this.categoryChange.emit(value);
  }

  protected onNativeSelectChange(event: Event): void {
    if (this.disabled()) {
      return;
    }
    const select = event.target as HTMLSelectElement;
    const rawValue = select.value;
    if (!rawValue) {
      return;
    }
    const match = this.availableCategories().find((item) => item.value === rawValue);
    if (match) {
      this.categoryChange.emit(match.value);
    }
  }

  protected onKeydown(event: KeyboardEvent, index: number): void {
    if (this.disabled()) {
      return;
    }

    const items = this.availableCategories();
    const buttons = this.optionButtons();
    if (items.length === 0 || buttons.length === 0) {
      return;
    }

    let targetIndex: number | null = null;
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        targetIndex = (index + 1) % items.length;
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        targetIndex = (index - 1 + items.length) % items.length;
        break;
      case 'Home':
        targetIndex = 0;
        break;
      case 'End':
        targetIndex = items.length - 1;
        break;
      case ' ':
      case 'Enter':
        event.preventDefault();
        this.onSelect(items[index].value);
        return;
      default:
        return;
    }

    event.preventDefault();
    const nextItem = items[targetIndex];
    buttons[targetIndex]?.nativeElement.focus();
    if (nextItem) {
      this.categoryChange.emit(nextItem.value);
    }
  }
}
