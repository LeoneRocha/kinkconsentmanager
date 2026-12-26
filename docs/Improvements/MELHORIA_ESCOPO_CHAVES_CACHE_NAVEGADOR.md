# Melhoria: Escopo por Usuário e Visitante Anônimo nas Chaves de Cache/Storage do Navegador

**Documento:** Levantamento Funcional e Técnico de Melhoria  
**Escopo:** Frontend Angular 22 (`frontend/src/app/core/`)  
**Status:** Aprovada em 2026-12-25, em implementação (seção 7)  
**Data:** 2026-12-25  

---

## 1. Problema e Motivação

Atualmente, as chaves gravadas no navegador (`localStorage`, `sessionStorage` e `IndexedDB`) utilizam identificadores **globais fixos**, sem distinção entre usuário autenticado e visitante anônimo:

- Se mais de uma conta utilizar o mesmo navegador, uma sobrescreve o cache/preferências da outra (ex.: `kcm_user_profile_cache_enc_v1`, `kcm_checklist_chrome_v1`, `kcm_theme_v1`, `kcm_lang_v1`, `kcm_a11y_v1`).
- Quando um usuário entra e depois sai (voltando ao modo visitante), o sistema precisa limpar ou descartar dados para evitar mistura de contas, perdendo o contexto anônimo anterior.
- Nos payloads cifrados (`UserProfileStateService` e `ChecklistLocalAutosaveService`), a verificação de dono (`userId` / `ownerAccountId`) ocorre apenas **depois** de ler e decifrar o JSON — o que não impede que uma segunda conta ou visitante sobrescreva a mesma chave física no `localStorage`.
- A edição do checklist escolhida (Mínima ou Completa) **não é salva no navegador** enquanto não houver resposta. Quem escolhe a Completa e recarrega a página antes de responder volta para a Mínima, sem aviso (causa e tratativa na seção 3.4).

### Objetivo da Melhoria

Padronizar um **sufixo de escopo** no nome de toda chave de cache/preferência associada ao usuário no navegador:

- **Usuário autenticado:** adicionar o sufixo **`_user_<id>`** ao final da chave (ex.: `_user_19` para `AuthUser.id === 19`).
- **Usuário anônimo / visitante (`user === null`):** adicionar o sufixo **`_anonymous`** ao final da chave.

Exemplos:
- Logado (`id = 19`): `kcm_user_profile_cache_enc_v1_user_19`, `kcm_checklist_chrome_v1_user_19`, `kcm_theme_v1_user_19`
- Anônimo: `kcm_checklist_autosave_enc_v1_anonymous`, `kcm_checklist_chrome_v1_anonymous`, `kcm_theme_v1_anonymous`

---

## 2. Levantamento Completo das Chaves Ativas no Código

Levantamento realizado em `frontend/src/app/` (excluindo classes CSS `kcm-*` e arquivos `.spec.ts`):

### 2.1 Grupo A — Chaves que DEVEM receber sufixo (`_user_<id>` / `_anonymous`)

