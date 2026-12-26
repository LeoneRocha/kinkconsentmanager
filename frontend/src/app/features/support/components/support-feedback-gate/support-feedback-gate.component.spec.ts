import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { environment } from '../../../../../environments/environment';
import { SupportFeedbackUnlockService } from '../../services/support-feedback-unlock.service';
import { SupportFeedbackGateComponent } from './support-feedback-gate.component';
import { clearBrowserStorage } from '../../../../core/testing/clear-browser-storage';

describe('SupportFeedbackGateComponent', () => {
  let fixture: ComponentFixture<SupportFeedbackGateComponent>;
  const originalConfig = { ...environment.supportFeedback };

  beforeEach(async () => {
    (environment as { supportFeedback: typeof originalConfig }).supportFeedback = {
      ...originalConfig,
      enabled: true,
      invitePassword: 'gate-secret',
    };

    await TestBed.configureTestingModule({
      imports: [SupportFeedbackGateComponent],
      providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        supportFeedbackGateRegionLabel: 'Liberação',
        supportFeedbackPasswordLabel: 'Senha de convite',
        supportFeedbackPasswordPlaceholder: 'Digite a senha',
        supportFeedbackUnlockCta: 'Liberar acesso',
        supportFeedbackUnlockError: 'Não foi possível liberar o acesso.',
      },
    });
    translate.use('pt-BR');

    fixture = TestBed.createComponent(SupportFeedbackGateComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    (environment as { supportFeedback: typeof originalConfig }).supportFeedback = {
      ...originalConfig,
    };
    clearBrowserStorage();
  });

  it('should emit unlocked and hide error on valid password', () => {
    const unlockedSpy = jest.spyOn(fixture.componentInstance.unlocked, 'emit');
    const host = fixture.nativeElement as HTMLElement;
    const input = host.querySelector<HTMLInputElement>(
      '[data-testid="support-feedback-password"]',
    )!;

    input.value = 'gate-secret';
    input.dispatchEvent(new Event('input'));
    host.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(unlockedSpy).toHaveBeenCalledTimes(1);
    expect(TestBed.inject(SupportFeedbackUnlockService).isUnlocked()).toBe(true);
    expect(host.querySelector('[data-testid="support-feedback-unlock-error"]')).toBeNull();
  });

  it('should show generic alert on invalid password', () => {
    const host = fixture.nativeElement as HTMLElement;
    const input = host.querySelector<HTMLInputElement>(
      '[data-testid="support-feedback-password"]',
    )!;

    input.value = 'wrong';
    input.dispatchEvent(new Event('input'));
    host.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(host.querySelector('[role="alert"]')?.textContent).toContain(
      'Não foi possível liberar o acesso.',
    );
    expect(TestBed.inject(SupportFeedbackUnlockService).isUnlocked()).toBe(false);
  });
});
