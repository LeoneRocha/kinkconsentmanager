import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { routes } from '../../../../app.routes';
import { FatalErrorPageComponent } from './fatal-error-page.component';

describe('FATAL_ERROR_PAGE_ROUTES', () => {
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

  // Cenário: navegação para a rota /error.
  // Objetivo: a página erro grave é exibida na própria URL.
  it('should render the fatal error page and keep the error URL', async () => {
    const harness = await RouterTestingHarness.create();

    const component = await harness.navigateByUrl('/error', FatalErrorPageComponent);

    expect(component).toBeInstanceOf(FatalErrorPageComponent);
    expect(TestBed.inject(Location).path()).toBe('/error');
  });
});