| Chave base atual | Onde é definida / usada | Mecanismo | Uso e comportamento esperado com escopo |
|---|---|---|---|
| `kcm_user_profile_cache_enc_v1` | `core/services/user-profile-state.service.ts` | `localStorage` (AES-GCM) | Cache cifrado do perfil (`UserProfileDto`). Só deve existir com `_user_<id>` (nunca `_anonymous`). Permite manter cache independente por conta sem colisão. |
| `kcm_checklist_autosave_enc_v1` | `core/services/checklist-local-autosave.service.ts` | `localStorage` (AES-GCM) | Rascunho local cifrado. Visitante usa `_anonymous`; se houver rascunho vinculado a uma conta em fluxo offline/migração, usa `_user_<id>`. |
| `kcm_checklist_autosave_enabled_v1` | `core/services/checklist-local-autosave.service.ts` | `localStorage` | Preferência booleana de autosave local isolada entre visitante (`_anonymous`) e contas (`_user_<id>`). |
| `kcm_checklist_online_autosave_enabled_v1` | `core/services/checklist-cloud-autosave.service.ts` | `localStorage` | Preferência booleana de autosave na nuvem por usuário (`_user_<id>`), com fallback `_anonymous` se alterada antes do login. |
| `kcm_checklist_state_v1` | `core/services/local-storage-persistence.service.ts` | `localStorage` | Navegação do preenchimento: modo de visualização, data da escolha e categoria aberta. Passa a guardar também a **edição em uso** (`versionType`, seção 3.4) e a respeitar o escopo ativo. |
| `kcm_checklist_edition_choice_v1` **(nova)** | `core/repositories/user-preferences.repository.ts` | `localStorage` | Edição **marcada** no passo 1 de `/checklist`, antes de abrir o preenchimento (seção 3.4). |
| `kcm_checklist_chrome_v1` | `core/repositories/user-preferences.repository.ts` | `localStorage` | Estado recolhido/expandido de **Visualização**, **Progresso** e **Legenda** no preenchimento. Cada conta e o visitante mantêm seu próprio estado visual. |
| `kcm_theme_v1` | `core/repositories/user-preferences.repository.ts` | `localStorage` | Tema selecionado (`sober`, `light`, `dark`). |
| `kcm_lang_v1` | `core/repositories/user-preferences.repository.ts` | `localStorage` | Idioma selecionado (`pt-BR`, `en-US`, `es-ES`). |
| `kcm_a11y_v1` | `core/repositories/user-preferences.repository.ts` | `localStorage` | Preferências de acessibilidade (áudio, legendas, contraste, escala de fonte, redução de movimento). |
| `kcm_external_ux_mode_v1` | `features/auth/components/auth-external-section/` | `localStorage` | Preferência de UX do bloco de login externo. |

### 2.2 Grupo B — Chaves de Infraestrutura / Bootstrap que NÃO devem receber sufixo de usuário

Estas chaves existem antes de haver identidade resolvida ou controlam o próprio processo de autenticação, boot e resiliência do navegador:

| Chave | Onde é definida / usada | Mecanismo | Motivo para permanecer global |
|---|---|---|---|
| `kcm_auth_session_v1` | `core/services/auth.service.ts` | `localStorage` / `sessionStorage` | Limpeza de legado da sessão; não depende de usuário prévio. |
| `kcm_session_hint_v1` | `core/services/auth.service.ts` | `localStorage` | Sinalizador usado **no boot** para decidir se tenta `/auth/refresh` via cookie `HttpOnly` antes de existir `AuthUser`. |
| `kcm_session_refresh` | `core/services/auth.service.ts` | Web Locks API | Lock entre abas para evitar refresh simultâneo. |
| `kcm:api-warmup-last-success` | `core/services/api-warmup.service.ts` | `localStorage` | Timestamp do último `/health` bem-sucedido (estado do servidor/app, independe de usuário). |
| `kcm_chunk_reload_at_v1` | `core/utils/chunk-reload.helper.ts` | `sessionStorage` | Guard anti-loop de reload por erro de chunk (roda inclusive antes da DI existir). |
| `kcm_boot_retry` | `core/utils/boot.helper.ts` | Query param / `sessionStorage` | Guard de boot antes da inicialização do Angular. |
| `kcm_fatal_redirect_at_v1` | `core/services/resilience.service.ts` | `sessionStorage` | Trava anti-loop de redirecionamento para `/error`. |
| `kcm_support_feedback_unlock_v1` | `features/support/.../support-feedback-unlock.service.ts` | `sessionStorage` | Desbloqueio da página de suporte por senha de convite na sessão da aba. |
| `kcm:loading-tagline-bag`, `kcm:mascot-message-bag`, `kcm:mascot-figure-last` | `core/services/loading-taglines.config.ts`, `mascot-easter-egg.service.ts` | `localStorage` / `sessionStorage` | Sorteio visual sem repetição de frases/poses do mascote. |

### 2.3 Ponto de Atenção — Chaves Criptográficas (`CryptoKey` / Legado)

