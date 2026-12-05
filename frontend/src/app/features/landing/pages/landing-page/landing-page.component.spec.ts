import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { APP_ROUTE_URLS } from '../../../../core/routes';
import { AccessibilityService } from '../../../../core/services';
import { LANDING_MEDIA } from '../../landing-media.config';
import { LandingPageComponent } from './landing-page.component';

describe('LandingPageComponent', () => {
  let fixture: ComponentFixture<LandingPageComponent>;

  beforeEach(async () => {
    document.documentElement.classList.remove('app-read-aloud-icons');
    await TestBed.configureTestingModule({
      imports: [LandingPageComponent],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        title: 'Kink Consent Manager',
        a11yReadAloudItem: 'Ouvir leitura deste item',
        landingHeroHeadline: 'Seus limites, com estrutura.',
        landingHeroSub: 'Checklist privado de desejos, limites e acordos.',
        landingCtaSignUp: 'Criar conta',
        landingCtaChecklist: 'Abrir checklist',
        landingCtaDownload: 'Instalar / Download',
        landingHeroPrivacy: 'Grátis para começar.',
        landingProblemKicker: 'O problema',
        landingProblemHeadline: 'Limites sem estrutura tendem a se perder.',
        landingProblemBody: 'Listas soltas geram dúvida.',
        landingProblemQuote: 'Gastávamos mais energia organizando.',
        landingProblemQuoteFoot: 'Uma história comum',
        landingProblemBridge: 'O Kink Consent Manager foi feito para isso.',
        landingFeaturesKicker: 'Recursos',
        landingFeaturesHeadline: 'Ferramentas pensadas para consentimento.',
        landingFeaturesLead: 'No seu ritmo.',
        landingFeatureLimitsTitle: 'Limites e desejos',
        landingFeatureLimitsTagline: 'Clareza do que é sim, talvez ou não.',
        landingFeatureLimitsBody: 'Marque práticas com clareza.',
        landingFeaturePrivacyTitle: 'Privacidade sob controle',
        landingFeaturePrivacyTagline: 'Local primeiro.',
        landingFeaturePrivacyBody: 'Dados protegidos.',
        landingFeatureExportTitle: 'Exportar e compartilhar',
        landingFeatureExportTagline: 'Uma cópia. Um link.',
        landingFeatureExportBody: 'Baixe ou compartilhe.',
        landingFeatureExportPanel: 'Exportar · PDF · Link',
        landingStepsKicker: 'Como funciona',
        landingStepsHeadline: 'Três passos. Sem pressão.',
        landingStep1Title: 'Abra o checklist',
        landingStep1Body: 'Comece no aparelho.',
        landingStep2Title: 'Marque limites e desejos',
        landingStep2Body: 'Preencha no seu ritmo.',
        landingStep3Title: 'Exporte ou compartilhe',
        landingStep3Body: 'Alinhe expectativas.',
        landingPrivacyKicker: 'Privacidade',
        landingPrivacyHeadline: 'O que é seu permanece sob o seu controle.',
        landingPrivacyBody: 'Navegação segura.',
        landingPrivacyLink: 'Ler política de privacidade',
        landingFinalHeadline: 'Seu checklist merece isso.',
        landingFinalBody: 'Comece grátis agora.',
      },
    });

    fixture = TestBed.createComponent(LandingPageComponent);
    fixture.detectChanges();
  });

  it('should render hero brand, headline, and primary CTAs with correct hrefs', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="landing-page"]')).not.toBeNull();
    expect(el.querySelector('#landing-hero-title')?.textContent?.trim()).toBe(
      'Seus limites, com estrutura.',
    );
    expect(el.querySelector('.landing-hero__brand')?.textContent?.trim()).toBe(
      'Kink Consent Manager',
    );

    const signUp = el.querySelector<HTMLAnchorElement>('[data-testid="landing-cta-signup"]');
    const checklist = el.querySelector<HTMLAnchorElement>('[data-testid="landing-cta-checklist"]');
    expect(signUp?.getAttribute('href')).toBe(APP_ROUTE_URLS.signUp);
    expect(checklist?.getAttribute('href')).toBe(APP_ROUTE_URLS.checklist);
  });

  it('should render problem, steps, privacy, and final download CTA', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('#landing-problem-title')?.textContent).toContain(
      'Limites sem estrutura',
    );
    expect(el.querySelector('#landing-steps-title')?.textContent).toContain('Três passos');
    expect(
      el.querySelector<HTMLAnchorElement>('[data-testid="landing-link-privacy"]')?.getAttribute(
        'href',
      ),
    ).toBe(APP_ROUTE_URLS.privacy);
    expect(
      el
        .querySelector<HTMLAnchorElement>('[data-testid="landing-cta-final-download"]')
        ?.getAttribute('href'),
    ).toBe(APP_ROUTE_URLS.download);
  });

  it('should apply media fallback class when an image fails to load', () => {
    const el = fixture.nativeElement as HTMLElement;
    const heroImg = el.querySelector<HTMLImageElement>('.landing-hero__img');
    expect(heroImg?.getAttribute('src')).toBe(LANDING_MEDIA.hero);

    heroImg?.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(el.querySelector('.landing-hero__media.landing-media--fallback')).not.toBeNull();
    expect(el.querySelector('.landing-hero__img')).toBeNull();
  });

  it('should show read-aloud controls when Ativar leitura is enabled', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="landing-read-hero"]')).toBeNull();

    TestBed.inject(AccessibilityService).toggleReadAloudIcons();
    fixture.detectChanges();

    expect(el.querySelector('[data-testid="landing-read-hero"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="landing-read-problem"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="landing-read-features-header"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="landing-read-feature-limits"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="landing-read-steps"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="landing-read-privacy"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="landing-read-final"]')).not.toBeNull();
  });
});
