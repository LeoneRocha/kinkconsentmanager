import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { AuthUser } from '../../../../core/models';
import {
  AccountApiService,
  AuthService,
  ChecklistSessionService,
  UiFeedbackHostService,
} from '../../../../core/services';
import { ChangePasswordPanelComponent } from './change-password-panel.component';

describe('ChangePasswordPanelComponent (account without password)', () => {
  it('should show the informational state instead of the form for external-only accounts', async () => {
    // Cenário: GA-F3 — conta criada via Google (sem senha local).
    // Objetivo: não exibir o formulário de troca (o backend responderia 422 Account.PasswordNotSet).
    const user = signal<AuthUser | null>({
      id: 1,
      login: 'user_ab12cd34',
      isActive: true,
      createdAt: '2026-01-01T00:00:00Z',
      hasPassword: false,
      hasEmail: false,
      linkedProviders: ['Google'],
    });
    const accountApi = { changePassword: jest.fn() };

    await TestBed.configureTestingModule({
      imports: [ChangePasswordPanelComponent],
      providers: [
        provideTranslateService({ lang: 'en-US', fallbackLang: 'en-US' }),
        { provide: AccountApiService, useValue: accountApi },
        { provide: AuthService, useValue: { user, clearSession: jest.fn() } },
        { provide: ChecklistSessionService, useValue: { clearSessionCaches: jest.fn() } },
        { provide: UiFeedbackHostService, useValue: { success: jest.fn(), error: jest.fn() } },
      ],
    }).compileComponents();
    TestBed.inject(TranslateService).setTranslation('en-US', {
      profile: {
        account: { changePassword: { notSetInfo: 'You sign in with an external provider.' } },
      },
    });
    TestBed.inject(TranslateService).use('en-US');

    const fixture = TestBed.createComponent(ChangePasswordPanelComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('[data-testid="change-password-not-set"]')?.textContent).toContain(
      'You sign in with an external provider.',
    );
    expect(el.querySelector('form')).toBeNull();

    user.set({ ...user()!, hasPassword: true });
    fixture.detectChanges();

    expect(el.querySelector('[data-testid="change-password-not-set"]')).toBeNull();
    expect(el.querySelector('form')).not.toBeNull();
  });
});
