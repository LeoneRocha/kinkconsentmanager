import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { APP_ROUTE_URLS } from '../../../../core/routes';
import { AccessibilityService, AuthService } from '../../../../core/services';
import { LANDING_MEDIA } from '../../landing-media.config';
import { LANDING_STORY_SLIDES } from '../../landing-story.config';
import { LandingPageComponent } from './landing-page.component';
import { clearBrowserStorage } from '../../../../core/testing/clear-browser-storage';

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
    clearBrowserStorage();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        title: 'Kink Consent Manager',
        accessibilityReadAloudItem: 'Ouvir leitura deste item',
        landingHeroHeadline: 'Crie seu checklist para sua negociação.',
        landingHeroSub: 'Checklist privado de desejos, limites e acordos.',
        landingCtaSignIn: 'Entrar',
        landingCtaChecklist: 'Iniciar checklist',
        landingCtaDownload: 'Instalar / Download',
        landingHeroPrivacy: 'Grátis para começar.',
        landingStoryCarouselRegion: 'Histórias e ideias do checklist',
        landingStoryCarouselPrev: 'Slide anterior',
        landingStoryCarouselNext: 'Próximo slide',
        landingStoryCarouselGoTo: 'Ir para: {title}',
        landingStoryProblemKicker: 'O problema',
        landingStoryProblemHeadline:
          'Consentimento frágil começa quando o acordo some no meio do caminho.',
        landingStoryProblemBody:
          'Listas soltas e mensagens espalhadas geram dúvida. Uma estrutura compartilhada deixa o consentimento explícito e revisável.',
        landingStoryProblemQuote: 'Gastávamos mais energia organizando.',
        landingStoryProblemQuoteFoot: 'Uma história comum',
        landingStoryProblemBridge: 'O Kink Consent Manager foi feito para isso.',
        landingStoryStructureKicker: 'Estrutura',
        landingStoryStructureHeadline: 'Um mapa que os dois conseguem ver.',
        landingStoryStructureBody: 'Modos de preenchimento ajudam.',
        landingStoryStructureQuote: 'Mesma lista.',
        landingStoryStructureQuoteFoot: 'Sobre clareza',
        landingStoryStructureBridge: 'Escolha um modo.',
        landingStoryPrivacyKicker: 'Privacidade',
        landingStoryPrivacyHeadline: 'Local primeiro. Conta só se quiser.',
        landingStoryPrivacyBody: 'Rascunho no aparelho.',
        landingStoryPrivacyQuote: 'Sem espalhar preferências.',
        landingStoryPrivacyQuoteFoot: 'Sobre dados',
        landingStoryPrivacyBridge: 'Privacidade com estrutura.',
        landingStoryShareKicker: 'Compartilhar',
        landingStoryShareHeadline: 'Alinhar expectativas sem perder o controle.',
        landingStoryShareBody: 'Exporte ou gere um link.',
        landingStoryShareQuote: 'Um link claro.',
        landingStoryShareQuoteFoot: 'Sobre alinhamento',
        landingStoryShareBridge: 'Quando fizer sentido.',
        landingStoryReviseKicker: 'Revisar',
        landingStoryReviseHeadline: 'Limites mudam. O checklist também pode.',
        landingStoryReviseBody: 'Atualize respostas.',
        landingStoryReviseQuote: 'Consentimento contínuo.',
        landingStoryReviseQuoteFoot: 'Sobre revisão',
        landingStoryReviseBridge: 'Revise com calma.',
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
        landingFinalHeadline: 'Da dúvida à sessão segura e consensual.',
        landingFinalBody: 'Organize limites e preferências com calma, antes da cena.',
      },
    });

    fixture = TestBed.createComponent(LandingPageComponent);
    fixture.detectChanges();
  });

  it('should render hero brand, headline, and primary CTAs with correct hrefs', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="landing-page"]')).not.toBeNull();
    expect(el.querySelector('#landing-hero-title')?.textContent?.trim()).toBe(
      'Crie seu checklist para sua negociação.',
    );
    expect(el.querySelector('.landing-hero__brand')?.textContent?.trim()).toBe(
      'Kink Consent Manager',
    );

    const signIn = el.querySelector<HTMLAnchorElement>('[data-testid="landing-cta-signin"]');
    const checklist = el.querySelector<HTMLAnchorElement>('[data-testid="landing-cta-checklist"]');
    expect(signIn?.getAttribute('href')).toBe(APP_ROUTE_URLS.signin);
    expect(signIn?.textContent?.trim()).toBe('Entrar');
    expect(checklist?.getAttribute('href')).toBe(APP_ROUTE_URLS.checklist);
    expect(checklist?.textContent?.trim()).toBe('Iniciar checklist');
    expect(el.querySelector('[data-testid="landing-cta-dashboard"]')?.getAttribute('href')).toBe(
      APP_ROUTE_URLS.dashboard,
    );
    expect(
      el.querySelector('[data-testid="landing-cta-final-dashboard"]')?.getAttribute('href'),
    ).toBe(APP_ROUTE_URLS.dashboard);
  });

  it('should render story carousel with preferred problem slide first', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="landing-story-carousel"]')).not.toBeNull();
    expect(el.querySelector('app-card-carousel')).not.toBeNull();
    expect(LANDING_STORY_SLIDES[0]?.id).toBe('problem');
    expect(el.textContent).toContain(
      'Consentimento frágil começa quando o acordo some no meio do caminho.',
    );
    expect(el.querySelectorAll('[data-story-id]')).toHaveLength(LANDING_STORY_SLIDES.length);
  });

  it('should render steps, privacy, and only the final checklist CTA', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('#landing-steps-title')?.textContent).toContain('Três passos');
    expect(
      el
        .querySelector<HTMLAnchorElement>('[data-testid="landing-link-privacy"]')
        ?.getAttribute('href'),
    ).toBe(APP_ROUTE_URLS.privacy);
    expect(
      el
        .querySelector<HTMLAnchorElement>('[data-testid="landing-cta-final-checklist"]')
        ?.getAttribute('href'),
    ).toBe(APP_ROUTE_URLS.checklist);
    expect(el.querySelector('[data-testid="landing-cta-final-download"]')).toBeNull();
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
    expect(el.querySelector('[data-testid="landing-read-story-problem"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="landing-read-features-header"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="landing-read-steps"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="landing-read-privacy"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="landing-read-final"]')).not.toBeNull();
  });
});

