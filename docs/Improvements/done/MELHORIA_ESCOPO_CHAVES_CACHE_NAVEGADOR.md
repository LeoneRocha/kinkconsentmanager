# Melhoria: Escopo por Usuário e Visitante Anônimo nas Chaves de Cache/Storage do Navegador

**Documento:** Levantamento Funcional e Técnico de Melhoria  
**Escopo:** Frontend Angular 22 (`frontend/src/app/core/`)  
**Status:** Implementada e validada em 2026-12-26 (seção 7); D12 aguarda confirmação do PO
**Data:** 2026-12-25  
**Nota (2026-12-26):** a chave `kcm_a11y_v1`, citada neste documento, passou a `kcm_accessibility_v1`.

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
| `kcm_checklist_guest_declined_v1` **(nova)** | `core/services/checklist-local-autosave.service.ts` | `localStorage` | Só `_user_<id>`: `savedAt` do rascunho de visitante preterido pelo da conta, sem respostas (D12). |
| `kcm_checklist_autosave_enabled_v1` | `core/services/checklist-local-autosave.service.ts` | `localStorage` | Preferência booleana de autosave local isolada entre visitante (`_anonymous`) e contas (`_user_<id>`). |
| `kcm_checklist_online_autosave_enabled_v1` | `core/services/checklist-cloud-autosave.service.ts` | `localStorage` | Preferência booleana de autosave na nuvem por usuário (`_user_<id>`), com fallback `_anonymous` se alterada antes do login. |
| `kcm_checklist_state_v1` | `core/services/local-storage-persistence.service.ts` | `localStorage` | Navegação do preenchimento: modo de visualização, data da escolha e categoria aberta. Passa a guardar também a **edição em uso** (`versionType`, seção 3.4) e a respeitar o escopo ativo. |
| `kcm_checklist_edition_choice_v1` **(nova)** | `core/repositories/user-preferences.repository.ts` | `localStorage` | Edição **marcada** no passo 1 de `/checklist`, antes de abrir o preenchimento (seção 3.4). |
| `kcm_checklist_chrome_v1` | `core/repositories/user-preferences.repository.ts` | `localStorage` | Estado recolhido/expandido de **Visualização**, **Progresso** e **Legenda** no preenchimento. Cada conta e o visitante mantêm seu próprio estado visual. |
| `kcm_theme_v1` | `core/repositories/user-preferences.repository.ts` | `localStorage` | Tema selecionado (`sober`, `light`, `dark`). |
| `kcm_lang_v1` | `core/repositories/user-preferences.repository.ts` | `localStorage` | Idioma selecionado (`pt-BR`, `en-US`, `es-ES`). |
| `kcm_a11y_v1` | `core/repositories/user-preferences.repository.ts` | `localStorage` | Preferências de acessibilidade (áudio, legendas, contraste, escala de fonte, redução de movimento). |
| `kcm_external_ux_mode_v1` | `features/dashboard/components/auth-external-section/` | `localStorage` | Preferência de UX do bloco de login externo. |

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

### 2.3 Chaves Criptográficas (`CryptoKey` / Legado)

| Chave | Onde é definida / usada | Mecanismo | Decisão |
|---|---|---|---|
| `kcm_crypto_draft_session_key_v1` | `core/services/crypto-key-store.service.ts` | `IndexedDB` (`kcm_storage_db`) + `memory` | Global por navegador; não é apagada no logout nem na exclusão de conta (D10). Cifra os rascunhos e perfis de todas as contas e do visitante, então apagá-la os inutilizaria. |
| `kcm_session_crypto_key_v1` | `core/services/crypto.service.ts` | `sessionStorage` (legado) | Global, só para recifrar o rascunho antigo; removida quando nenhum rascunho depende dela. |

---

## 3. Arquitetura Proposta

### 3.1 Helper Centralizado de Escopo de Chave

Contrato único e puro em `core/storage/storage-key-scope.helper.ts`:

```ts
export function resolveScopedStorageKey(baseKey: string, userId: number | null): string;
export function isKeyOwnedBy(key: string, userId: number): boolean;
```

