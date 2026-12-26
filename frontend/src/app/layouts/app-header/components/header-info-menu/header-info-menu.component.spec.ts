import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { HeaderInfoMenuComponent } from './header-info-menu.component';

@Component({
  selector: 'app-dummy-route',
  template: '',
})
class DummyRouteComponent {}

describe('HeaderInfoMenuComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HeaderInfoMenuComponent],
      providers: [
        provideRouter([
          { path: 'about', component: DummyRouteComponent },
          { path: 'help', component: DummyRouteComponent },
          { path: 'contact', component: DummyRouteComponent },
          { path: 'privacy', component: DummyRouteComponent },
          { path: 'terms', component: DummyRouteComponent },
        ]),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
      ],
    }).compileComponents();

    TestBed.inject(TranslateService).setTranslation('pt-BR', {
      ui: {
        infoMenuLabel: 'Ajuda, sobre nós, contato, privacidade e termos',
        footerAboutLink: 'Sobre nós',
        footerHelpLink: 'Ajuda',
        footerContactLink: 'Contato',
        footerPrivacyLink: 'Privacidade',
        footerTermsLink: 'Termos',
      },
    });
  });

  it('should emit toggle, render about/help/contact/privacy/terms links, and emit closed on navigate', async () => {
    const fixture = TestBed.createComponent(HeaderInfoMenuComponent);
    let toggled = 0;
    let closed = 0;
    fixture.componentInstance.toggleRequested.subscribe(() => toggled++);
    fixture.componentInstance.closed.subscribe(() => closed++);

    fixture.detectChanges();
    await fixture.whenStable();

    const btn = fixture.nativeElement.querySelector(
      '[data-testid="header-info-btn"]',
    ) as HTMLButtonElement;
    btn.click();
    expect(toggled).toBe(1);
    expect(fixture.nativeElement.querySelector('#header-info-menu')).toBeNull();

    fixture.componentRef.setInput('isOpen', true);
    fixture.detectChanges();
    await fixture.whenStable();

    const about = fixture.nativeElement.querySelector(
      '[data-testid="header-info-about"]',
    ) as HTMLAnchorElement;
    const help = fixture.nativeElement.querySelector(
      '[data-testid="header-info-help"]',
    ) as HTMLAnchorElement;
    const contact = fixture.nativeElement.querySelector(
      '[data-testid="header-info-contact"]',
    ) as HTMLAnchorElement;
    const privacy = fixture.nativeElement.querySelector(
      '[data-testid="header-info-privacy"]',
    ) as HTMLAnchorElement;
    const terms = fixture.nativeElement.querySelector(
      '[data-testid="header-info-terms"]',
    ) as HTMLAnchorElement;

    expect(about.getAttribute('href')).toBe('/about');
    expect(help.getAttribute('href')).toBe('/help');
    expect(contact.getAttribute('href')).toBe('/contact');
    expect(privacy.getAttribute('href')).toBe('/privacy');
    expect(terms.getAttribute('href')).toBe('/terms');
    expect(fixture.nativeElement.textContent).toContain('Sobre nós');
    expect(fixture.nativeElement.textContent).toContain('Ajuda');
    expect(fixture.nativeElement.textContent).toContain('Contato');
    expect(fixture.nativeElement.textContent).toContain('Privacidade');
    expect(fixture.nativeElement.textContent).toContain('Termos');

    help.click();
    expect(closed).toBe(1);
  });
});
