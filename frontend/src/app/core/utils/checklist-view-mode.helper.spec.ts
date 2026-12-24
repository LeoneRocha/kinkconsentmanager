import { ChecklistViewMode } from '../models';
import { ChecklistViewModeType } from '../models/enums';
import {
  fromViewModeType,
  shouldAdoptRemoteViewMode,
  toViewModeType,
} from './checklist-view-mode.helper';

describe('checklist-view-mode.helper', () => {
  // Cenário: Cada modo do app vai e volta pelo número do contrato, inclusive o 0.
  // Objetivo: Manter os números congelados.
  it.each<[ChecklistViewMode, ChecklistViewModeType]>([
    ['classic', 0],
    ['quick_fill', 1],
    ['stepper', 2],
    ['full', 3],
  ])('should map %s to %i and back', (mode, type) => {
    expect(toViewModeType(mode)).toBe(type);
    expect(fromViewModeType(type)).toBe(mode);
  });

  // Cenário: Valor desconhecido ou de tipo errado chega da nuvem.
  // Objetivo: Ignorar sem escolher um modo.
  it.each([4, -1, 256, '0', null, undefined, {}])('should reject %p', (value) => {
    expect(fromViewModeType(value)).toBeNull();
  });

  // Cenário: Comparação das datas do modo remoto e do local.
  // Objetivo: O mais recente vence; empate e local sem data favorecem o remoto.
  it.each<[string, string | null, boolean]>([
    ['2026-12-02T00:00:00Z', null, true],
    ['2026-12-02T00:00:00Z', '2026-12-01T00:00:00Z', true],
    ['2026-12-02T00:00:00Z', '2026-12-02T00:00:00Z', true],
    ['2026-12-01T00:00:00Z', '2026-12-02T00:00:00Z', false],
    ['invalid', null, false],
  ])('should decide remote %s against local %s', (remoteAt, localAt, expected) => {
    expect(shouldAdoptRemoteViewMode({ mode: 'full', updatedAt: remoteAt }, localAt)).toBe(
      expected,
    );
  });
});
