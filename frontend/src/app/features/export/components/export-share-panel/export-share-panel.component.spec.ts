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
    expect(spy).toHaveBeenCalled();
  });

  it('should emit nativeShare when canNativeShare is true and toggle WhatsApp/Telegram fallback when false', () => {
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

    const nativeShareBtn = fixture.nativeElement.querySelector('[data-action="native-share"]');
    expect(nativeShareBtn).toBeTruthy();
    nativeShareBtn.click();
    fixture.detectChanges();

    expect(spy).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('[data-action="share-whatsapp"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[data-action="share-telegram"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[data-action="share-email"]')).toBeTruthy();

    fixture.componentRef.setInput('canNativeShare', true);
    fixture.detectChanges();

    nativeShareBtn.click();
    expect(spy).toHaveBeenCalled();
  });
});
