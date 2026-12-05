import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { APP_ROUTE_URLS } from '../../../../core/routes';
import { LANDING_MEDIA } from '../../landing-media.config';
import { LandingPageComponent } from './landing-page.component';

describe('LandingPageComponent', () => {
  let fixture: ComponentFixture<LandingPageComponent>;

  beforeEach(async () => {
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
        landingHeroHeadline: 'Limites claros. Conversas mais leves.',
        landingHeroSub: 'Organize desejos, limites e acordos.',
        landingCtaSignUp: 'Criar conta',
        landingCtaChecklist: 'Abrir checklist',
        landingCtaDashboard: 'Abrir painel',
        landingHeroPrivacy: 'Privacidade local por padrão.',
        landingProblemHeadline: 'Combinar limites não deveria ser improvisado.',
        landingProblemBody: 'Uma estrutura compartilhada.',
        landingFeaturesHeadline: 'O que você pode fazer',
        landingFeaturesLead: 'No seu ritmo.',
        landingFeatureLimitsTitle: 'Mapear limites e desejos',
        landingFeatureLimitsBody: 'Preencha práticas com clareza.',
        landingFeaturePrivacyTitle: 'Privacidade sob seu controle',
        landingFeaturePrivacyBody: 'Dados protegidos.',
        landingFeatureExportTitle: 'Exportar e compartilhar',
        landingFeatureExportBody: 'Baixe ou compartilhe.',
        landingFinalHeadline: 'Comece pelo checklist',
        landingFinalBody: 'Sem pressão.',
      },
    });

    fixture = TestBed.createComponent(LandingPageComponent);
    fixture.detectChanges();
  });

  it('should render hero brand, headline, and primary CTAs with correct hrefs', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="landing-page"]')).not.toBeNull();
    expect(el.querySelector('#landing-hero-title')?.textContent?.trim()).toBe(
      'Limites claros. Conversas mais leves.',
    );
    expect(el.querySelector('.landing-hero__brand')?.textContent?.trim()).toBe(
      'Kink Consent Manager',
    );

    const signUp = el.querySelector<HTMLAnchorElement>('[data-testid="landing-cta-signup"]');
    const checklist = el.querySelector<HTMLAnchorElement>('[data-testid="landing-cta-checklist"]');
    expect(signUp?.getAttribute('href')).toBe(APP_ROUTE_URLS.signUp);
    expect(checklist?.getAttribute('href')).toBe(APP_ROUTE_URLS.checklist);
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
});
