import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { LandingMediaService } from '../../landing-media.service';
import { LandingStorySlideDef } from '../../landing-story.config';
import { LandingStoryBandComponent } from './landing-story-band.component';

interface SpeechAccess {
  speechForSlide(slide: LandingStorySlideDef): string;
}

const QUOTES_NOTE = 'Os depoimentos desta página são fictícios.';

describe('LandingStoryBandComponent', () => {
  let fixture: ComponentFixture<LandingStoryBandComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LandingStoryBandComponent],
      providers: [
        provideHttpClient(),
        provideTranslateService({ lang: 'pt-BR' }),
        LandingMediaService,
      ],
    }).compileComponents();

    TestBed.inject(TranslateService).setTranslation('pt-BR', {
      ui: {
        landingStoryCarouselRegion: 'Histórias do checklist',
        landingStoryQuotesNote: QUOTES_NOTE,
        kickerToken: 'Kicker',
        headlineToken: 'Headline.',
        bodyToken: 'Body',
        quoteToken: 'Quote?',
        footToken: 'Foot',
        bridgeToken: 'Bridge!',
      },
    });
    TestBed.inject(TranslateService).use('pt-BR');

    fixture = TestBed.createComponent(LandingStoryBandComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: carrossel de histórias renderizado.
  // Objetivo: a nota de depoimentos fictícios fica visível abaixo do carrossel.
  it('should render the fictional testimonials note below the carousel', () => {
    const el = fixture.nativeElement as HTMLElement;

    const note = el.querySelector('[data-testid="landing-story-quotes-note"]');

    expect(note).not.toBeNull();
    expect(note?.textContent?.trim()).toBe(QUOTES_NOTE);
    expect(el.querySelector('app-card-carousel')?.nextElementSibling).toBe(note);
  });

  // Cenário: slide com citação lido em voz alta.
  // Objetivo: a nota entra ao final da fala e o "?" / "!" do texto é preservado.
  it('should append the quotes note to the speech of a slide that has a quote', () => {
    const slide: LandingStorySlideDef = {
      id: 'token',
      media: 'problem',
      kickerKey: 'kickerToken',
      headlineKey: 'headlineToken',
      bodyKey: 'bodyToken',
      quoteKey: 'quoteToken',
      quoteFootKey: 'footToken',
      bridgeKey: 'bridgeToken',
    };

    const speech = (fixture.componentInstance as unknown as SpeechAccess).speechForSlide(slide);

    expect(speech).toBe(
      `Kicker. Headline. Body. Quote? Foot. Bridge! ${QUOTES_NOTE.replace(/\.$/, '')}`,
    );
  });

  // Cenário: slide sem citação lido em voz alta.
  // Objetivo: a nota não é lida quando não há citação.
  it('should not include the quotes note in the speech of a slide without a quote', () => {
    const slide: LandingStorySlideDef = {
      id: 'token',
      media: 'problem',
      kickerKey: 'kickerToken',
      headlineKey: 'headlineToken',
      bodyKey: 'bodyToken',
    };

    const speech = (fixture.componentInstance as unknown as SpeechAccess).speechForSlide(slide);

    expect(speech).toBe('Kicker. Headline. Body');
    expect(speech).not.toContain('fictícios');
  });
});
