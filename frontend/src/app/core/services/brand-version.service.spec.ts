import { TestBed } from '@angular/core/testing';
import { BrandVersionService } from './brand-version.service';
import { LOADING_TAGLINE_CLOCK } from './loading-tagline.service';

function setup(date: Date): BrandVersionService {
  TestBed.configureTestingModule({
    providers: [{ provide: LOADING_TAGLINE_CLOCK, useValue: () => date }],
  });
  return TestBed.inject(BrandVersionService);
}

describe('BrandVersionService', () => {
  afterEach(() => jest.restoreAllMocks());

  // Cenário: relógio injetado em 25/12. Objetivo: versão christmas.
  it('should expose christmas on 12-25', () => {
    // Arrange
    const service = setup(new Date(2026, 11, 25));

    // Act
    const result = service.version();

    // Assert
    expect(result).toBe('christmas');
  });

  // Cenário: relógio em 20/11. Objetivo: Consciência Negra tem prioridade sobre Memória Trans.
  it('should expose black-consciousness on 11-20', () => {
    // Arrange
    const service = setup(new Date(2026, 10, 20));

    // Act
    const result = service.version();

    // Assert
    expect(result).toBe('black-consciousness');
  });

  // Cenário: dia comum. Objetivo: versão padrão.
  it('should expose default on a regular day', () => {
    // Arrange
    const service = setup(new Date(2026, 3, 2));

    // Act
    const result = service.version();

    // Assert
    expect(result).toBe('default');
  });
});
