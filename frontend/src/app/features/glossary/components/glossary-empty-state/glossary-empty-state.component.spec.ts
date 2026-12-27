import { TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { GlossaryEmptyStateComponent } from './glossary-empty-state.component';

describe('GlossaryEmptyStateComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GlossaryEmptyStateComponent],
      providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
    }).compileComponents();

    TestBed.inject(TranslateService).setTranslation('pt-BR', {
      ui: {
        glossaryEmptyTitle: 'Nenhum termo encontrado',
        glossaryEmptyDescription: 'Tente outra palavra ou limpe os filtros.',
        glossaryEmptyReset: 'Limpar filtros',
      },
    });
  });

  // Cenário: filtros ativos sem resultados.
  // Objetivo: exibir a query informada e emitir resetFilters ao clicar no botão.
  it('should display query and emit resetFilters when active filters exist', async () => {
    // Arrange
    const fixture = TestBed.createComponent(GlossaryEmptyStateComponent);
    fixture.componentRef.setInput('hasActiveFilters', true);
    fixture.componentRef.setInput('query', 'inexistente');
    let resetCalls = 0;
    fixture.componentInstance.resetFilters.subscribe(() => (resetCalls += 1));

    // Act
    fixture.detectChanges();
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('[data-testid="glossary-empty-reset"]')?.click();

    // Assert
    expect(root.textContent).toContain('inexistente');
    expect(resetCalls).toBe(1);
  });

  // Cenário: estado vazio sem filtros ativos.
  // Objetivo: não oferecer o botão de redefinir.
  it('should hide reset button when no active filters exist', async () => {
    // Arrange
    const fixture = TestBed.createComponent(GlossaryEmptyStateComponent);
    fixture.componentRef.setInput('hasActiveFilters', false);
    fixture.componentRef.setInput('query', '');

    // Act
    fixture.detectChanges();
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;

    // Assert
    expect(root.querySelector('[data-testid="glossary-empty-reset"]')).toBeNull();
  });
});
