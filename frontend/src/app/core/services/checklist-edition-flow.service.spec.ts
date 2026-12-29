import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { ChecklistScaleLevelType, ChecklistVersionType } from '../models/enums';
import { CHECKLIST_CATALOG_ADAPTERS } from '../repositories/catalog-adapters/catalog-adapter.contract';
import {
  buildEditionCatalogAdapter,
  EDITION_SHARED_ITEM_ID,
} from '../testing/checklist-schema.fixtures';
import { API_BASE_URL } from './base-data.service';
import { ChecklistCatalogService } from './checklist-catalog.service';
import { ChecklistEditionFlowService } from './checklist-edition-flow.service';
import { ChecklistStateService } from './checklist-state.service';

describe('ChecklistEditionFlowService', () => {
  let flow: ChecklistEditionFlowService;
  let state: ChecklistStateService;
  let catalog: ChecklistCatalogService;

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: 'https://api.example.test' },
        {
          provide: CHECKLIST_CATALOG_ADAPTERS,
          useValue: buildEditionCatalogAdapter(),
          multi: true,
        },
        ChecklistEditionFlowService,
      ],
    });
    catalog = TestBed.inject(ChecklistCatalogService);
    await catalog.ensureEditionActive(ChecklistVersionType.Minimal);
    state = TestBed.inject(ChecklistStateService);
    state.initializeSchema(catalog.current()!);
    flow = TestBed.inject(ChecklistEditionFlowService);
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    localStorage.clear();
    sessionStorage.clear();
    jest.restoreAllMocks();
  });

  const answerRope = (): void =>
    state.setItemAnswer(EDITION_SHARED_ITEM_ID, { primaryScale: ChecklistScaleLevelType.Enjoy });

  // Cenário: Mínima (0) com respostas e Completa pedida.
  // Objetivo: a subida 0→1 é reconhecida; o 0 não é tratado como ausência.
  it('should treat Minimal to Complete as an upgrade when there are answers', () => {
    // Arrange
    answerRope();

    // Act
    const result = flow.isUpgradeTo(ChecklistVersionType.Complete);

    // Assert
    expect(state.versionType()).toBe(ChecklistVersionType.Minimal);
    expect(result).toBe(true);
  });

  // Cenário: Simplificada (4) com respostas e Completa pedida.
  // Objetivo: a subida 4→1 é reconhecida; 4 não é maior que 1.
  it('should treat Simplified to Complete as an upgrade when there are answers', async () => {
    // Arrange
    await catalog.ensureEditionActive(ChecklistVersionType.Simplified);
    state.initializeSchema(catalog.current()!);
    state.setVersionType(ChecklistVersionType.Simplified);
    answerRope();

    // Act
    const result = flow.isUpgradeTo(ChecklistVersionType.Complete);

    // Assert
    expect(result).toBe(true);
  });

  // Cenário: Completa em uso, ou destino Simplificada, ou sem respostas, ou edição nula.
  // Objetivo: só 0→1 e 4→1 com conteúdo são subida.
  it.each([
    ['Complete to Minimal', ChecklistVersionType.Complete, ChecklistVersionType.Minimal, true],
    ['Minimal to Simplified', ChecklistVersionType.Minimal, ChecklistVersionType.Simplified, true],
    ['Simplified to Minimal', ChecklistVersionType.Simplified, ChecklistVersionType.Minimal, true],
    [
      'Minimal to Complete without answers',
      ChecklistVersionType.Minimal,
      ChecklistVersionType.Complete,
      false,
    ],
    ['null edition', ChecklistVersionType.Minimal, null, true],
  ])('should not treat %s as an upgrade', async (_label, current, target, withAnswers) => {
    // Arrange
    if (current !== ChecklistVersionType.Minimal) {
      await catalog.ensureEditionActive(current);
      state.initializeSchema(catalog.current()!);
      state.setVersionType(current);
    }
    if (withAnswers) {
      answerRope();
    }

    // Act
    const result = flow.isUpgradeTo(target);

    // Assert
    expect(result).toBe(false);
  });
});
