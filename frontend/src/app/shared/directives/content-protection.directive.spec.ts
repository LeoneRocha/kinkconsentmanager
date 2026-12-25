import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ContentProtectionDirective } from './content-protection.directive';

@Component({
  imports: [ContentProtectionDirective],
  template: `<div [appContentProtection]="enabled()" data-testid="target">Secret</div>`,
})
class TestHostComponent {
  readonly enabled = signal(true);
}

describe('ContentProtectionDirective', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let target: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();
    target = fixture.nativeElement.querySelector('[data-testid="target"]') as HTMLElement;
  });

  // Cenário: FE-T08 — Proteção ativa na área de pré-visualização.
  // Objetivo: Cancelar copy, contextmenu e dragstart quando habilitada.
  it.each(['copy', 'contextmenu', 'dragstart'])(
    'should prevent %s event when enabled',
    (eventName) => {
      // Arrange
      const event = new Event(eventName, { bubbles: true, cancelable: true });

      // Act
      target.dispatchEvent(event);

      // Assert
      expect(event.defaultPrevented).toBe(true);
    },
  );

  // Cenário: FE-T09 — Proteção desativada.
  // Objetivo: Deixar copy, contextmenu e dragstart livres quando desabilitada.
  it.each(['copy', 'contextmenu', 'dragstart'])(
    'should allow %s event when disabled',
    (eventName) => {
      // Arrange
      fixture.componentInstance.enabled.set(false);
      fixture.detectChanges();
      const event = new Event(eventName, { bubbles: true, cancelable: true });

      // Act
      target.dispatchEvent(event);

      // Assert
      expect(event.defaultPrevented).toBe(false);
    },
  );
});
