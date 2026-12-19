import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { AccountApiError, AuthUser } from '../../../../core/models';
import { AccountApiService, AuthService, UiFeedbackHostService } from '../../../../core/services';
import { ChangeLoginPanelComponent } from './change-login-panel.component';

describe('ChangeLoginPanelComponent', () => {
  let authUser: ReturnType<typeof signal<AuthUser | null>>;
  let accountApi: { changeLogin: jest.Mock };
  let feedback: { success: jest.Mock; error: jest.Mock };
  let fixture: ComponentFixture<ChangeLoginPanelComponent>;
  let el: HTMLElement;

  function query<T extends HTMLElement>(testId: string): T | null {
    return el.querySelector<T>(`[data-testid="${testId}"]`);
  }

  function type(value: string): void {
    const input = query<HTMLInputElement>('change-login-input')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
  }

  beforeEach(async () => {
    authUser = signal<AuthUser | null>({
      id: 1,
      login: 'user_ab12cd34',
      isActive: true,
      createdAt: '2026-01-01T00:00:00Z',
      hasPassword: false,
      linkedProviders: ['Google'],
    });
    accountApi = {
      changeLogin: jest.fn((req: { login: string }) => {
        const updated = { ...authUser()!, login: req.login };
        authUser.set(updated);
        return of(updated);
      }),
    };
    feedback = { success: jest.fn(), error: jest.fn() };

    await TestBed.configureTestingModule({
      imports: [ChangeLoginPanelComponent],
      providers: [
        provideTranslateService({ lang: 'en-US', fallbackLang: 'en-US' }),
        { provide: AccountApiService, useValue: accountApi },
        { provide: AuthService, useValue: { user: authUser } },
        { provide: UiFeedbackHostService, useValue: feedback },
      ],
    }).compileComponents();

    TestBed.inject(TranslateService).setTranslation('en-US', {
      profile: {
        account: {
          changeLogin: {
            success: 'Username changed to {{login}}.',
            errorFallback: 'Failed.',
            validationRequired: 'Required.',
            validationFormat: 'Invalid format.',
          },
        },
      },
    });
    TestBed.inject(TranslateService).use('en-US');

    fixture = TestBed.createComponent(ChangeLoginPanelComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    el = fixture.nativeElement as HTMLElement;
  });

  it('should prefill the generated login and keep submit disabled while unchanged', () => {
    expect(query<HTMLInputElement>('change-login-input')!.value).toBe('user_ab12cd34');
    expect(query<HTMLButtonElement>('change-login-submit')!.disabled).toBe(true);
  });

  it('should submit the trimmed login and report success', () => {
    type('  alice_kink  ');
    query<HTMLButtonElement>('change-login-submit')!.click();
    fixture.detectChanges();

    expect(accountApi.changeLogin).toHaveBeenCalledWith({ login: 'alice_kink' });
    expect(feedback.success).toHaveBeenCalledWith('Username changed to alice_kink.');
    expect(query<HTMLInputElement>('change-login-input')!.value).toBe('alice_kink');
  });

  it('should accept a login with period, hyphen and underscore', () => {
    type('alice.kink-01_a');
    query<HTMLButtonElement>('change-login-submit')!.click();

    expect(accountApi.changeLogin).toHaveBeenCalledWith({ login: 'alice.kink-01_a' });
  });

  it.each(['ab', 'has space', 'bad@chars', 'x'.repeat(51)])(
    'should reject invalid login "%s"',
    (value) => {
      type(value);

      expect(query('change-login-error-format')).not.toBeNull();
      expect(query<HTMLButtonElement>('change-login-submit')!.disabled).toBe(true);
      expect(accountApi.changeLogin).not.toHaveBeenCalled();
    },
  );

  it('should require a value', () => {
    type('');

    expect(query('change-login-error-required')).not.toBeNull();
  });

  it('should show the localized conflict error', () => {
    accountApi.changeLogin.mockReturnValue(
      throwError(() => new AccountApiError('Username taken.', 'Auth.LoginAlreadyExists', 409)),
    );
    type('taken_login');
    query<HTMLButtonElement>('change-login-submit')!.click();
    fixture.detectChanges();

    expect(query('change-login-server-error')?.textContent).toContain('Username taken.');
    expect(feedback.error).toHaveBeenCalledWith('Username taken.');
  });

  it('should use the fallback message on unexpected errors', () => {
    accountApi.changeLogin.mockReturnValue(throwError(() => new Error('boom')));
    type('another_login');
    query<HTMLButtonElement>('change-login-submit')!.click();
    fixture.detectChanges();

    expect(query('change-login-server-error')?.textContent).toContain('Failed.');
  });
});
