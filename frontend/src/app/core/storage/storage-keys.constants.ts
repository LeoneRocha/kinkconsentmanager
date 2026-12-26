/**
 * Nomes base das chaves do navegador que a camada de escopo precisa conhecer. Ficam aqui, sem dependências, para não
 * criar import circular entre os serviços; os módulos que já expunham cada constante continuam a reexportá-la.
 */
export const PREF_THEME_KEY = 'kcm_theme_v1';
export const PREF_LANGUAGE_KEY = 'kcm_lang_v1';
export const PREF_ACCESSIBILITY_KEY = 'kcm_accessibility_v1';
/** Nome legado da preferência de acessibilidade, mantido apenas para migração transparente. */
export const LEGACY_PREF_ACCESSIBILITY_KEY = 'kcm_a11y_v1';
export const PREF_CHECKLIST_CHROME_KEY = 'kcm_checklist_chrome_v1';
/** Modo do login externo (`redirect` ou `popup`); tem escopo, mas não é semeado em conta nova. */
export const PREF_EXTERNAL_UX_MODE_KEY = 'kcm_external_ux_mode_v1';
export const CHECKLIST_AUTOSAVE_ENABLED_KEY = 'kcm_checklist_autosave_enabled_v1';
export const CHECKLIST_ONLINE_AUTOSAVE_ENABLED_KEY = 'kcm_checklist_online_autosave_enabled_v1';
/**
 * Marcador, na chave da conta, do rascunho do visitante preterido pelo dela: guarda só o `savedAt` dele, sem
 * respostas. Enquanto o rascunho do visitante tiver essa data, a conta não o reivindica.
 */
export const CHECKLIST_DECLINED_GUEST_DRAFT_KEY = 'kcm_checklist_guest_declined_v1';
/** Nome base do cache cifrado do perfil; a chave gravada leva sempre o sufixo da conta. */
export const USER_PROFILE_ENCRYPTED_CACHE_KEY = 'kcm_user_profile_cache_enc_v1';

/**
 * Dica local, não sensível (apenas `true`), gravada no login e removida no logout ou quando o servidor rejeita
 * o refresh. Sem ela, o boot não chama `/auth/refresh`: visitantes anônimos nunca dependem da API para abrir o app.
 */
export const SESSION_HINT_STORAGE_KEY = 'kcm_session_hint_v1';

/** Id numérico da última conta, para o boot ler as preferências certas antes de o refresh terminar. */
export const STORAGE_SCOPE_HINT_KEY = 'kcm_storage_scope_hint_v1';