| Chave | Onde é definida / usada | Mecanismo | Decisão recomendada |
|---|---|---|---|
| `kcm_crypto_draft_session_key_v1` | `core/services/crypto-key-store.service.ts` | `IndexedDB` (`kcm_storage_db`) + `memory` | **Manter global por navegador (opção mais simples)** OU **escopar (`_user_<id>` / `_anonymous`)** para permitir apagar a chave na exclusão de conta sem invalidar o rascunho de outros usuários/visitante no mesmo navegador. |
| `kcm_session_crypto_key_v1` | `core/services/crypto.service.ts` | `sessionStorage` (legado) | Manter global apenas para migração/remoção de chave legada. |

---

## 3. Arquitetura Proposta

### 3.1 Helper Centralizado de Escopo de Chave

Criar um contrato único e puro (ex.: `core/storage/storage-key-scope.helper.ts` + integração opcional no `StorageService` / `BrowserStorageRepository`):

```ts
export const ANONYMOUS_STORAGE_SUFFIX = '_anonymous';
export const USER_STORAGE_SUFFIX_PREFIX = '_user_';

/**
 * Resolve o nome efetivo da chave no navegador aplicando o sufixo de identidade:
 * - Usuário autenticado (`userId` inteiro positivo): `<baseKey>_user_<id>`
 * - Visitante anônimo (`null` / `undefined`): `<baseKey>_anonymous`
 */
export function resolveScopedStorageKey(
  baseKey: string,
  userId?: number | null,
): string {
  const normalizedBase = baseKey.trim();
  if (typeof userId === 'number' && Number.isInteger(userId) && userId > 0) {
    return `${normalizedBase}${USER_STORAGE_SUFFIX_PREFIX}${userId}`;
  }
  return `${normalizedBase}${ANONYMOUS_STORAGE_SUFFIX}`;
}
```

**Regras do helper:**
1. Nunca concatenar `_user_` ou `_anonymous` manualmente dentro de componentes ou serviços de feature.
2. Garantir idempotência caso uma chave já venha com o sufixo esperado ou padronizar que serviços sempre passem a `baseKey` pura.
3. Fornecer também um helper de limpeza por escopo (`removeAllKeysWithSuffix(suffix, targets)`), essencial para exclusão de conta (`_user_<id>`) e limpeza de visitante (`_anonymous`).

### 3.2 Fluxo de Bootstrap e Troca de Sessão (Autenticação)

Como `ThemeService`, `I18nService` e `AccessibilityService` executam no `provideAppInitializer` **antes** do `AuthService` concluir o `/auth/refresh` inicial via cookie `HttpOnly`:

```mermaid
flowchart TD
    Boot["1. App Boot (user ainda desconhecido)"] --> ReadAnon["Lê preferências de *_anonymous (ou chave legada migrada)"]
    ReadAnon --> AuthResolve{"AuthService resolve sessão?"}
    AuthResolve -->|"Não (visitante)"| StayAnon["Permanece gravando e lendo em *_anonymous"]
    AuthResolve -->|"Sim (user.id = 19)"| Rehydrate["Reidrata preferências, chrome, perfil e autosave de *_user_19"]
    Rehydrate --> FallbackPref{"*_user_19 ainda não existe?"}
    FallbackPref -->|"Sim (para theme/lang/a11y)"| CopyAnon["Opcional: inicializa com *_anonymous / padrão do sistema"]
    FallbackPref -->|"Não"| UseUser["Usa valores próprios de *_user_19"]
```

**Eventos de ciclo de vida a tratar:**
1. **Login / Refresh inicial (`user.id = 19`):**
   - `UserProfileStateService` lê/grava apenas `kcm_user_profile_cache_enc_v1_user_19`.
   - `UserPreferencesRepository` / serviços consumidores (`ThemeService`, `I18nService`, `AccessibilityService`, `ChecklistChromePreferences`) passam a ler/gravar em `*_user_19`.
   - `ChecklistCloudAutosaveService` lê/grava `kcm_checklist_online_autosave_enabled_v1_user_19`.
