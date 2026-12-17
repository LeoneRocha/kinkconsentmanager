import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { routes } from '../../../../app.routes';
import { NotFoundPageComponent } from './not-found-page.component';

describe('NOT_FOUND_PAGE_ROUTES', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
      ],
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: navegação para uma URL inexistente.
  // Objetivo: a página 404 é exibida e a URL digitada é preservada (sem redirect).
  it('should render the 404 page and keep the unknown URL', async () => {
    const harness = await RouterTestingHarness.create();

    const component = await harness.navigateByUrl('/rota-que-nao-existe', NotFoundPageComponent);

    expect(component).toBeInstanceOf(NotFoundPageComponent);
    expect(TestBed.inject(Location).path()).toBe('/rota-que-nao-existe');
  });
});
