import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BrandVersionId } from '../../../core/services/brand-version.config';
import { BrandMarkComponent } from './brand-mark.component';
import { BRAND_MARK_VIEW_BOX } from './brand-mark.config';

const SVG_NS = 'http://www.w3.org/2000/svg';

const ALL_PIECES = [
  'appBrandTrident',
  'appBrandChristmasHat',
  'appBrandPartyHat',
  'appBrandWitchHat',
  'appBrandLeatherCap',
  'appBrandHeartScepter',
  'appBrandFlag',
  'appBrandRibbon',
  'appBrandUmbrella',
];

/** Peças esperadas em cada versão (as demais devem estar ausentes). */
const EXPECTED: ReadonlyArray<[BrandVersionId, string[]]> = [
  ['default', ['appBrandTrident']],
  ['christmas', ['appBrandTrident', 'appBrandChristmasHat']],
  ['new-year', ['appBrandTrident', 'appBrandPartyHat']],
  ['valentine', ['appBrandHeartScepter']],
  ['halloween', ['appBrandTrident', 'appBrandWitchHat']],
  ['fetish-day', ['appBrandTrident', 'appBrandLeatherCap']],
  ['bdsm-day', ['appBrandFlag']],
  ['pride', ['appBrandFlag']],
  ['trans', ['appBrandFlag']],
  ['lesbian', ['appBrandFlag']],
  ['bisexual', ['appBrandFlag']],
  ['black-consciousness', ['appBrandFlag']],
  ['women', ['appBrandRibbon']],
  ['violence-women', ['appBrandRibbon']],
  ['aids', ['appBrandRibbon']],
  ['sex-workers', ['appBrandUmbrella']],
];

describe('BrandMarkComponent', () => {
  let fixture: ComponentFixture<BrandMarkComponent>;
  let el: HTMLElement;

  const render = async (version: string): Promise<void> => {
    fixture.componentRef.setInput('version', version);
    await fixture.whenStable();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [BrandMarkComponent] }).compileComponents();
    fixture = TestBed.createComponent(BrandMarkComponent);
    el = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  afterEach(() => jest.restoreAllMocks());

  // Cenário: cada uma das 16 versões.
  // Objetivo: marcar o host com a versão e desenhar só as peças daquela versão, no namespace SVG.
  it.each(EXPECTED)('should render the pieces of version %s', async (version, present) => {
    // Arrange / Act
    await render(version);

    // Assert
    expect(el.getAttribute('data-brand-version')).toBe(version);
    for (const piece of ALL_PIECES) {
      const node = el.querySelector(`g[${piece}]`);
      if (present.includes(piece)) {
        expect(node).not.toBeNull();
        expect(node?.namespaceURI).toBe(SVG_NS);
      } else {
        expect(node).toBeNull();
      }
    }
  });

  // Cenário: SVG da marca.
  // Objetivo: decorativo (aria-hidden, sem foco), com o quadro aprovado em D12 e sem texto.
  it('should render a decorative svg with the approved view box', () => {
    // Arrange / Act
    const svg = el.querySelector('svg');

    // Assert
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.getAttribute('focusable')).toBe('false');
    expect(svg?.getAttribute('viewBox')).toBe('-6 -9 100 100');
    expect(svg?.getAttribute('viewBox')).toBe(BRAND_MARK_VIEW_BOX);
    expect(el.textContent?.trim()).toBe('');
  });

  // Cenário: versão fora da lista (valor vindo de fora dos tipos).
  // Objetivo: cair no desenho padrão, com o host marcado como default.
  it('should fall back to the default version when the version is unknown', async () => {
    // Arrange / Act
    await render('christmas-2099');

    // Assert
    expect(el.getAttribute('data-brand-version')).toBe('default');
    expect(el.querySelector('g[appBrandTrident]')).not.toBeNull();
    expect(el.querySelector('g[appBrandChristmasHat]')).toBeNull();
  });

  // Cenário: versão com laço.
  // Objetivo: o laço fica depois do braço no DOM, para ser desenhado por cima dele.
  it('should draw the ribbon after the arm', async () => {
    // Arrange
    await render('women');

    // Act
    const nodes = Array.from(el.querySelectorAll('svg > g > *'));
    const armIndex = nodes.findIndex((n) => n.tagName.toLowerCase() === 'rect');
    const ribbonIndex = nodes.findIndex((n) => n.hasAttribute('appBrandRibbon'));

    // Assert
    expect(armIndex).toBeGreaterThan(-1);
    expect(ribbonIndex).toBeGreaterThan(armIndex);
  });

  // Cenário: versão com objeto de mão (bandeira).
  // Objetivo: o objeto fica antes do braço no DOM, e a boca discreta aparece nas datas de conscientização.
  it('should draw the hand object before the arm and use the soft smile when required', async () => {
    // Arrange
    await render('black-consciousness');

    // Act
    const nodes = Array.from(el.querySelectorAll('svg > g > *'));
    const armIndex = nodes.findIndex((n) => n.tagName.toLowerCase() === 'rect');
    const flagIndex = nodes.findIndex((n) => n.hasAttribute('appBrandFlag'));

    // Assert
    expect(flagIndex).toBeGreaterThan(-1);
    expect(flagIndex).toBeLessThan(armIndex);
    expect(el.querySelector('.brand-mark__mouth')?.getAttribute('d')).toBe('M31 54Q37 58 43 54');
  });

  // Cenário: versão de comemoração.
  // Objetivo: sorriso aberto.
  it('should use the open smile on celebration versions', async () => {
    // Arrange / Act
    await render('christmas');

    // Assert
    expect(el.querySelector('.brand-mark__mouth')?.getAttribute('d')).toBe('M30 53Q37 60 45 52');
  });

  // Cenário: duas instâncias na mesma página (header e rodapé).
  // Objetivo: ids de gradiente distintos e cada preenchimento apontando para o próprio gradiente.
  it('should use a distinct gradient id per instance', async () => {
    // Arrange
    const other = TestBed.createComponent(BrandMarkComponent);
    await other.whenStable();

    // Act
    const idA = el.querySelector('linearGradient')?.getAttribute('id');
    const idB = (other.nativeElement as HTMLElement)
      .querySelector('linearGradient')
      ?.getAttribute('id');

    // Assert
    expect(idA).toMatch(/^app-brand-mark-g-\d+$/);
    expect(idB).toMatch(/^app-brand-mark-g-\d+$/);
    expect(idA).not.toBe(idB);
    expect(el.querySelector(`[fill="url(#${idA})"]`)).not.toBeNull();
  });
});
