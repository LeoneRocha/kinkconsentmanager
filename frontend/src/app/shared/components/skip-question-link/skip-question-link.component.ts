import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

/** Textos já traduzidos do botão Pular. */
export interface SkipQuestionLinkTexts {
  readonly skip: string;
  readonly hint: string;
  readonly skipped: string;
}

/** Botão que marca ou desmarca "Não se aplica" na pergunta inteira; só apresentação. */
@Component({
  selector: 'app-skip-question-link',
  templateUrl: './skip-question-link.component.html',
  styleUrl: './skip-question-link.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SkipQuestionLinkComponent {
  /** Indica se a pergunta está pulada (todos os papéis com 0). */
  readonly skipped = input.required<boolean>();
  /** Textos do botão, da dica e do estado pulado. */
  readonly texts = input.required<SkipQuestionLinkTexts>();
  /** Título da pergunta, incluído no nome acessível e na dica; vazio no Pular em grupo. */
  readonly questionTitle = input<string>('');
  /** Inclui a dica no nome acessível, para o Pular em grupo dizer o alcance. */
  readonly nameWithHint = input<boolean>(false);
  /** Sem pergunta visível não há o que pular. */
  readonly disabled = input<boolean>(false);

  /** Emite o pedido de alternar o pulo. */
  readonly skipToggled = output<void>();

  /** Texto visível: o estado pulado ou o convite a pular. */
  protected readonly label = computed(() =>
    this.skipped() ? this.texts().skipped : this.texts().skip,
  );

  /** Nome acessível: o texto do botão, com a dica quando pedida, e o título da pergunta. */
  protected readonly accessibleName = computed(() =>
    this.withQuestionTitle(
      this.nameWithHint() ? `${this.label()}. ${this.texts().hint}` : this.label(),
    ),
  );

  /** Dica visível no `title`, com o título da pergunta. */
  protected readonly accessibleTitle = computed(() => this.withQuestionTitle(this.texts().hint));

  /** Junta o texto ao título da pergunta quando ele existe. */
  private withQuestionTitle(text: string): string {
    const title = this.questionTitle().trim();
    return title.length > 0 ? `${text}: ${title}` : text;
  }

  /**
   * Alterna o pulo sem tirar o foco do botão. O segundo clique de um duplo clique é ignorado, porque no Guiado ele
   * cairia no passo seguinte; teclado e leitor de tela chegam com `detail` 0.
   */
  protected onToggle(event: MouseEvent): void {
    if (event.detail > 1) {
      return;
    }
    this.skipToggled.emit();
  }

  /** Tecla mantida pressionada não repete a ativação: o botão segue focado depois de avançar. */
  protected onKeydown(event: KeyboardEvent): void {
    if (event.repeat && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
    }
  }
}