describe('LandingPageComponent when authenticated', () => {
  let fixture: ComponentFixture<LandingPageComponent>;

  beforeEach(async () => {
    document.documentElement.classList.remove('app-read-aloud-icons');

    await TestBed.configureTestingModule({
      imports: [LandingPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
      ],
    }).compileComponents();
    clearBrowserStorage();

    const authService = TestBed.inject(AuthService);
    const httpMock = TestBed.inject(HttpTestingController);
    authService.login({ loginOrEmail: 'guest.logged', password: 'Strong@123' }).subscribe();
    httpMock.expectOne('/api/v1/auth/login').flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        user: {
          id: 7,
          login: 'guest.logged',
          isActive: true,
          createdAt: '2026-12-05T00:00:00Z',
        },
        accessToken: 'jwt-access-token',
        expiresAtUtc: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      },
    });

    TestBed.inject(TranslateService).setTranslation('pt-BR', {
      ui: {
        title: 'Kink Consent Manager',
        accessibilityReadAloudItem: 'Ouvir leitura deste item',
        landingHeroHeadline: 'Crie seu checklist para sua negociação.',
        landingHeroSub: 'Checklist privado de desejos, limites e acordos.',
        landingCtaSignIn: 'Entrar',
        landingCtaChecklist: 'Iniciar checklist',
        landingHeroPrivacy: 'Grátis para começar.',
      },
    });

    fixture = TestBed.createComponent(LandingPageComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    clearBrowserStorage();
  });

  it('should hide the sign-in CTA and keep the checklist CTA', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="landing-cta-signin"]')).toBeNull();
    expect(el.querySelector('[data-testid="landing-cta-checklist"]')).not.toBeNull();
  });
});
