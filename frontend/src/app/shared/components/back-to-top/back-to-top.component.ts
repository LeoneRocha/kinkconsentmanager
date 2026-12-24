import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { animationFrameScheduler, auditTime, fromEvent } from 'rxjs';
import { SchemaTranslatePipe } from '../../pipes';

/** Intervalo mínimo entre leituras da posição de rolagem. */
const SCROLL_AUDIT_MS = 100;

/** Botão flutuante "Voltar ao topo", visível depois de rolar além de `threshold` pixels. */
@Component({
  selector: 'app-back-to-top',
  imports: [SchemaTranslatePipe],
  templateUrl: './back-to-top.component.html',
  styleUrl: './back-to-top.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BackToTopComponent implements OnInit {
  readonly threshold = input<number>(400);
  /** Oculta o botão abaixo de 768px, em telas com navegação própria no rodapé. */
  readonly hiddenOnHandset = input<boolean>(false);
  /** Preferência do app; a do sistema (`prefers-reduced-motion`) também vale. */
  readonly reducedMotion = input<boolean>(false);
  /** Emitido após pedir a rolagem, para quem hospeda mover o foco ao topo. */
  readonly scrolledToTop = output<void>();

  private readonly view = inject(DOCUMENT).defaultView;
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isVisible = signal<boolean>(false);

  ngOnInit(): void {
    const view = this.view;
    if (view === null) {
      return;
    }
    fromEvent(view, 'scroll', { passive: true })
      .pipe(
        auditTime(SCROLL_AUDIT_MS, animationFrameScheduler),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.isVisible.set(view.scrollY > this.threshold()));
  }

  protected scrollToTop(): void {
    const instant =
      this.reducedMotion() ||
      this.view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
    this.view?.scrollTo({ top: 0, behavior: instant ? 'auto' : 'smooth' });
    this.scrolledToTop.emit();
  }
}
