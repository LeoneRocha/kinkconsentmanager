# Plano de Implementação — Frontend: Proteção de Dados, Snapshots e Links Seguros

**Projeto:** KinkConsentManager · **Frontend:** `frontend/` (Angular 22, standalone + signals, Jest)  
**Base:** `LEVANTAMENTO_FUNCIONAL_TECNICO.md` e `PLANO_IMPLEMENTACAO_BACKEND.md` (desta pasta)  
**Data:** 08/12/2026 · **Status:** Planejado

**Convenção:** **(existente)** = arquivo ou componente que já existe; **(nova)** = a criar.

---

## 1. Situação atual relevante

| Item | Arquivo (existente) | Observação |
|---|---|---|
| Painel de compartilhamento | `features/export/components/export-share-panel/export-share-panel.component.ts` | `shareUrl`, `copyShareUrl`, `isShareEnabled` |
| API do dono | `core/services/checklist-cloud-api.service.ts` | `POST/PATCH/DELETE …/checklists/current/share` |
| API pública | `core/services/shared-checklist-api.service.ts` | `GET api/v1/shared-checklists/{token}` |
| Página pública | `features/checklist/pages/shared-checklist-page/*` | rota `${APP_ROUTE_SEGMENTS.checklistShared}/:token` (`checklist.routes.ts`) |
| Interceptor | `core/interceptors/auth.interceptor.ts` | `PUBLIC_SHARED_CHECKLIST_REGEX` (não envia JWT na rota pública) |
| Sessão | `core/services/auth.service.ts` | `accessToken`/`refreshToken` em signal |
| Rascunho de visitante | `core/services/checklist-local-autosave.service.ts` + `core/services/crypto.service.ts` | AES-GCM em `localStorage`; chave **extraível** em `sessionStorage` (`kcm_session_crypto_key_v1`) |
| Meta global | `src/index.html` | `robots=index, follow`, `referrer=strict-origin-when-cross-origin` |
| Privacidade | `features/info/pages/privacy-page` | texto da política |

---

## 2. Mudanças

### FE-1 — Links: snapshot, revogação e expiração

1. **Fluxo "Compartilhar"** (`export-share-panel`):
   - deixar claro que o link é uma **foto do momento**: "Alterações futuras no checklist não aparecem neste link. Para compartilhar a versão nova, gere um novo link.";
   - mostrar a data da captura (`CapturedAtUtc`, que vem no DTO novo).
2. **Seletor de validade:** "sem expiração", 24 h, 7 dias, 30 dias. Disponível também no Free, conforme o backend (`ExpiresAtUtc`).
3. **Lista de links** (nova, ou evolução do painel):
   - rótulo (`Label`), criado em, expira em, último acesso (`LastAccessedAtUtc`), status (ativo/expirado/revogado);
   - botão **Revogar** com confirmação (`modal-factory.service` / `confirm-dialog`, existentes), **em todos os planos**.
4. **Exibição única do link:** com o token guardado só em hash, o servidor não consegue mostrar o link de novo. A UI deve:
   - exibir o link e o botão Copiar **logo após criar ou regenerar**, com o aviso "guarde este link; por segurança ele não poderá ser exibido novamente";
   - não guardar o link em `localStorage`/`sessionStorage` nem em estado persistente; ficar só em memória no componente;
   - oferecer "Gerar novo link" (regenerar) em vez de "mostrar link".
5. **Compatibilidade:** os links antigos (Guid) e os novos (base64url, 43 caracteres) usam a mesma rota `:token`. O `PUBLIC_SHARED_CHECKLIST_REGEX` já aceita qualquer segmento. Atualizar os testes.

### FE-2 — Página pública do link