2. **Logout (`user` volta a `null`):**
   - Limpa apenas estado em memória dos serviços autenticados (perfil em Signal, `accessToken`, respostas carregadas da nuvem).
   - **Não** apaga `*_user_19` do `localStorage` no logout simples (ou apaga apenas se política explícita exigir), mantendo os dados cifrados intactos caso o mesmo usuário faça login novamente, enquanto a interface volta imediatamente para `*_anonymous`.
3. **Troca direta de conta (`user.id = 19` → `user.id = 42`):**
   - Isolamento automático por chave (`*_user_19` vs. `*_user_42`), sem risco de vazar perfil, preferências ou chrome entre contas.
4. **Exclusão de conta (`DELETE /api/v1/account`):**
   - Remove **todas** as chaves terminadas em `_user_<id>` em `localStorage` e `sessionStorage` (e a chave em `IndexedDB` se optar por chave por usuário), deixando `*_anonymous` e outras contas intactas.

### 3.3 Migração Transparente das Chaves Legadas (Sem Sufixo)

Para não perder dados ou preferências já salvas em navegadores de usuários atuais quando a melhoria entrar em produção:

1. Ao tentar ler `<baseKey>_anonymous` (ou `<baseKey>_user_<id>`), se a chave escopada **não existir**, verificar se existe a chave legada `<baseKey>` (sem sufixo).
2. **Regras de segurança na migração:**
   - **Dados sem conteúdo sensível de conta** (`kcm_theme_v1`, `kcm_lang_v1`, `kcm_a11y_v1`, `kcm_checklist_chrome_v1`): migrar uma vez para `_anonymous` (no boot) e remover a chave legada.
   - **Perfil cifrado (`kcm_user_profile_cache_enc_v1`):** só migrar para `kcm_user_profile_cache_enc_v1_user_<id>` se, após decifrar, `payload.userId === user.id`. Caso contrário, descartar a legada.
   - **Rascunho cifrado (`kcm_checklist_autosave_enc_v1`):** se `ownerAccountId` estiver ausente, migrar para `_anonymous`; se `ownerAccountId` existir e bater com `user.id`, migrar para `_user_<id>`. Em ambos os casos, remover a legada após migração bem-sucedida.

### 3.4 Salvar a Edição Escolhida (Mínima ou Completa)

**Situação atual** (observada no teste de tela de 2026-12-25 e confirmada na leitura do código):

1. Ao iniciar o preenchimento, `confirmStartMode` grava em `kcm_checklist_state_v1` o modo e a categoria, mas **não a edição** (`ChecklistStateService.persistCurrentState`).
2. A edição só vai para o rascunho cifrado (`kcm_checklist_autosave_enc_v1`), que não é mantido sem respostas.
3. Ao recarregar sem respostas, `checklistFillGuard` libera a tela, porque há modo salvo, e a edição assume o valor inicial, `Minimal`.

Nenhuma resposta se perde, mas a pessoa pode preencher a edição errada sem perceber.

**Tratativa:** salvar a escolha em dois momentos, em lugares diferentes.

| Momento | O que salvar | Onde |
|---|---|---|
| Marcar ou desmarcar o cartão da edição no passo 1 (`onEditionToggled`) | Edição marcada; ao desmarcar, remover | `kcm_checklist_edition_choice_v1`, pelo `UserPreferencesRepository` |
| Abrir o preenchimento, migrar para a Completa, iniciar novo, importar ou restaurar | Edição em uso (`versionType`) | `kcm_checklist_state_v1`, junto do modo |

São dois registros porque marcar um cartão ainda não troca a edição em uso. Além disso, gravar a marcação em `kcm_checklist_state_v1` liberaria `/checklist/fill` sem a pessoa ter escolhido o modo.

**Qual edição vale ao recarregar**, nesta ordem:

1. A do preenchimento com respostas (rascunho local ou cópia da conta, pela regra de conflito atual).
2. A edição em uso salva em `kcm_checklist_state_v1`.
3. A Mínima, quando não há registro ou ele é inválido.

