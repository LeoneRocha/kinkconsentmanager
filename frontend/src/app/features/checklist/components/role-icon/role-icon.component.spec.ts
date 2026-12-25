import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CHECKLIST_ICON_NAMES, ChecklistIconName } from '../../../../core/models';
import { RoleIconComponent } from './role-icon.component';

const COMPONENT_DIR = join(process.cwd(), 'src/app/features/checklist/components/role-icon');

const FONT_ICON_CLASSES = [
  ['shield', 'fa-shield-halved'],
  ['care', 'fa-hand-holding-heart'],
  ['medical', 'fa-kit-medical'],
  ['mind', 'fa-brain'],
  ['link', 'fa-link'],
  ['tools', 'fa-toolbox'],
  ['camera', 'fa-camera'],
  ['timer', 'fa-stopwatch'],
  ['eye', 'fa-eye'],
] as const;

const DRAWN_ICONS = CHECKLIST_ICON_NAMES.filter(
  (name) => !FONT_ICON_CLASSES.some(([fontName]) => fontName === name),
);

describe('RoleIconComponent', () => {
  let fixture: ComponentFixture<RoleIconComponent>;

  async function render(name: ChecklistIconName): Promise<HTMLElement> {
    fixture.componentRef.setInput('name', name);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [RoleIconComponent] }).compileComponents();
    fixture = TestBed.createComponent(RoleIconComponent);
  });

  // Cenário: papéis com desenho próprio.
  // Objetivo: cada um aponta para o seu arquivo SVG, sem desenho no HTML e como elemento decorativo.
  it.each(DRAWN_ICONS)('should use an external svg file for %s', async (name) => {
    // Arrange
    const styles = readFileSync(join(COMPONENT_DIR, 'role-icon.component.scss'), 'utf8');

    // Act
    const host = await render(name);

    // Assert
    const shape = host.querySelector(`[data-role-icon="${name}"]`);
    expect(shape?.getAttribute('aria-hidden')).toBe('true');
    expect(host.querySelector('svg')).toBeNull();
    expect(styles).toContain(`url('./icons/${name}.svg')`);
    expect(existsSync(join(COMPONENT_DIR, 'icons', `${name}.svg`))).toBe(true);
  });

  // Cenário: ícones próprios de perguntas.
  // Objetivo: usam a fonte de ícones, sem desenho próprio.
  it.each(FONT_ICON_CLASSES)('should use the icon font for %s', async (name, cssClass) => {
    // Arrange / Act
    const host = await render(name);

    // Assert
    expect(host.querySelector('[data-role-icon]')).toBeNull();
    expect(host.querySelector('i')?.classList).toContain(cssClass);
    expect(host.querySelector('i')?.getAttribute('aria-hidden')).toBe('true');
  });
});