**Regras:**
1. Nunca concatenar `_user_` ou `_anonymous` à mão: o sufixo sai só do helper. Os serviços passam sempre a chave base.
2. Id que não seja inteiro positivo resulta em `_anonymous`.
3. O apagamento por conta é `ScopedStorageMaintenanceService.purgeUserScope(id)`, que usa `isKeyOwnedBy` (só chaves `kcm_*`; `_user_1` não casa com `_user_11`).

### 3.2 Fluxo de Bootstrap e Troca de Sessão (Autenticação)

Como `ThemeService`, `I18nService` e `AccessibilityService` executam no `provideAppInitializer` **antes** de o `AuthService` concluir o `/auth/refresh` inicial, o `StorageScopeService` mantém duas identidades:

- `userId`: conta confirmada pelo servidor; vale para dados sensíveis.
- `preferenceUserId`: conta confirmada ou, antes disso, a de `kcm_storage_scope_hint_v1` (D11), aceita só com a dica de sessão presente.

```mermaid
flowchart TD
    Boot["1. App Boot"] --> Hint{"Há dica de sessão e id salvo?"}
    Hint -->|"Sim"| ReadUser["Lê preferências de *_user_id"]
    Hint -->|"Não"| ReadAnon["Lê preferências de *_anonymous"]
    ReadUser --> Auth{"Refresh confirma a sessão?"}
    ReadAnon --> Login{"Login?"}
    Auth -->|"Sim"| Activate["Semeia conta sem preferências e reidrata sem gravar"]
    Auth -->|"Recusado (400/401/403)"| Back["Volta a *_anonymous"]
    Auth -->|"Rede, timeout ou 5xx"| Keep["Mantém as preferências do id salvo"]
    Login -->|"Sim"| Activate
```

**Eventos de ciclo de vida:**

1. **Login ou refresh:** preferências, navegação, perfil e rascunho passam a `*_user_<id>`. Conta sem nenhuma preferência no navegador herda do visitante tema, idioma, acessibilidade, painéis e as duas flags de autosave.
2. **Logout:** apaga o rascunho e o cache do perfil da conta, além de todo o `sessionStorage` (D1, D9). Preferências, navegação e edição marcada da conta ficam; a interface volta às do visitante (D4). `_anonymous` e outras contas não são tocados.
3. **Sessão expirada:** o cache do perfil da conta carregada é apagado. O rascunho fica na chave da conta, que o visitante não lê após recarregar, e volta quando a mesma conta entrar (D2).
4. **Troca direta de conta:** limpa só a memória; nada da conta anterior é apagado nem mostrado.
5. **Exclusão de conta:** remove todas as chaves `kcm_*` terminadas em `_user_<id>` em `localStorage` e `sessionStorage`. A chave criptográfica fica (D10).

### 3.3 Migração das Chaves Legadas (Sem Sufixo)

- **Preferências, painéis, navegação, flags de autosave, edição e modo do login externo:** movidas para `_anonymous` no primeiro acesso; se o destino já existe, ele prevalece e a legada é removida. No primeiro login, as semeáveis são movidas antes da herança.
- **Navegação:** respostas em texto puro de formatos antigos são descartadas na migração.
- **Perfil cifrado (`kcm_user_profile_cache_enc_v1`):** descartado, sem migrar. É só cache; o custo é um `GET`.
- **Rascunho cifrado (`kcm_checklist_autosave_enc_v1`):** vai para a chave do `ownerAccountId` declarado (sem dono, `_anonymous`); havendo os dois, vale o `savedAt` mais novo. Ilegível ou com falha de gravação, fica como está; só "Apagar preenchimento" e "Iniciar novo" o removem.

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

## 5. Plano de Implementação (Em Blocos)

0. **Bloco 0, edição escolhida:** `versionType` em `kcm_checklist_state_v1` e `kcm_checklist_edition_choice_v1` na tela de início.
1. **Bloco 1, infraestrutura:** `resolveScopedStorageKey`, `StorageScopeService` e `ScopedStorageMaintenanceService` (migração, herança e limpeza por sufixo).
2. **Bloco 2, preferências:** tema, idioma, acessibilidade, painéis, edição marcada e login externo, com reidratação na troca de escopo.
3. **Bloco 3A, rascunho, navegação e autosave:** escopo, migração do rascunho e resolução de conflito entre visitante e conta.
4. **Bloco 3B, cache do perfil:** sempre `_user_<id>`, legado descartado.
5. **Bloco 4, documentação, validação, QA e revisão:** `tsc`, `prettier --check`, `check:i18n`, `test:ci` e `build:prod`.