Em `/checklist`, sem respostas, o cartão já aparece marcado com a escolha salva. Com respostas, vale a edição do preenchimento, como hoje.

**Regras:**

- **A escolha salva nunca muda um preenchimento com respostas.** Migrar da Mínima para a Completa continua pedindo confirmação, e não há descida.
- **Validar na leitura:** aceitar só edição que o app preenche (`isFillableVersion`) e, no cartão, que esteja entre as oferecidas (`checklistVersions.offered`). Valor inválido é ignorado e removido, sem erro. O `0` (Mínima) é válido: não usar checagem *falsy*.
- **Ordem de carga:** definir a edição antes de carregar o catálogo, para não baixar a Mínima e trocar em seguida.
- **Registro antigo, sem `versionType`:** continua valendo como Mínima, sem perder o modo e a categoria.
- **Escopo:** as duas chaves seguem o sufixo `_user_<id>` / `_anonymous`. Hoje `resetAllAnswers` apaga `kcm_checklist_state_v1` no logout; ao aplicar o escopo, decidir junto com a regra de logout da seção 3.2.
- **Privacidade:** guardar só o número da edição (`0` ou `1`), sem respostas nem dado pessoal; não precisa de criptografia.

**A confirmar na implementação:** o comportamento com login. "Iniciar novo" cria o checklist na conta já com a edição, mas o teste foi feito só como visitante.

**Entrega independente:** esta tratativa não depende do sufixo de escopo e pode sair antes, com as chaves atuais.

---

## 4. Segurança, Privacidade e LGPD

- **Zero-PII no nome da chave:** o sufixo `_user_19` utiliza apenas o identificador numérico interno (`AuthUser.id`), nunca e-mail, apelido/login ou nome completo.
- **Criptografia mantida:** o sufixo isola o *namespace* da chave no navegador, mas dados sensíveis (perfil em cache e rascunhos locais) continuam obrigatoriamente cifrados com **Web Crypto AES-GCM 256-bit** (`StorageService` + `CryptoService`).
- **Dispositivos compartilhados:** mesmo que o usuário não exclua a conta no navegador público, o cache de perfil e rascunhos cifrados não fica legível em texto puro e não interfere na navegação anônima (`_anonymous`) nem em outro login (`_user_<outroId>`).

---

## 5. Plano de Implementação Sugerido (Em Blocos)

0. **Bloco 0 — Edição escolhida (independente, pode sair antes):**
   - Gravar e ler `versionType` em `kcm_checklist_state_v1` (`ChecklistStateService`).
   - Criar `kcm_checklist_edition_choice_v1` no `UserPreferencesRepository` e usá-la na tela de início (`ChecklistStartPageComponent`).
   - Testes Jest: recarregar sem respostas mantém a Completa; respostas da Mínima prevalecem sobre a escolha salva; valor inválido e registro antigo; desmarcar o cartão; rota de preenchimento continua fechada só com a marcação.
   - Conferir em tela, como visitante e com login.
1. **Bloco 1 — Infraestrutura de chaves escopadas:**
   - Criar `resolveScopedStorageKey` e utilitário de varredura/remoção por sufixo em `core/storage/`.
   - Expor acesso ao escopo ativo (Signal/callback de `AuthService.currentUser()?.id ?? null`) sem criar dependência circular com `StorageService`.
   - Cobrir com testes unitários Jest (escopo válido, `null`/`undefined`/inválido, limpeza seletiva por sufixo).
2. **Bloco 2 — Preferências e Chrome (`UserPreferencesRepository`):**
   - Aplicar escopo em `kcm_theme_v1`, `kcm_lang_v1`, `kcm_a11y_v1`, `kcm_checklist_chrome_v1` e `kcm_checklist_edition_choice_v1`.
   - Implementar reidratação no evento de mudança de usuário (`AuthService`) + migração única da chave legada sem sufixo.
