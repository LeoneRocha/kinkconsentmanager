import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { ChecklistViewMode } from '../../../../core/models';
import { AccessibilityService } from '../../../../core/services';
import {
  ChecklistModeSelectorComponent,
  ChecklistModeSelectorLabels,
} from './checklist-mode-selector.component';
import { buildChecklistModeOptions } from './checklist-mode-options';

const MOCK_LABELS: ChecklistModeSelectorLabels = {
  pageTitle: 'Como você prefere preencher o checklist?',
  pageSubtitle: 'Escolha o formato mais confortável.',
  stepTitle: 'Escolha como preencher',
  stepPendingHint: 'Escolha um checklist acima.',
  quickStartMessage:
    'Você já pode começar a preencher agora no modo clássico, igual às outras checklists. Clique no botão abaixo.',
  quickStartButton: 'Começar a preencher',
  quickStartContinueButton: 'Continuar a preencher',
  upgradeChoiceHint: 'Upgrade choice',
  migrateButton: 'Migrate',
  modesSectionTitle: 'Modos de preenchimento',
  howToFillLabel: 'Como preencher',
  startButton: 'Começar neste modo',
  continueButton: 'Continuar neste modo',
  migrateInModeButton: 'Migrar neste modo',
  startNewButton: 'Iniciar novo',
  existingProgressLabel: 'Progresso local encontrado',
  completedMessage: 'Você respondeu todas as questões.',
  completedLabel: 'Checklist concluído',
  reviewButton: 'Continuar respondendo',
  exportButton: 'Exportar',
  stepperTitle: 'Guiado (Passos)',
  stepperBadge: 'Por etapas',
  stepperDesc: 'Avance uma categoria por vez.',
  stepperHowToFill: 'Responda todos os itens do passo atual antes de avançar.',
  classicTitle: 'Modo Clássico',
  classicBadge: 'Folha compacta',
  classicDesc: 'Blocos tradicionais com círculos coloridos.',
  classicHowToFill: 'Clique nos círculos coloridos de cada item.',
  fullTitle: 'Visão Completa',
  fullBadge: 'Página única',
  fullDesc: 'Todas as categorias abertas.',
  fullHowToFill: 'Role livremente e responda na mesma tela.',
  quickFillTitle: 'Preenchimento Rápido',
  quickFillBadge: 'Recomendado',
  quickFillDesc: 'Um item por vez em fluxo ágil.',
  quickFillHowToFill: 'Pressione teclas 1 a 5 para escolher a escala.',
  importTitle: 'Já tem um preenchimento salvo em JSON?',
  importDesc: 'Importe seu arquivo .json salvo anteriormente.',
  importButton: 'Importar JSON',
  carouselLabel: 'Galeria de modos de preenchimento',
  previousModeLabel: 'Modo anterior',
  nextModeLabel: 'Próximo modo',
  goToModeLabel: 'Ir para {title}',
};

describe('buildChecklistModeOptions', () => {
  it('should build the four mode options in gallery order', () => {
    const options = buildChecklistModeOptions(MOCK_LABELS);
    expect(options.map((option) => option.mode)).toEqual([
      'quick_fill',
      'stepper',
      'classic',
      'full',
    ]);
    expect(options[0].icon).toBe('fa-solid fa-bolt');
    expect(options[0].label).toBe('Preenchimento Rápido');
  });
});

