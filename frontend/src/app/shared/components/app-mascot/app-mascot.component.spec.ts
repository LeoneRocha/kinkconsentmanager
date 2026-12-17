import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import statusTranslations from '../../../../assets/i18n/pages/status/pt-BR.json';
import { AppMascotComponent, MascotPose } from './app-mascot.component';

const POSE_KEYS: ReadonlyArray<readonly [MascotPose, keyof typeof statusTranslations.ui]> = [
  ['lost', 'statusMascotLost'],
  ['forbidden', 'statusMascotForbidden'],
  ['error', 'statusMascotError'],
  ['offline', 'statusMascotOffline'],
  ['maintenance', 'statusMascotMaintenance'],
  ['rate-limit', 'statusMascotRateLimit'],
  ['sleepy', 'statusMascotSleepy'],
];

describe('AppMascotComponent', () => {
  let fixture: ComponentFixture<AppMascotComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppMascotComponent],
      providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', { ui: statusTranslations.ui });
    translate.use('pt-BR');

    fixture = TestBed.createComponent(AppMascotComponent);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: cada uma das 7 poses.
  // Objetivo: renderiza o SVG com role="img", aria-label traduzido e prop específico (exceto olhos fechados).
  it.each(POSE_KEYS)(
    'should render the %s pose with a translated aria-label',
    async (pose, key) => {
      fixture.componentRef.setInput('pose', pose);
      await fixture.whenStable();

      const svg = (fixture.nativeElement as HTMLElement).querySelector('svg');
      expect(svg?.getAttribute('role')).toBe('img');
      expect(svg?.getAttribute('data-pose')).toBe(pose);
      expect(svg?.getAttribute('aria-label')).toBe(statusTranslations.ui[key]);
      expect(svg?.querySelector('.mascot__prop')).not.toBeNull();
    },
  );

  // Cenário: tamanho informado.
  // Objetivo: aplica a variável CSS de tamanho no SVG.
  it('should apply the custom size as a CSS variable', async () => {
    fixture.componentRef.setInput('size', '10rem');
    await fixture.whenStable();

    const svg = (fixture.nativeElement as HTMLElement).querySelector('svg');
    expect(svg?.style.getPropertyValue('--mascot-size')).toBe('10rem');
  });
});