3. **Bloco 3 — Perfil e Autosave (`UserProfileStateService`, `ChecklistLocalAutosaveService`, `ChecklistCloudAutosaveService`, `LocalStoragePersistenceService`):**
   - Aplicar escopo `_user_<id>` / `_anonymous` e migração segura validando `userId` / `ownerAccountId` do payload cifrado.
   - Atualizar `deleteAccount` para remover todas as chaves `*_user_<id>`.
4. **Bloco 4 — Validação completa:**
   - Testes Jest cobrindo multi-usuário no mesmo navegador, transição anônimo ↔ logado, exclusão de conta e migração legada.
   - Executar `tsc`, `prettier --check`, `check:i18n`, `test:ci` e `build:prod`.

---

## 6. Critérios de Aceite

- [ ] Toda chave de preferência ou cache de usuário no navegador termina com `_user_<id>` quando autenticada ou `_anonymous` quando visitante.
- [ ] Trocar de usuário ou sair para modo anônimo não sobrescreve nem mistura dados/preferências do escopo anterior.
- [ ] Exclusão de conta remove exclusivamente as chaves `*_user_<id>` da conta excluída, preservando `_anonymous` e eventuais outras contas.
- [ ] Chaves legadas sem sufixo existentes no navegador são migradas com segurança na primeira leitura (sem perda de tema/idioma/rascunho válido e sem vazamento entre contas).
- [ ] Chaves de bootstrap/infraestrutura (`kcm_session_hint_v1`, `kcm:api-warmup-last-success`, `kcm_chunk_reload_at_v1`, `kcm_fatal_redirect_at_v1`, etc.) permanecem globais conforme seção 2.2.
- [ ] Escolher a Completa, abrir o preenchimento e recarregar **sem responder nada** mantém a Completa, com as 185 perguntas e o mesmo modo.
- [ ] Marcar uma edição em `/checklist` e recarregar mantém o cartão marcado; desmarcar e recarregar mantém desmarcado.
- [ ] A edição salva nunca altera um preenchimento com respostas nem dispensa a confirmação de migrar ou iniciar novo.
- [ ] Edição salva inválida ou não oferecida é ignorada, e o checklist abre na Mínima sem erro.

---

## 7. Decisões Aprovadas e Progresso

Aprovadas pelo PO em 2026-12-25. Onde divergirem das seções anteriores, valem estas.

| # | Decisão |
|---|---|
| D1 | O logout apaga o rascunho e o perfil da conta e mantém as preferências e a navegação dela. Não toca em `_anonymous` nem em outras contas. |
| D2 | Após sessão expirada e recarga, o visitante não vê o rascunho da conta. Ele volta quando a mesma conta entrar. |
| D3 | Com rascunho do visitante e da conta, vale o mais recente. Se vencer o da conta, o do visitante permanece; se vencer o do visitante, ele é movido e substitui o da conta. |
| D4 | No logout, tema, idioma e acessibilidade voltam aos do visitante. |
| D5 | "Começar rápido" do dashboard continua abrindo a Mínima. |
| D6 | A escolha de edição é alinhada ao abrir o preenchimento e removida em "Apagar preenchimento". |
| D7 | `kcm_external_ux_mode_v1` recebe escopo e passa ao repositório de preferências. |
| D8 | Risco aceito: uma aba antiga pode regravar o rascunho de uma conta excluída em outra aba. |
| D9 | O logout continua limpando todo o `sessionStorage`. |
| D10 | A chave criptográfica do IndexedDB é global por navegador e não é apagada no logout nem na exclusão de conta. |
| D11 | Nova chave global `kcm_storage_scope_hint_v1`, só com o id numérico da conta, para o boot ler as preferências certas sem piscar. |

| Bloco | Entrega | Situação |
|---|---|---|
| 0 | Edição escolhida (Mínima ou Completa) | 🟨 iniciado em 2026-12-25 |
| 1 | Infraestrutura de escopo e limpeza na exclusão | ⬜ |
| 2 | Preferências, painéis e login externo | ⬜ |
| 3A | Rascunho, navegação e autosave | ⬜ |
| 3B | Cache do perfil | ⬜ |
| 4 | Documentação, validação oficial, QA e revisão | ⬜ |