describe('ChecklistModeSelectorComponent', () => {
  let fixture: ComponentFixture<ChecklistModeSelectorComponent>;
  let component: ChecklistModeSelectorComponent;

  beforeEach(async () => {
    document.documentElement.classList.remove('app-read-aloud-icons');
    await TestBed.configureTestingModule({
      imports: [ChecklistModeSelectorComponent],
      providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
    }).compileComponents();

    fixture = TestBed.createComponent(ChecklistModeSelectorComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('labels', MOCK_LABELS);
    await fixture.whenStable();
  });

  it('should render all 4 filling modes via card carousel and emit selectMode', () => {
    const emitted: ChecklistViewMode[] = [];
    component.selectMode.subscribe((mode) => emitted.push(mode));

    const hostEl = fixture.nativeElement as HTMLElement;
    const cards = hostEl.querySelectorAll<HTMLElement>('[data-start-mode]');
    expect(cards).toHaveLength(4);
    expect(hostEl.querySelector('app-card-carousel')).not.toBeNull();
    expect(hostEl.querySelector('.card-carousel')).not.toBeNull();
    expect(hostEl.querySelectorAll('.card-carousel__indicator')).toHaveLength(4);
    expect(hostEl.textContent).toContain('Responda todos os itens do passo atual');
    expect(hostEl.textContent).toContain('Clique nos círculos coloridos');
    expect(hostEl.textContent).toContain('Role livremente e responda');
    expect(hostEl.textContent).toContain('Pressione teclas 1 a 5');
    expect(hostEl.querySelector('.mode-selector__brand')).toBeNull();
    expect(hostEl.querySelector('.mode-selector__privacy')).toBeNull();
    expect(hostEl.querySelector('.mode-selector__saved-banner')).toBeNull();
    expect(hostEl.querySelector('[data-testid="mode-selector-read-hero"]')).toBeNull();
    expect(hostEl.querySelector('.mode-selector__quick-start-text')?.textContent).toContain(
      'modo clássico',
    );
    expect(hostEl.querySelector('.mode-selector__modes-title')?.textContent).toContain(
      'Modos de preenchimento',
    );
    expect(
      hostEl.querySelector<HTMLButtonElement>('[data-action="quick-start"]')?.textContent,
    ).toContain('Começar a preencher');
    expect(hostEl.querySelector('[data-quick-start-new="classic"]')).toBeNull();

    TestBed.inject(AccessibilityService).toggleReadAloudIcons();
    fixture.detectChanges();
    expect(hostEl.querySelector('[data-testid="mode-selector-read-hero"]')).not.toBeNull();
    expect(hostEl.querySelector('[data-testid="mode-selector-read-quick-start"]')).not.toBeNull();
    expect(hostEl.querySelector('[data-testid="mode-selector-read-import"]')).not.toBeNull();
    expect(hostEl.querySelector('[data-testid="mode-selector-read-quick_fill"]')).not.toBeNull();

    hostEl.querySelector<HTMLButtonElement>('[data-action="quick-start"]')?.click();
    cards.forEach((card) => card.click());
    expect(emitted).toEqual(['classic', 'quick_fill', 'stepper', 'classic', 'full']);
  });

  it('should offer review and export when every question is answered', async () => {
    // Arrange
    const exportSpy = jest.fn<void, []>();
    component.exportResult.subscribe(exportSpy);
    const hostEl = fixture.nativeElement as HTMLElement;

    // Act
    fixture.componentRef.setInput('answeredCount', 51);
    fixture.componentRef.setInput('totalCount', 51);
    fixture.componentRef.setInput('progressPercentage', 100);
    await fixture.whenStable();
    hostEl.querySelector<HTMLButtonElement>('[data-action="quick-start-export"]')!.click();

    // Assert
    expect(hostEl.querySelector('.mode-selector__quick-start-text')?.textContent).toContain(
      'Você respondeu todas as questões.',
    );
    expect(hostEl.querySelector('.mode-selector__saved-banner')?.textContent).toContain(
      'Checklist concluído',
    );
    expect(hostEl.querySelector('[data-action="quick-start"]')?.textContent).toContain(
      'Continuar respondendo',
    );
    expect(exportSpy).toHaveBeenCalledTimes(1);
  });

  it('should show saved progress banner and start-new beside continue CTA when answeredCount > 0', async () => {
    fixture.componentRef.setInput('answeredCount', 12);
    fixture.componentRef.setInput('totalCount', 51);
    fixture.componentRef.setInput('progressPercentage', 24);
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    const banner = hostEl.querySelector('.mode-selector__saved-banner');
    expect(banner?.textContent).toContain('12 / 51 (24%)');
    expect(hostEl.querySelector('[data-action="quick-start-export"]')).toBeNull();
    expect(banner?.closest('.mode-selector__quick-start')).not.toBeNull();
    expect(hostEl.querySelector('.mode-selector__hero .mode-selector__saved-banner')).toBeNull();

    const actions = hostEl.querySelector('.mode-selector__card .mode-selector__actions');
    expect(actions).not.toBeNull();
    expect(actions?.querySelector('[data-action="start-new-checklist"]')?.textContent).toContain(
      'Iniciar novo',
    );
    expect(actions?.querySelector('.mode-selector__cta:not([data-action])')?.textContent).toContain(
      'Continuar neste modo',
    );
    expect(
      hostEl.querySelector<HTMLButtonElement>('[data-action="quick-start"]')?.textContent,
    ).toContain('Continuar a preencher');
    expect(
      hostEl.querySelector<HTMLButtonElement>('[data-quick-start-new="classic"]')?.textContent,
    ).toContain('Iniciar novo');

    const started: string[] = [];
    component.startNew.subscribe((mode) => started.push(mode));
    hostEl.querySelector<HTMLButtonElement>('[data-quick-start-new="classic"]')?.click();
    actions?.querySelector<HTMLButtonElement>('[data-action="start-new-checklist"]')?.click();
    expect(started).toEqual(['classic', 'quick_fill']);
  });

  it('should trigger hidden file input on import button click, emit selected File, and reset input value', () => {
    const hostEl = fixture.nativeElement as HTMLElement;
    const fileInput = hostEl.querySelector<HTMLInputElement>('input[type="file"]')!;
    const clickSpy = jest.spyOn(fileInput, 'click').mockImplementation(() => {});

    expect(fileInput.accept).toBe('.json,application/json');

    hostEl.querySelector<HTMLButtonElement>('button[data-action="import-json"]')?.click();
    expect(clickSpy).toHaveBeenCalledTimes(1);

    const importedFiles: File[] = [];
    component.importJsonFile.subscribe((file) => importedFiles.push(file));

    const mockFile = new File(['{"schemaVersion":"1.0.0"}'], 'draft.json', {
      type: 'application/json',
    });
    const mockFileList: FileList = {
      0: mockFile,
      length: 1,
      item: (index: number) => (index === 0 ? mockFile : null),
      [Symbol.iterator]: () => [mockFile].values(),
    };
    Object.defineProperty(fileInput, 'files', {
      value: mockFileList,
      configurable: true,
    });

    fileInput.dispatchEvent(new Event('change'));

    expect(importedFiles).toEqual([mockFile]);
    expect(fileInput.value).toBe('');
  });

  // Cenário: botão expresso no celular (Preenchimento Rápido) e fora dele (Clássico).
  // Objetivo: emitir o modo recebido em `expressMode` e mostrar o passo 2 numerado.
  it.each<ChecklistViewMode>(['classic', 'quick_fill'])(
    'should emit %s from the express button',
    async (mode) => {
      // Arrange
      const express = TestBed.createComponent(ChecklistModeSelectorComponent);
      express.componentRef.setInput('labels', MOCK_LABELS);
      express.componentRef.setInput('expressMode', mode);
      await express.whenStable();
      const emitted: ChecklistViewMode[] = [];
      express.componentInstance.selectMode.subscribe((value) => emitted.push(value));
      const host = express.nativeElement as HTMLElement;

      // Act
      host.querySelector<HTMLButtonElement>('[data-action="quick-start"]')!.click();

      // Assert
      expect(emitted).toEqual([mode]);
      const titles = Array.from(host.querySelectorAll('.mode-selector__step-title'));
      expect(titles.at(-1)?.textContent).toContain('Escolha como preencher');
    },
  );

  // Cenário: pessoa com login, que já tem as respostas salvas na nuvem.
  // Objetivo: não mostrar o passo 0 nem o campo de arquivo quando `canImport` é falso.
  it('should hide the backup restore when import is not allowed', async () => {
    // Arrange
    const signedIn = TestBed.createComponent(ChecklistModeSelectorComponent);
    signedIn.componentRef.setInput('labels', MOCK_LABELS);
    signedIn.componentRef.setInput('canImport', false);

    // Act
    await signedIn.whenStable();

    // Assert
    const host = signedIn.nativeElement as HTMLElement;
    expect(host.querySelector('[data-action="import-json"]')).toBeNull();
    expect(host.querySelector('input[type="file"]')).toBeNull();
  });
});
