import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

const ALPHABET_LETTERS: readonly string[] = [
  '#',
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
  'G',
  'H',
  'I',
  'J',
  'K',
  'L',
  'M',
  'N',
  'O',
  'P',
  'Q',
  'R',
  'S',
  'T',
  'U',
  'V',
  'W',
  'X',
  'Y',
  'Z',
];

/**
 * Navegação alfabética A–Z do Glossário (componente puro).
 * Letras sem termos no recorte atual ficam desabilitadas e marcadas com `aria-disabled="true"`.
 */
@Component({
  selector: 'app-glossary-alphabet-nav',
  imports: [SchemaTranslatePipe],
  templateUrl: './glossary-alphabet-nav.component.html',
  styleUrl: './glossary-alphabet-nav.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GlossaryAlphabetNavComponent {
  readonly availableLetters = input.required<ReadonlySet<string>>();
  readonly selectedLetter = input<string | null>(null);

  readonly letterSelect = output<string | null>();

  protected readonly letters = computed<readonly string[]>(() =>
    ALPHABET_LETTERS.filter((letter) => letter !== '#' || this.availableLetters().has('#')),
  );

  protected isAvailable(letter: string): boolean {
    return this.availableLetters().has(letter);
  }

  protected onSelect(letter: string | null): void {
    if (letter !== null && !this.isAvailable(letter)) {
      return;
    }
    const next = letter !== null && letter === this.selectedLetter() ? null : letter;
    this.letterSelect.emit(next);
  }
}
