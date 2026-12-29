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
    fixture.componentRef.setInput('shareIncompleteActiveHint', 'Incomplete active hint');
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

  // Cenário: checklist incompleto, autenticado, sem alterações pendentes e sem link.
  // Objetivo: o primeiro link continua exigindo o checklist completo.
  it('should keep the complete hint and hide generate when incomplete without an active share', () => {
    // Arrange
    fixture.componentRef.setInput('isAuthenticated', true);
    fixture.componentRef.setInput('isServerCompleted', false);
    fixture.componentRef.setInput('hasUnsavedChanges', false);
    fixture.componentRef.setInput('isShareEnabled', false);
    fixture.componentRef.setInput('shareUrl', null);

    // Act
    fixture.detectChanges();

    // Assert
    expect(fixture.nativeElement.textContent).toContain('Complete required');
    expect(fixture.nativeElement.querySelector('[data-action="generate"]')).toBeNull();
    expect(
      fixture.nativeElement.querySelector('[data-testid="share-incomplete-active-hint"]'),
    ).toBeNull();
  });

  // Cenário: link ativo e checklist que deixou de estar completo (RN-12).
  // Objetivo: copiar, regenerar, mudar opção e revogar continuam visíveis, com o aviso de perguntas sem resposta.
  it('should keep share actions and allow option change and revoke when the active link is incomplete', async () => {
    // Arrange
    const revokeSpy = jest.fn();
    const updateSpy = jest.fn();
    component.revokeShare.subscribe(revokeSpy);
    component.updateAllowPartnerExport.subscribe(updateSpy);
    fixture.componentRef.setInput('isAuthenticated', true);
    fixture.componentRef.setInput('isServerCompleted', false);
    fixture.componentRef.setInput('hasUnsavedChanges', false);
    fixture.componentRef.setInput('isShareEnabled', true);
    fixture.componentRef.setInput(
      'shareUrl',
      'http://localhost/checklist/shared/11111111-1111-4111-8111-111111111111',
    );
    fixture.componentRef.setInput('shareAllowPartnerExport', true);
    fixture.componentRef.setInput('allowPartnerExportLabel', 'Allow export');
    fixture.detectChanges();
    await fixture.whenStable();

    // Act
    const hostEl = fixture.nativeElement as HTMLElement;
    const toggle = hostEl.querySelector(
      '[data-testid="share-allow-partner-export-toggle"]',
    ) as HTMLInputElement;
    toggle.click();
    fixture.detectChanges();
    hostEl.querySelector<HTMLButtonElement>('[data-action="revoke"]')!.click();

    // Assert
    expect(
      hostEl.querySelector('[data-testid="share-incomplete-active-hint"]')?.textContent,
    ).toContain('Incomplete active hint');
    expect(hostEl.textContent).not.toContain('Complete required');
    expect(hostEl.querySelector('[data-action="copy"]')).toBeTruthy();
    expect(hostEl.querySelector('[data-action="regenerate"]')).toBeTruthy();
    expect(hostEl.querySelector('[data-action="revoke"]')).toBeTruthy();
    expect(toggle).toBeTruthy();
    expect(updateSpy).toHaveBeenCalledWith(false);
    expect(revokeSpy).toHaveBeenCalledTimes(1);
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
      allowPartnerExport: true,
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
      allowPartnerExport: true,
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
      allowPartnerExport: true,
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
      allowPartnerExport: true,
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
      allowPartnerExport: true,
    });
  });

  // Cenário: FE-T01 e FE-T02 — Criação sem link ativo começa marcada e emite allowPartnerExport: false ao desmarcar.
  // Objetivo: Garantir valor padrão true e envio explícito de false ao gerar.
  it('should default allowPartnerExport to checked on create and emit false when unchecked', async () => {
    // Arrange
    const generateSpy = jest.fn();
    component.generateShare.subscribe(generateSpy);
    fixture.componentRef.setInput('isAuthenticated', true);
    fixture.componentRef.setInput('isServerCompleted', true);
    fixture.componentRef.setInput('allowPartnerExportLabel', 'Allow export');
    fixture.componentRef.setInput('allowPartnerExportHint', 'Hint');
    fixture.detectChanges();
    await fixture.whenStable();

    const toggle = fixture.nativeElement.querySelector(
      '[data-testid="share-allow-partner-export-toggle"]',
    ) as HTMLInputElement;
    expect(toggle.checked).toBe(true);

    // Act
    toggle.click();
    fixture.detectChanges();
    fixture.nativeElement.querySelector('[data-action="generate"]').click();

    // Assert
    expect(generateSpy).toHaveBeenCalledWith({
      expiresPreset: 'none',
      expiresAtUtc: null,
      includeProfile: false,
      allowPartnerExport: false,
    });
  });

  // Cenário: FE-T03 e FE-T14 — Alternância em link ativo e reversão visual quando a API falha.
  // Objetivo: Emitir imediatamente o novo valor, atualizar o selo e reverter o checkbox se o nonce de erro incrementar.
  it('should emit updateAllowPartnerExport on active share and revert checkbox on error nonce', async () => {
    // Arrange
    const updateSpy = jest.fn();
    component.updateAllowPartnerExport.subscribe(updateSpy);
    fixture.componentRef.setInput('isAuthenticated', true);
    fixture.componentRef.setInput('isServerCompleted', true);
    fixture.componentRef.setInput('isShareEnabled', true);
    fixture.componentRef.setInput(
      'shareUrl',
      'http://localhost/checklist/shared/11111111-1111-4111-8111-111111111111',
    );
    fixture.componentRef.setInput('shareAllowPartnerExport', true);
    fixture.componentRef.setInput('allowPartnerExportLabel', 'Allow export');
    fixture.componentRef.setInput('partnerExportAllowedBadge', 'Allowed badge');
    fixture.componentRef.setInput('partnerExportBlockedBadge', 'Blocked badge');
    fixture.detectChanges();
    await fixture.whenStable();

    const toggle = fixture.nativeElement.querySelector(
      '[data-testid="share-allow-partner-export-toggle"]',
    ) as HTMLInputElement;
    expect(
      fixture.nativeElement.querySelector('[data-testid="share-partner-export-status-badge"]')
        ?.textContent,
    ).toContain('Allowed badge');

    // Act — usuário desmarca e a API falha (nonce sobe sem mudar input salvo)
    toggle.click();
    fixture.detectChanges();
    expect(updateSpy).toHaveBeenCalledWith(false);
    expect(toggle.checked).toBe(false);

    fixture.componentRef.setInput('allowPartnerExportErrorNonce', 1);
    fixture.detectChanges();
    await fixture.whenStable();

    // Assert
    expect(toggle.checked).toBe(true);
  });

  // Cenário: FE-T16 — Regenerar mantendo allowPartnerExport=false em plano gratuito e pago.
  // Objetivo: Garantir que ambos os ramos de onRegenerateClick enviem allowPartnerExport: false.
  it.each([false, true])(
    'should emit allowPartnerExport=false on regenerate when canEditShareMetadata=%s',
    async (canEdit) => {
      // Arrange
      const regenSpy = jest.fn();
      component.regenerateShare.subscribe(regenSpy);
      fixture.componentRef.setInput('isAuthenticated', true);
      fixture.componentRef.setInput('isServerCompleted', true);
      fixture.componentRef.setInput('isShareEnabled', true);
      fixture.componentRef.setInput(
        'shareUrl',
        'http://localhost/checklist/shared/11111111-1111-4111-8111-111111111111',
      );
      fixture.componentRef.setInput('canEditShareMetadata', canEdit);
      fixture.componentRef.setInput('shareLabel', 'Partner');
      fixture.componentRef.setInput('shareAllowPartnerExport', false);
      fixture.componentRef.setInput('allowPartnerExportLabel', 'Allow export');
      fixture.detectChanges();
      await fixture.whenStable();

      // Act
      fixture.nativeElement.querySelector('[data-action="regenerate"]').click();

      // Assert
      expect(regenSpy).toHaveBeenCalledWith(expect.objectContaining({ allowPartnerExport: false }));
    },
  );
});
