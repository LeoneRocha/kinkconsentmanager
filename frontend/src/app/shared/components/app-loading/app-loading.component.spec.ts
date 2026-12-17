import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { LoadingModeService, LoadingTaglineService } from '../../../core/services';
import { AppLoadingComponent } from './app-loading.component';

describe('AppLoadingComponent', () => {
  let festive = true;
  let fixture: ComponentFixture<AppLoadingComponent>;
  let el: HTMLElement;

  beforeEach(async () => {
    festive = true;
    await TestBed.configureTestingModule({
      imports: [AppLoadingComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        {
          provide: LoadingTaglineService,
          useValue: { pickTaglineKey: () => 'loadingTaglineDefault2' },
        },
        {
          provide: LoadingModeService,
          useValue: {
            get isFestive(): boolean {
              return festive;
            },
          },
        },
      ],
    }).compileComponents();

    TestBed.inject(TranslateService).setTranslation('pt-BR', {
      ui: {
        loadingGeneric: 'Carregando…',
        loadingTaglineDefault2: 'Ajoelhe-se, servidor. Temos visitas chegando…',
      },
    });

    fixture = TestBed.createComponent(AppLoadingComponent);
    el = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: componente sem inputs no modo festivo.
  // Objetivo: variante auto resolver para o devil (boneco com chicote).
  it('should render the devil variant by default in festive mode', () => {
    expect(el.querySelector('.app-loading__arm')).not.toBeNull();
    expect(el.querySelector('.app-loading__whip')).not.toBeNull();
    expect(el.querySelector('.app-loading__rope')).toBeNull();
  });

  // Cenário: componente sem inputs no modo sóbrio.
  // Objetivo: variante auto resolver para o spinner, sem boneco e sem frase, só com "Carregando".
  it('should render only the spinner and the label in sober mode', async () => {
    festive = false;
    const sober = TestBed.createComponent(AppLoadingComponent);
    await sober.whenStable();
    const soberEl = sober.nativeElement as HTMLElement;

    expect(soberEl.querySelector('app-spinner-figure')).not.toBeNull();
    expect(soberEl.querySelector('app-devil-figure')).toBeNull();
    expect(soberEl.querySelector('.app-loading__tagline')).toBeNull();
    expect(soberEl.querySelector('.app-loading__label')?.textContent).toContain('Carregando');
  });

  // Cenário: spinner sóbrio com taglineKey explícita.
  // Objetivo: mostrar a frase quando a chave é passada.
  it('should show the tagline on the spinner when taglineKey is provided', async () => {
    fixture.componentRef.setInput('variant', 'spinner');
    fixture.componentRef.setInput('taglineKey', 'loadingTaglineDefault2');
    await fixture.whenStable();

    expect(el.querySelector('app-spinner-figure')).not.toBeNull();
    expect(el.querySelector('.app-loading__tagline')?.textContent).toContain(
      'Ajoelhe-se, servidor',
    );
  });

  // Cenário: variante devil explícita com o modo sóbrio ativo.
  // Objetivo: a variante explícita prevalecer sobre o modo (easter egg).
  it('should honor an explicit devil variant even in sober mode', async () => {
    festive = false;
    const forced = TestBed.createComponent(AppLoadingComponent);
    forced.componentRef.setInput('variant', 'devil');
    await forced.whenStable();
    const forcedEl = forced.nativeElement as HTMLElement;

    expect(forcedEl.querySelector('app-devil-figure')).not.toBeNull();
    expect(forcedEl.querySelector('.app-loading__tagline')).not.toBeNull();
  });

  // Cenário: variante abstract.
  // Objetivo: desenhar o laço (corda) e não o boneco.
  it('should render the rope loop and not the figure on the abstract variant', async () => {
    fixture.componentRef.setInput('variant', 'abstract');
    await fixture.whenStable();

    expect(el.querySelector('.app-loading__rope')?.getAttribute('pathLength')).toBe('100');
    expect(el.querySelector('.app-loading__arm')).toBeNull();
  });

  // Cenário: leitura por tecnologia assistiva.
  // Objetivo: expor role=status, aria-live=polite e esconder o SVG decorativo.
  it('should expose status semantics and hide the decorative svg', () => {
    const root = el.querySelector('.app-loading');
    const svg = el.querySelector('svg');

    expect(root?.getAttribute('role')).toBe('status');
    expect(root?.getAttribute('aria-live')).toBe('polite');
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.getAttribute('focusable')).toBe('false');
  });

  // Cenário: rótulo visível com o texto traduzido.
  // Objetivo: mostrar "Carregando" (sem a reticência, trocada pelos pontinhos) e a frase sorteada pelo service (mockado).
  it('should show the translated label and tagline', () => {
    expect(el.querySelector('.app-loading__label')?.textContent).toContain('Carregando');
    expect(el.querySelector('.app-loading__label')?.textContent).not.toContain('…');
    expect(el.querySelectorAll('.app-loading__dots i')).toHaveLength(3);
    expect(el.querySelector('.app-loading__tagline')?.textContent).toContain(
      'Ajoelhe-se, servidor',
    );
  });

  // Cenário: taglineKey informada (continuidade com o splash do index.html).
  // Objetivo: usar a chave recebida em vez da sorteada; com null, voltar ao sorteio.
  it('should use the provided taglineKey instead of the random one', async () => {
    TestBed.inject(TranslateService).setTranslation('pt-BR', {
      ui: {
        loadingGeneric: 'Carregando…',
        loadingTaglineDefault1: 'Frase fixa de teste',
        loadingTaglineDefault2: 'Ajoelhe-se, servidor. Temos visitas chegando…',
      },
    });
    fixture.componentRef.setInput('taglineKey', 'loadingTaglineDefault1');
    await fixture.whenStable();
    expect(el.querySelector('.app-loading__tagline')?.textContent).toContain('Frase fixa de teste');

    fixture.componentRef.setInput('taglineKey', null);
    await fixture.whenStable();
    expect(el.querySelector('.app-loading__tagline')?.textContent).toContain(
      'Ajoelhe-se, servidor',
    );
  });

  // Cenário: showLabel desligado.
  // Objetivo: manter o texto acessível apenas em .sr-only.
  it('should keep the accessible text in sr-only when showLabel is false', async () => {
    fixture.componentRef.setInput('showLabel', false);
    await fixture.whenStable();

    expect(el.querySelector('.app-loading__label')).toBeNull();
    expect(el.querySelector('.sr-only')?.textContent).toContain('Carregando');
  });

  // Cenário: tamanhos disponíveis.
  // Objetivo: refletir o input size na classe do container (md por padrão).
  it('should apply the size class', async () => {
    expect(el.querySelector('.app-loading--md')).not.toBeNull();

    fixture.componentRef.setInput('size', 'lg');
    await fixture.whenStable();

    expect(el.querySelector('.app-loading--lg')).not.toBeNull();
  });

  // Cenário: figura delegada aos subcomponentes.
  // Objetivo: renderizar o host da figura correta (devil por padrão, abstract na troca de variante).
  it('should delegate the figure to the devil or abstract subcomponent', async () => {
    expect(el.querySelector('app-devil-figure')).not.toBeNull();
    expect(el.querySelector('app-abstract-figure')).toBeNull();

    fixture.componentRef.setInput('variant', 'abstract');
    await fixture.whenStable();

    expect(el.querySelector('app-devil-figure')).toBeNull();
    expect(el.querySelector('app-abstract-figure')).not.toBeNull();
  });
});
