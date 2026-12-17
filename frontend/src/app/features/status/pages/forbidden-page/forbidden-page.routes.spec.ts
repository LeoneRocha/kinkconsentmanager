import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { routes } from '../../../../app.routes';
import { ForbiddenPageComponent } from './forbidden-page.component';

describe('FORBIDDEN_PAGE_ROUTES', () => {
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

  // Cenário: navegação para a rota /forbidden.
  // Objetivo: a página 403 é exibida na própria URL.
  it('should render the 403 page and keep the forbidden URL', async () => {
    const harness = await RouterTestingHarness.create();

    const component = await harness.navigateByUrl('/forbidden', ForbiddenPageComponent);

    expect(component).toBeInstanceOf(ForbiddenPageComponent);
    expect(TestBed.inject(Location).path()).toBe('/forbidden');
  });
});
