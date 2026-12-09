import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ExportSharePanelComponent } from './export-share-panel.component';

describe('ExportSharePanelComponent', () => {
  let fixture: ComponentFixture<ExportSharePanelComponent>;
  let component: ExportSharePanelComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ExportSharePanelComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ExportSharePanelComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('sectionLabel', 'Share');
    fixture.componentRef.setInput('sectionHint', 'Hint');
    fixture.componentRef.setInput('requiresAuthHint', 'Auth required');
    fixture.componentRef.setInput('requiresCompleteHint', 'Complete required');
    fixture.componentRef.setInput('pendingSaveHint', 'Save pending');
    fixture.componentRef.setInput('generateLabel', 'Generate');
    fixture.componentRef.setInput('copyLabel', 'Copy');
    fixture.componentRef.setInput('openPreviewLabel', 'Open');
    fixture.componentRef.setInput('regenerateLabel', 'Regenerate');
    fixture.componentRef.setInput('revokeLabel', 'Revoke');
    fixture.componentRef.setInput('urlInputLabel', 'URL');
    fixture.componentRef.setInput('includeLayoutHint', 'Layout hint');
    fixture.componentRef.setInput('savePendingLabel', 'Save now');
  });

  it('should show auth hint when logged out', () => {
    fixture.componentRef.setInput('isAuthenticated', false);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Auth required');
  });

  it('should show only generate when complete without token', () => {
    fixture.componentRef.setInput('isAuthenticated', true);
    fixture.componentRef.setInput('isServerCompleted', true);
    fixture.componentRef.setInput('hasUnsavedChanges', false);
    fixture.componentRef.setInput('isShareEnabled', false);
    fixture.componentRef.setInput('shareUrl', null);
    fixture.detectChanges();

    const generate = fixture.nativeElement.querySelector('[data-action="generate"]');
    const copy = fixture.nativeElement.querySelector('[data-action="copy"]');
    expect(generate).toBeTruthy();
    expect(copy).toBeNull();
  });

  it('should show copy and hide generate when share is active', () => {
    fixture.componentRef.setInput('isAuthenticated', true);
    fixture.componentRef.setInput('isServerCompleted', true);
    fixture.componentRef.setInput('isShareEnabled', true);
    fixture.componentRef.setInput(
      'shareUrl',
      'http://localhost/checklist/shared/11111111-1111-4111-8111-111111111111',
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-action="generate"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-action="copy"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[data-action="open-preview"]')).toBeTruthy();
  });

  it('should emit generateShare when generate is clicked', () => {
    const spy = jest.fn();
    component.generateShare.subscribe(spy);
    fixture.componentRef.setInput('isAuthenticated', true);
    fixture.componentRef.setInput('isServerCompleted', true);
    fixture.detectChanges();

    fixture.nativeElement.querySelector('[data-action="generate"]').click();
    expect(spy).toHaveBeenCalledWith({
      expiresPreset: 'none',
      expiresAtUtc: null,
      includeProfile: false,
    });
  });

  it('should emit regenerateShare when regenerate is clicked while share is active', () => {
    const spy = jest.fn();
    component.regenerateShare.subscribe(spy);
    fixture.componentRef.setInput('isAuthenticated', true);
    fixture.componentRef.setInput('isServerCompleted', true);
    fixture.componentRef.setInput('isShareEnabled', true);
    fixture.componentRef.setInput(
      'shareUrl',
      'http://localhost/checklist/shared/11111111-1111-4111-8111-111111111111',
    );
    fixture.detectChanges();

    fixture.nativeElement.querySelector('[data-action="regenerate"]').click();
    expect(spy).toHaveBeenCalledWith({
      expiresPreset: 'none',
      expiresAtUtc: null,
      includeProfile: false,
    });
  });

  it('should show create expiration options only when paid can edit', () => {
    fixture.componentRef.setInput('isAuthenticated', true);
    fixture.componentRef.setInput('isServerCompleted', true);
    fixture.componentRef.setInput('hasUnsavedChanges', false);
    fixture.componentRef.setInput('isShareEnabled', false);
    fixture.componentRef.setInput('canEditShareMetadata', false);
    fixture.componentRef.setInput('expiresFieldLabel', 'Expires');
    fixture.componentRef.setInput('expiresNoneLabel', 'None');
    fixture.componentRef.setInput('expires30Label', '30');
    fixture.componentRef.setInput('expires60Label', '60');
    fixture.componentRef.setInput('expires90Label', '90');
    fixture.componentRef.setInput('expiresCustomLabel', 'Custom');
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('[data-section="share-create-expires"]'),
    ).toBeTruthy();

    fixture.componentRef.setInput('canEditShareMetadata', true);
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('[data-section="share-create-expires"]'),
    ).toBeTruthy();
  });

  it('should show native share button only when canNativeShare is true and emit on click', () => {
    const spy = jest.fn();
    component.nativeShare.subscribe(spy);
    fixture.componentRef.setInput('isAuthenticated', true);
    fixture.componentRef.setInput('isServerCompleted', true);
    fixture.componentRef.setInput('isShareEnabled', true);
    fixture.componentRef.setInput(
      'shareUrl',
      'http://localhost/checklist/shared/11111111-1111-4111-8111-111111111111',
    );
    fixture.componentRef.setInput('nativeShareLabel', 'Share');
    fixture.componentRef.setInput('canNativeShare', false);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-action="native-share"]')).toBeNull();

    fixture.componentRef.setInput('canNativeShare', true);
    fixture.detectChanges();

    const nativeShareBtn = fixture.nativeElement.querySelector('[data-action="native-share"]');
    expect(nativeShareBtn).toBeTruthy();
    nativeShareBtn.click();
    expect(spy).toHaveBeenCalled();
  });

  it('should hide metadata editor when canEditShareMetadata is false', () => {
    fixture.componentRef.setInput('isAuthenticated', true);
    fixture.componentRef.setInput('isServerCompleted', true);
    fixture.componentRef.setInput('isShareEnabled', true);
    fixture.componentRef.setInput(
      'shareUrl',
      'http://localhost/checklist/shared/11111111-1111-4111-8111-111111111111',
    );
    fixture.componentRef.setInput('canEditShareMetadata', false);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-section="share-metadata"]')).toBeNull();
  });

  it('should show metadata editor and emit save when paid can edit', () => {
    const spy = jest.fn();
    component.saveShareMetadata.subscribe(spy);
    fixture.componentRef.setInput('isAuthenticated', true);
    fixture.componentRef.setInput('isServerCompleted', true);
    fixture.componentRef.setInput('isShareEnabled', true);
    fixture.componentRef.setInput(
      'shareUrl',
      'http://localhost/checklist/shared/11111111-1111-4111-8111-111111111111',
    );
    fixture.componentRef.setInput('canEditShareMetadata', true);
    fixture.componentRef.setInput('shareLabel', 'Partner A');
    fixture.componentRef.setInput('metadataSectionLabel', 'Metadata');
    fixture.componentRef.setInput('labelFieldLabel', 'Label');
    fixture.componentRef.setInput('expiresFieldLabel', 'Expires');
    fixture.componentRef.setInput('expiresNoneLabel', 'None');
    fixture.componentRef.setInput('expires30Label', '30');
    fixture.componentRef.setInput('expires60Label', '60');
    fixture.componentRef.setInput('expires90Label', '90');
    fixture.componentRef.setInput('expiresCustomLabel', 'Custom');
    fixture.componentRef.setInput('saveMetadataLabel', 'Save');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-section="share-metadata"]')).toBeTruthy();
    fixture.nativeElement.querySelector('[data-action="save-metadata"]').click();
    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({
        label: 'Partner A',
        expiresPreset: 'none',
      }),
    );
  });

  it('should disable includeProfile toggle without profile and emit includeProfile=true when enabled', () => {
    const generateSpy = jest.fn();
    const goToProfileSpy = jest.fn();
    component.generateShare.subscribe(generateSpy);
    component.goToProfile.subscribe(goToProfileSpy);

    fixture.componentRef.setInput('isAuthenticated', true);
    fixture.componentRef.setInput('isServerCompleted', true);
    fixture.componentRef.setInput('hasProfile', false);
    fixture.componentRef.setInput('includeProfileLabel', 'Include profile');
    fixture.componentRef.setInput('includeProfileHint', 'Hint');
    fixture.componentRef.setInput('includeProfileNoProfileHint', 'Complete profile first');
    fixture.componentRef.setInput('goToProfileLabel', 'Go to profile');
    fixture.detectChanges();

    const toggle = fixture.nativeElement.querySelector(
      '[data-testid="share-include-profile-toggle"]',
    ) as HTMLInputElement;
    expect(toggle.disabled).toBe(true);
    fixture.nativeElement.querySelector('[data-action="go-to-profile"]').click();
    expect(goToProfileSpy).toHaveBeenCalled();

    fixture.componentRef.setInput('hasProfile', true);
    fixture.detectChanges();
    expect(toggle.disabled).toBe(false);
    toggle.click();
    fixture.detectChanges();

    fixture.nativeElement.querySelector('[data-action="generate"]').click();
    expect(generateSpy).toHaveBeenCalledWith({
      expiresPreset: 'none',
      expiresAtUtc: null,
      includeProfile: true,
    });
  });

  it('should emit updateIncludeProfile when toggling includeProfile on an active share', () => {
    const updateSpy = jest.fn();
    component.updateIncludeProfile.subscribe(updateSpy);

    fixture.componentRef.setInput('isAuthenticated', true);
    fixture.componentRef.setInput('isServerCompleted', true);
    fixture.componentRef.setInput('isShareEnabled', true);
    fixture.componentRef.setInput(
      'shareUrl',
      'http://localhost/checklist/shared/11111111-1111-4111-8111-111111111111',
    );
    fixture.componentRef.setInput('hasProfile', true);
    fixture.componentRef.setInput('shareIncludeProfile', false);
    fixture.componentRef.setInput('includeProfileLabel', 'Include profile');
    fixture.componentRef.setInput('includeProfileActiveBadge', 'Active');
    fixture.componentRef.setInput('includeProfileExcludedBadge', 'Excluded');
    fixture.componentRef.setInput('includeProfileSnapshotHint', 'Snapshot hint');
    fixture.componentRef.setInput('updateIncludeProfileLabel', 'Update');
    fixture.detectChanges();

    const toggle = fixture.nativeElement.querySelector(
      '[data-testid="share-include-profile-toggle"]',
    ) as HTMLInputElement;
    toggle.click();
    fixture.detectChanges();

    fixture.nativeElement.querySelector('[data-action="update-include-profile"]').click();
    expect(updateSpy).toHaveBeenCalledWith(true);
  });

  it('should pre-check includeProfile from defaultIncludeProfile and allow per-share opt-out', () => {
    const generateSpy = jest.fn();
    component.generateShare.subscribe(generateSpy);

    fixture.componentRef.setInput('isAuthenticated', true);
    fixture.componentRef.setInput('isServerCompleted', true);
    fixture.componentRef.setInput('hasProfile', true);
    fixture.componentRef.setInput('defaultIncludeProfile', true);
    fixture.componentRef.setInput('includeProfileLabel', 'Include profile');
    fixture.componentRef.setInput('includeProfileHint', 'Hint');
    fixture.detectChanges();

    const toggle = fixture.nativeElement.querySelector(
      '[data-testid="share-include-profile-toggle"]',
    ) as HTMLInputElement;
    expect(toggle.checked).toBe(true);

    toggle.click();
    fixture.detectChanges();
    expect(toggle.checked).toBe(false);

    fixture.nativeElement.querySelector('[data-action="generate"]').click();
    expect(generateSpy).toHaveBeenCalledWith({
      expiresPreset: 'none',
      expiresAtUtc: null,
      includeProfile: false,
    });
  });

  it('should emit selected expiration preset even when canEditShareMetadata is false', () => {
    const generateSpy = jest.fn();
    component.generateShare.subscribe(generateSpy);

    fixture.componentRef.setInput('isAuthenticated', true);
    fixture.componentRef.setInput('isServerCompleted', true);
    fixture.componentRef.setInput('canEditShareMetadata', false);
    fixture.detectChanges();

    const select = fixture.nativeElement.querySelector(
      '#share-create-expires-preset',
    ) as HTMLSelectElement;
    select.value = '7';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    fixture.nativeElement.querySelector('[data-action="generate"]').click();
    expect(generateSpy).toHaveBeenCalledWith({
      expiresPreset: '7',
      expiresAtUtc: null,
      includeProfile: false,
    });
  });
});
