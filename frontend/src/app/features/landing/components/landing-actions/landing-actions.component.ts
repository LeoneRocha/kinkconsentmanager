import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import { AuthService } from '../../../../core/services';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

/** Chaves dos botões da landing, na ordem de exibição, para a leitura em voz alta das seções. */
export function landingActionKeys(isAuthenticated: boolean): readonly string[] {
  const keys = ['landingCtaChecklist', 'landingCtaDashboard'];
  return isAuthenticated ? keys : [...keys, 'landingCtaSignIn'];
}

/** Botões de chamada da landing: iniciar o checklist, ir para o painel e entrar (só para visitante). */
@Component({
  selector: 'app-landing-actions',
  imports: [RouterLink, SchemaTranslatePipe],
  templateUrl: './landing-actions.component.html',
  styleUrl: './landing-actions.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingActionsComponent {
  /** Prefixo dos `data-testid`, para distinguir a seção. */
  readonly testIdPrefix = input.required<string>();

  protected readonly auth = inject(AuthService);
  protected readonly checklistRoute = APP_ROUTE_COMMANDS.checklist;
  protected readonly dashboardRoute = APP_ROUTE_COMMANDS.dashboard;
  protected readonly signInRoute = APP_ROUTE_COMMANDS.signin;
}
