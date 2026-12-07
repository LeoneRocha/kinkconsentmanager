/** Declarações mínimas do Google Identity Services (`google.accounts.id`) usadas pela aplicação. */

export interface GoogleCredentialResponse {
  readonly credential?: string;
  readonly select_by?: string;
}

export interface GoogleIdConfiguration {
  readonly client_id: string;
  readonly callback?: (response: GoogleCredentialResponse) => void;
  readonly login_uri?: string;
  readonly ux_mode?: 'popup' | 'redirect';
  readonly auto_select?: boolean;
  readonly context?: 'signin' | 'signup' | 'use';
  readonly use_fedcm_for_button?: boolean;
  readonly itp_support?: boolean;
}

export interface GoogleButtonConfiguration {
  readonly type?: 'standard' | 'icon';
  readonly theme?: 'outline' | 'filled_blue' | 'filled_black';
  readonly size?: 'large' | 'medium' | 'small';
  readonly text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
  readonly shape?: 'rectangular' | 'pill' | 'circle' | 'square';
  readonly logo_alignment?: 'left' | 'center';
  readonly width?: number;
  readonly locale?: string;
}

export interface GoogleAccountsId {
  initialize(config: GoogleIdConfiguration): void;
  renderButton(parent: HTMLElement, options: GoogleButtonConfiguration): void;
  cancel(): void;
}

export interface GoogleIdentityNamespace {
  readonly accounts: { readonly id: GoogleAccountsId };
}

export interface WindowWithGoogleIdentity {
  google?: GoogleIdentityNamespace;
}
