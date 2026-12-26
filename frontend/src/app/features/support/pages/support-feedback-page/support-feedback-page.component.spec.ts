import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { environment } from '../../../../../environments/environment';
import { APP_ROUTE_URLS } from '../../../../core/routes';
import { SupportFeedbackUnlockService } from '../../services/support-feedback-unlock.service';
import { SupportFeedbackPageComponent } from './support-feedback-page.component';
import { clearBrowserStorage } from '../../../../core/testing/clear-browser-storage';

const TALLY_URL =
  'https://tally.so/embed/1Wl26b?alignLeft=1&hideTitle=1&transparentBackground=1&dynamicHeight=1';

type SupportCfg = typeof environment.supportFeedback;

describe('SupportFeedbackPageComponent', () => {
  let fixture: ComponentFixture<SupportFeedbackPageComponent>;
  const originalConfig = JSON.parse(JSON.stringify(environment.supportFeedback)) as SupportCfg;

  afterEach(() => {
    (environment as { supportFeedback: SupportCfg }).supportFeedback = JSON.parse(
      JSON.stringify(originalConfig),
    ) as SupportCfg;
    clearBrowserStorage();
    TestBed.resetTestingModule();
  });

  async function setup(partial: {
    enabled?: boolean;
    invitePassword?: string;
    suggestion?: SupportCfg['suggestion'];
    bugReport?: SupportCfg['bugReport'];
  }): Promise<void> {
    (environment as { supportFeedback: SupportCfg }).supportFeedback = {
      enabled: partial.enabled ?? true,
      invitePassword: partial.invitePassword ?? 'page-secret',
      suggestion: partial.suggestion ?? { enabled: true, embedUrl: TALLY_URL },
      bugReport: partial.bugReport ?? { enabled: true, embedUrl: TALLY_URL },
    };

    await TestBed.configureTestingModule({
      imports: [SupportFeedbackPageComponent],
      providers: [
        provideRouter([{ path: 'help', children: [] }]),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        backToHome: 'Voltar ao início',
        supportFeedbackTitle: 'Sugestões e reportes',
        supportFeedbackSubtitle: 'Canal para convidados.',
        supportFeedbackGateRegionLabel: 'Liberação',
        supportFeedbackPasswordLabel: 'Senha de convite',
        supportFeedbackPasswordPlaceholder: 'Digite a senha',
        supportFeedbackUnlockCta: 'Liberar acesso',
        supportFeedbackUnlockError: 'Não foi possível liberar o acesso.',
        supportFeedbackLockCta: 'Bloquear novamente',
        supportFeedbackTabSuggestion: 'Sugestão de melhoria',
        supportFeedbackTabBug: 'Reportar erro',
        supportFeedbackUnavailable: 'Formulários indisponíveis no momento.',
        supportFeedbackOpenInNewTab: 'Abrir formulário em nova aba',
        supportFeedbackEmbedTitle: 'Formulário Tally',
        supportFeedbackPrintPrivacyTitle: 'Antes de enviar capturas de tela',
        supportFeedbackPrintPrivacyBody: 'Evite PII.',
        supportFeedbackPrivacyContactTitle: 'Privacidade e LGPD',
        supportFeedbackPrivacyContactBody: 'Escreva para',
      },
    });
    translate.use('pt-BR');

    fixture = TestBed.createComponent(SupportFeedbackPageComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it('should redirect to help when feature is disabled', async () => {
    await setup({ enabled: false });
    const router = TestBed.inject(Router);
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.componentInstance.ngOnInit();
    expect(navigateSpy).toHaveBeenCalledWith([APP_ROUTE_URLS.help]);
  });

  it('should keep tally iframe out of the DOM while locked (CA-SF-01)', async () => {
    await setup({ enabled: true, invitePassword: 'page-secret' });
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="support-feedback-gate"]')).not.toBeNull();
    expect(host.querySelector('iframe')).toBeNull();
  });

  it('should render a single embed after unlock when both forms share the same URL', async () => {
    await setup({
      enabled: true,
      invitePassword: 'page-secret',
      suggestion: { enabled: true, embedUrl: TALLY_URL },
      bugReport: { enabled: true, embedUrl: TALLY_URL },
    });

    TestBed.inject(SupportFeedbackUnlockService).tryUnlock('page-secret');
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('iframe')).not.toBeNull();
    expect(host.querySelectorAll('iframe')).toHaveLength(1);
    expect(host.querySelector('[data-testid="support-feedback-tab-suggestion"]')).toBeNull();
    expect(host.querySelector('[data-testid="support-feedback-print-privacy"]')).not.toBeNull();
  });

  it('should show tabs and switch embeds when URLs differ', async () => {
    const bugUrl = 'https://tally.so/embed/bugForm123?alignLeft=1';
    await setup({
      enabled: true,
      invitePassword: 'page-secret',
      suggestion: { enabled: true, embedUrl: TALLY_URL },
      bugReport: { enabled: true, embedUrl: bugUrl },
    });

    TestBed.inject(SupportFeedbackUnlockService).tryUnlock('page-secret');
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="support-feedback-tab-suggestion"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="support-feedback-tab-bug"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="support-feedback-tally-suggestion"]')).not.toBeNull();

    host.querySelector<HTMLButtonElement>('[data-testid="support-feedback-tab-bug"]')!.click();
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="support-feedback-tally-bug"]')).not.toBeNull();
  });

  it('should hide disabled or empty forms and show unavailable when none are active', async () => {
    await setup({
      enabled: true,
      invitePassword: 'page-secret',
      suggestion: { enabled: false, embedUrl: TALLY_URL },
      bugReport: { enabled: true, embedUrl: '' },
    });

    TestBed.inject(SupportFeedbackUnlockService).tryUnlock('page-secret');
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('iframe')).toBeNull();
    expect(
      host.querySelector('[data-testid="support-feedback-unavailable"]')?.textContent,
    ).toContain('Formulários indisponíveis');
  });
});