- **`noindex`:** adicionar `meta robots = noindex, nofollow` via `Meta` service ao entrar na `SharedChecklistPageComponent` e remover ao sair. O backend também envia `X-Robots-Tag`.
- **Referrer:** meta `referrer = no-referrer` na página do link, para o token não vazar para recursos externos. Considerar também `no-referrer` global, já que não há analytics.
- **Sem recursos de terceiros** (fontes, imagens externas) nessa página.
- **Remover o token da barra de endereço** depois de carregar: `history.replaceState` para uma URL neutra, mantendo o token só em memória. Isso reduz a exposição em histórico e captura de tela. Avaliar o impacto no recarregamento (recarregar pediria o link de novo).
- **Opcional (fase futura):** token no fragmento (`/c#<token>`). O fragmento não vai para o servidor nem para logs de acesso; a página lê o `location.hash` e chama a API com o token no corpo/cabeçalho. Exige endpoint `POST` no backend, então está fora do escopo inicial.
- **Mensagem única de erro:** 404 → "Link indisponível (expirado, revogado ou inválido)", sem distinguir o motivo.
- **Erros/telemetria:** nunca registrar a URL completa da página do link em logs de erro do cliente.

### FE-3 — Sessão e armazenamento

- **Confirmar em `auth.service.ts`** se o refresh token é persistido (por exemplo em `localStorage` via `storage.service.ts`):
  - se for, avaliar a mudança para **cookie `HttpOnly; Secure; SameSite=Strict`** emitido pelo backend (mudança coordenada com `AuthController.refresh`);
  - no mínimo, manter só em memória + `sessionStorage`, com logout limpando tudo.
- **Rascunho de visitante:**
  - gerar a chave AES-GCM como **não extraível** (`extractable: false`) e guardá-la em **IndexedDB** (o objeto `CryptoKey` é armazenável sem exportar), em vez de exportar para `sessionStorage`;
  - migração: na primeira carga, se existir `kcm_session_crypto_key_v1`, decifrar o rascunho com ela, recifrar com a chave nova e apagar a antiga.
- **Logout/exclusão de conta:** limpar `sessionStorage`, rascunhos locais e caches de estado (`checklist-state.service`, `checklist-session.service`).

### FE-4 — Consentimento e privacidade (LGPD)

- **Cadastro (`auth-register-form`) e primeiro login externo (`auth-external-section`):** caixa de consentimento **específico e destacado** para dados sensíveis (vida sexual), com link para a política. Enviar `consentVersion` ao backend.
- **Perfil (`profile-page`):** aviso de que os dados são cifrados e de que o nome de exibição pode ser um apelido (sugerir não usar o nome real).
- **"Incluir perfil no link"** (`IncludeProfile`): explicar exatamente o que será exibido, com pré-visualização.
- **Conta:** botões "Exportar meus dados" (endpoint novo) e "Excluir conta" (já existe), com texto sobre o que é apagado, inclusive links e snapshots.
- **`privacy-page`:** atualizar com:
  - criptografia por registro;
  - hash dos identificadores;
  - retenção;
  - encarregado e contato;
  - direitos do titular.

### FE-5 — Tipos e serviços

- **`ChecklistShareDto` (modelo TS):** novos campos `capturedAtUtc`, `expiresAtUtc`, `revokedAtUtc`, `lastAccessedAtUtc`, `status`. O `shareUrl`/`token` passa a vir **apenas** na resposta de criação/regeneração.
- **`checklist-cloud-api.service.ts`:** `listShares()`, `revokeShare(id)`, `updateShare(id, { label, expiresAtUtc, includeProfile })`, conforme os contratos finais do backend.
- **Strings i18n** (pt-BR, en-US, es-ES) em `assets/i18n`.

---

## 3. Testes (Jest)

- Painel: link exibido só após criar/regenerar; não persiste em storage; revogar chama a API e atualiza a lista; seletor de validade.
- Página pública: aplica `noindex`/`no-referrer` e remove ao sair; mensagem única para 404; `replaceState` remove o token da URL; interceptor não envia JWT.
- Crypto: chave não extraível; migração da chave antiga do `sessionStorage`; rascunho legível depois da migração.
- Consentimento: obrigatório no cadastro e no primeiro login externo; versão enviada.
- Cobertura conforme `docs/Frontend/COVERAGE AND TEST/`.

## 4. Ordem

Acompanha as fases do backend:
- **FE-3** (storage) pode começar já;
- **FE-1, FE-2 e FE-5** junto com a Fase 4 do backend (snapshots/tokens);
- **FE-4** com a Fase 5 (consentimento/exportação).
