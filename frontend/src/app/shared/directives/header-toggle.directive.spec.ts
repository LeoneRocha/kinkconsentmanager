import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HeaderToggleDirective } from './header-toggle.directive';

@Component({
  imports: [HeaderToggleDirective],
  template: `
    <div class="header" appHeaderToggle (headerToggle)="count = count + 1">
      <h2 class="title">Title</h2>
      <button type="button" class="btn"><span class="inner">Toggle</span></button>
      <a class="link" href="#x">Link</a>
      <span class="role-btn" role="button" tabindex="0">Role</span>
    </div>
  `,
})
class HostComponent {
  count = 0;
}

describe('HeaderToggleDirective', () => {
  let fixture: ComponentFixture<HostComponent>;
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
    el = fixture.nativeElement as HTMLElement;
  });

  it('should emit when a non-interactive header area is clicked', () => {
    // Cenário: clique no título.
    // Objetivo: o cabeçalho emite uma única vez.
    el.querySelector<HTMLElement>('.title')!.click();

    expect(fixture.componentInstance.count).toBe(1);
  });

  it('should emit when the header container itself is clicked', () => {
    // Cenário: clique na área vazia do cabeçalho.
    // Objetivo: emitir uma vez.
    el.querySelector<HTMLElement>('.header')!.click();

    expect(fixture.componentInstance.count).toBe(1);
  });

  it('should ignore clicks coming from the inner button and its children', () => {
    // Cenário: clique no botão e em um filho dele.
    // Objetivo: evitar duplo toggle (o botão trata o próprio clique).
    el.querySelector<HTMLElement>('.btn')!.click();
    el.querySelector<HTMLElement>('.inner')!.click();

    expect(fixture.componentInstance.count).toBe(0);
  });

  it('should ignore clicks coming from links and role=button elements', () => {
    // Cenário: clique em um link e em um elemento com role=button dentro do cabeçalho.
    // Objetivo: ambos são interativos e não acionam o cabeçalho.
    el.querySelector<HTMLElement>('.link')!.addEventListener('click', (e) => e.preventDefault());
    el.querySelector<HTMLElement>('.link')!.click();
    el.querySelector<HTMLElement>('.role-btn')!.click();

    expect(fixture.componentInstance.count).toBe(0);
  });
});
