import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ResolvedProfileExportSection } from '../../../core/models';

/**
 * Componente Dumb 4+1 que exibe a seção de interesses do perfil abaixo do checklist
 * (na prévia compartilhada, na captura PNG e em uma segunda página na impressão).
 */
@Component({
  selector: 'app-profile-interests-preview',
  imports: [],
  templateUrl: './profile-interests-preview.component.html',
  styleUrl: './profile-interests-preview.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileInterestsPreviewComponent {
  readonly section = input.required<ResolvedProfileExportSection>();
  readonly printMode = input<boolean>(false);
}
