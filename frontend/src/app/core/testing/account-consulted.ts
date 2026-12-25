import { TestBed } from '@angular/core/testing';
import { AuthService } from '../services/auth.service';
import { ChecklistCloudAutosaveService } from '../services/checklist-cloud-autosave.service';

/**
 * Simula a consulta à conta já concluída nesta sessão, que o app faz antes de qualquer envio, sem mexer na versão nem
 * nos demais sinais. Use nos testes cujo assunto é o envio em si.
 */
export function markAccountConsulted(): void {
  TestBed.inject(ChecklistCloudAutosaveService)['accountKnownSession'] =
    TestBed.inject(AuthService).sessionVersion;
}
