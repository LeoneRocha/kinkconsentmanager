import { TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { AccessibilityService } from '../../../core/services';
import { ReadAloudButtonComponent } from './read-aloud-button.component';

describe('ReadAloudButtonComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReadAloudButtonComponent],
      providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
    }).compileComponents();

    TestBed.inject(TranslateService).setTranslation('pt-BR', {
      ui: { accessibilityReadAloudItem: 'Ouvir leitura deste item' },
    });
  });

  it('should hide button until read-aloud icons are enabled, then speak on click', async () => {
    const fixture = TestBed.createComponent(ReadAloudButtonComponent);
    const accessibility = TestBed.inject(AccessibilityService);
    const speakSpy = jest.spyOn(accessibility, 'speak').mockImplementation(() => undefined);

    fixture.componentRef.setInput('text', 'Resumo rápido. Conteúdo do bloco.');
    fixture.componentRef.setInput('testId', 'read-section-summary');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('[data-testid="read-section-summary"]')).toBeNull();

    accessibility.toggleReadAloudIcons();
    fixture.detectChanges();
    await fixture.whenStable();

    const btn = fixture.nativeElement.querySelector(
      '[data-testid="read-section-summary"]',
    ) as HTMLButtonElement;
    expect(btn).not.toBeNull();
    btn.click();

    expect(speakSpy).toHaveBeenCalledWith('Resumo rápido. Conteúdo do bloco.', { force: true });
  });
});
