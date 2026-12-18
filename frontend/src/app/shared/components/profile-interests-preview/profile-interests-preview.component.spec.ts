import { TestBed } from '@angular/core/testing';
import { ResolvedProfileExportSection } from '../../../core/models';
import { ProfileInterestsPreviewComponent } from './profile-interests-preview.component';

const MOCK_SECTION: ResolvedProfileExportSection = {
  title: 'Interests',
  sheetName: 'Profile',
  fieldHeader: 'Field',
  valueHeader: 'Preference',
  fields: [
    { label: 'Pain tolerance', value: 'Medium' },
    { label: 'Interests', value: 'Bondage, Rope' },
  ],
};

describe('ProfileInterestsPreviewComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProfileInterestsPreviewComponent],
    }).compileComponents();
  });

  it('should render section title and all fields without a snapshot timestamp', async () => {
    const fixture = TestBed.createComponent(ProfileInterestsPreviewComponent);
    fixture.componentRef.setInput('section', MOCK_SECTION);
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Interests');
    expect(el.textContent).toContain('Pain tolerance');
    expect(el.textContent).toContain('Medium');
    expect(el.textContent).toContain('Bondage, Rope');
    // A data de geração do documento já aparece no cabeçalho; a data do snapshot não é exibida.
    expect(el.querySelector('.profile-preview__meta')).toBeNull();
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
