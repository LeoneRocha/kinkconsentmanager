import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CHECKLIST_ICON_NAMES, ChecklistIconName } from '../../../../core/models';
import { RoleIconComponent } from './role-icon.component';

const COMPONENT_DIR = join(process.cwd(), 'src/app/features/checklist/components/role-icon');

const isDrawn = (name: string): boolean => existsSync(join(COMPONENT_DIR, 'icons', `${name}.svg`));
const DRAWN_ICONS = CHECKLIST_ICON_NAMES.filter(isDrawn);
const FONT_ICONS = CHECKLIST_ICON_NAMES.filter((name) => !isDrawn(name));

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
  });

  // Cenário: ícones do catálogo sem arquivo SVG.
  // Objetivo: todos têm um glifo que existe na fonte de ícones instalada, como elemento decorativo.
  it.each(FONT_ICONS)('should use an existing glyph of the icon font for %s', async (name) => {
    // Arrange
    const fontStyles = readFileSync(
      join(process.cwd(), 'node_modules/@fortawesome/fontawesome-free/css/all.css'),
      'utf8',
    );

    // Act
    const glyph = (await render(name)).querySelector('i');

    // Assert
    const cssClass = [...(glyph?.classList ?? [])].find((value) => /^fa-(?!solid)/.test(value));
    expect(cssClass).toBeDefined();
    expect(fontStyles).toMatch(new RegExp(`\\.${cssClass}[ ,{]`));
    expect(glyph?.getAttribute('aria-hidden')).toBe('true');
  });
});
