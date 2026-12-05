import { TestBed } from '@angular/core/testing';
import { ResolvedProfileExportSection } from '../../../core/models';
import { ProfileInterestsPreviewComponent } from './profile-interests-preview.component';

const MOCK_SECTION: ResolvedProfileExportSection = {
  title: 'Profile interests',
  sheetName: 'Profile',
  fieldHeader: 'Field',
  valueHeader: 'Preference',
  capturedAtLabel: 'Snapshot captured at',
  capturedAtValue: '05/12/2026 18:00',
  fields: [
    { label: 'Display name', value: 'Luna' },
    { label: 'Roles', value: 'Top, Rigger' },
  ],
};

describe('ProfileInterestsPreviewComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProfileInterestsPreviewComponent],
    }).compileComponents();
  });

  it('should render section title, snapshot timestamp, and all fields', async () => {
    const fixture = TestBed.createComponent(ProfileInterestsPreviewComponent);
    fixture.componentRef.setInput('section', MOCK_SECTION);
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Profile interests');
    expect(el.textContent).toContain('Snapshot captured at: 05/12/2026 18:00');
    expect(el.textContent).toContain('Display name');
    expect(el.textContent).toContain('Luna');
    expect(el.textContent).toContain('Roles');
    expect(el.textContent).toContain('Top, Rigger');
  });

  it('should apply print class when printMode is true', async () => {
    const fixture = TestBed.createComponent(ProfileInterestsPreviewComponent);
    fixture.componentRef.setInput('section', MOCK_SECTION);
    fixture.componentRef.setInput('printMode', true);
    fixture.detectChanges();
    await fixture.whenStable();

    const section = (fixture.nativeElement as HTMLElement).querySelector(
      '[data-testid="profile-interests-preview"]',
    );
    expect(section?.classList.contains('profile-preview--print')).toBe(true);
  });
});
