import { checklistFingerprint, ChecklistFingerprintParts } from './checklist-fingerprint.helper';

describe('checklistFingerprint', () => {
  const parts: ChecklistFingerprintParts = {
    answers: {},
    viewMode: 'stepper',
    activeCategoryIndex: 0,
    activeGroupUid: null,
    language: 'pt-BR',
  };

  // Cenário: o mesmo preenchimento, com e sem uma mudança de navegação.
  // Objetivo: a impressão digital só muda quando há o que gravar.
  it('should change only when a saved part changes', () => {
    // Act
    const same = checklistFingerprint({ ...parts });
    const moved = checklistFingerprint({ ...parts, activeCategoryIndex: 1 });

    // Assert
    expect(same).toBe(checklistFingerprint(parts));
    expect(moved).not.toBe(same);
  });
});
