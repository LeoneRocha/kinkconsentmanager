import { TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { AccessibilityService, ThemeService } from '../../../../core/services';
import { HeaderThemeMenuComponent } from './header-theme-menu.component';
import { clearBrowserStorage } from '../../../../core/testing/clear-browser-storage';

describe('HeaderThemeMenuComponent', () => {
  beforeEach(async () => {
    document.documentElement.classList.remove('app-dark', 'app-theme-sober');
    document.documentElement.removeAttribute('data-theme');

    await TestBed.configureTestingModule({
      imports: [HeaderThemeMenuComponent],
      providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
    }).compileComponents();
    clearBrowserStorage();

    TestBed.inject(TranslateService).setTranslation('pt-BR', {
      ui: {
        themeMenuLabel: 'Alterar tema',
        themeSoberLabel: 'Claro (Preto & Branco)',
        themeSoberDesc: 'Branco e preto, sem cores de destaque',
        themeSoberActive: 'Tema claro preto e branco ativado.',
        themeLightLabel: 'Claro (Vermelho)',
        themeLightDesc: 'Visual claro com destaques em vermelho',
        themeLightActive: 'Tema claro ativado.',
        themeDarkActive: 'Tema escuro ativado.',
        themeDarkRedLabel: 'Escuro (Vermelho)',
        themeDarkRedDesc: 'Visual escuro com destaques em vermelho',
        themeDarkRedActive: 'Tema escuro vermelho ativado.',
        themeDarkMonoLabel: 'Escuro (Preto & Branco)',
        themeDarkMonoDesc: 'Visual escuro só com preto, branco e cinza',
        themeDarkMonoActive: 'Tema escuro monocromático ativado.',
      },
    });
  });

  afterEach(() => {
    clearBrowserStorage();
    document.documentElement.classList.remove('app-dark', 'app-theme-sober');
    document.documentElement.removeAttribute('data-theme');
  });

  it('should emit toggleRequested when button is clicked and switch themes when menu is open', async () => {
    const fixture = TestBed.createComponent(HeaderThemeMenuComponent);
    const themeService = TestBed.inject(ThemeService);
    const accessibilityService = TestBed.inject(AccessibilityService);

    let toggled = 0;
    let closedCount = 0;
    fixture.componentInstance.toggleRequested.subscribe(() => toggled++);
    fixture.componentInstance.closed.subscribe(() => closedCount++);

    fixture.detectChanges();
    await fixture.whenStable();

    const btn = fixture.nativeElement.querySelector(
      '.app-shell__icon-btn--theme',
    ) as HTMLButtonElement;
    expect(btn.getAttribute('title')).toBe('Alterar tema');
    btn.click();
    expect(toggled).toBe(1);
    expect(fixture.nativeElement.querySelector('.app-shell__popover--theme-menu')).toBeNull();

    fixture.componentRef.setInput('isOpen', true);
    fixture.detectChanges();
    await fixture.whenStable();

    const options = Array.from(
      fixture.nativeElement.querySelectorAll('.app-shell__theme-item'),
    ) as HTMLButtonElement[];
    expect(options.map((item) => item.getAttribute('data-theme-option'))).toEqual([
      'sober',
      'light',
      'dark-mono',
      'dark-red',
    ]);

    options[0].click();
    expect(themeService.theme()).toBe('sober');
    expect(accessibilityService.liveAnnouncement()).toBe('Tema claro preto e branco ativado.');
    expect(closedCount).toBe(1);
  });
});