---

## 6. Critérios de Aceite

Marcados os cobertos por teste automatizado; os demais dependem de conferência em tela.

- [x] Toda chave de preferência ou cache de usuário no navegador termina com `_user_<id>` quando autenticada ou `_anonymous` quando visitante (o cache do perfil só existe com `_user_<id>`).
- [x] Trocar de usuário ou sair para modo anônimo não sobrescreve nem mistura dados/preferências do escopo anterior.
- [x] Exclusão de conta remove exclusivamente as chaves `*_user_<id>` da conta excluída, preservando `_anonymous` e eventuais outras contas.
- [x] Chaves legadas sem sufixo são migradas na primeira leitura, sem perda de tema, idioma ou rascunho válido e sem vazamento entre contas; o cache de perfil legado é descartado.
- [x] Chaves de bootstrap/infraestrutura (`kcm_session_hint_v1`, `kcm:api-warmup-last-success`, `kcm_chunk_reload_at_v1`, `kcm_fatal_redirect_at_v1`, etc.) permanecem globais conforme seção 2.2.
- [x] Escolher a Completa, abrir o preenchimento e recarregar **sem responder nada** mantém a Completa, com as 185 perguntas e o mesmo modo.
- [x] Marcar uma edição em `/checklist` e recarregar mantém o cartão marcado; desmarcar e recarregar mantém desmarcado.
- [x] A edição salva nunca altera um preenchimento com respostas nem dispensa a confirmação de migrar ou iniciar novo.
- [x] Edição salva inválida ou não oferecida é ignorada, e o checklist abre na Mínima sem erro.

---

## 7. Decisões Aprovadas e Progresso

D1 a D11 foram aprovadas pelo PO em 2026-12-25. A D12 foi definida na correção da revisão e aguarda confirmação do PO. Onde divergirem das seções anteriores, valem estas.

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
| D12 | **(aguarda confirmação do PO)** Quando o rascunho da conta vence por D3, a chave `kcm_checklist_guest_declined_v1_user_<id>` guarda o `savedAt` do rascunho de visitante preterido. Enquanto ele tiver essa data, a conta não o reivindica; alterado pelo visitante, volta a ser candidato. O logout não apaga o marcador. |

| Bloco | Entrega | Situação |
|---|---|---|
| 0 | Edição escolhida (Mínima ou Completa) | ✅ 2026-12-25: chaves atuais, sem sufixo; tsc, Jest e Prettier verdes; conferência em tela (visitante e login) fica para o QA |
| 1 | Infraestrutura de escopo e limpeza na exclusão | ✅ 2026-12-25: helper, escopo de sessão, manutenção e limpeza na exclusão; chaves atuais ainda sem sufixo e migração não executada no boot; tsc, Jest (core, profile, app.config) e Prettier verdes |
| 2 | Preferências, painéis e login externo | ✅ 2026-12-25: preferências, painéis, edição e login externo com escopo e reidratação sem gravação; flags de autosave seguem sem sufixo até o 3A; tsc, Jest (core, features, app.config) e Prettier verdes |
| 3A | Rascunho, navegação e autosave | ✅ 2026-12-25: rascunho, navegação e flags com escopo, migração das chaves sem sufixo, D2, D3, D9 e D10; tsc, Jest (core, features, app.config) e Prettier verdes; conferência em tela fica para o QA |
| 3B | Cache do perfil | ✅ 2026-12-25: cache só em `_user_<id>`, legado descartado, gravação em voo barrada; tsc, Jest (core, features, layouts, app.config) e Prettier verdes; conferência em tela fica para o QA |
| 4 | Documentação, validação oficial, revisão e QA | ✅ 2026-12-26; 2780 testes Jest; revisão e QA em navegador aprovados |
