import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from './auth.service';
import { ChecklistAutosaveService } from './checklist-autosave.service';
import { ChecklistCloudApiService } from './checklist-cloud-api.service';
import { ChecklistStateService } from './checklist-state.service';
import { TelemetryService } from './telemetry.service';
import { UserProfileStateService } from './user-profile-state.service';

/**
 * Ciclo de vida da sessão de preenchimento (iniciar novo / substituir current).
 * Ponto único para evoluir de limite=1 (free) para histórico multi-checklist.
 */
@Injectable({ providedIn: 'root' })
export class ChecklistSessionService {
  private readonly checklistState = inject(ChecklistStateService);
  private readonly autosave = inject(ChecklistAutosaveService);
  private readonly cloudApi = inject(ChecklistCloudApiService);
  private readonly auth = inject(AuthService);
  private readonly telemetry = inject(TelemetryService);
  private readonly profileState = inject(UserProfileStateService);

  /**
   * Limpa caches e armazenamentos de sessão de preenchimento e perfil no logout/exclusão.
   */
  clearSessionCaches(): void {
    this.autosave.handleLogoutCleanup();
    this.profileState.clearCache();
  }

  /**
   * Limpa o preenchimento local e, se autenticado, cria um current vazio no servidor
   * (substituindo o anterior quando o plano está no limite).
   * @returns `true` quando a sessão ficou pronta para um novo preenchimento.
   */
  async startNew(): Promise<boolean> {
    const wasOnline = this.auth.isAuthenticated();
    const answeredCount = this.checklistState.answeredItemsCount();

    this.checklistState.resetAllAnswers();
    this.checklistState.clearStartModeConfirmation();
    this.autosave.markCleanAfterLocalReset();

    if (!wasOnline) {
      await this.autosave.clearLocalOnly();
      this.telemetry.trackEvent('checklist_started_new', {
        mode: 'local',
        previousAnsweredCount: answeredCount,
      });
      return true;
    }

    try {
      await firstValueFrom(this.cloudApi.startNewChecklist());
      await this.autosave.clearLocalOnly();
      this.telemetry.trackEvent('checklist_started_new', {
        mode: 'online',
        previousAnsweredCount: answeredCount,
      });
      return true;
    } catch {
      this.telemetry.trackEvent('checklist_started_new', {
        mode: 'online',
        status: 'error',
        previousAnsweredCount: answeredCount,
      });
      return false;
    }
  }
}
