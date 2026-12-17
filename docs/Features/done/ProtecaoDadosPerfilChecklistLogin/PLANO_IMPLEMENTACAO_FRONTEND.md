# Plano de Implementação — Frontend, em Ondas

**Projeto:** KinkConsentManager · **Frontend:** `frontend/` (Angular 22, standalone + signals, Jest)  
**Base:** `LEVANTAMENTO_FUNCIONAL_TECNICO.md` e `PLANO_IMPLEMENTACAO_BACKEND.md` (mesma pasta, mesma numeração de Ondas)  
**Data:** 08/12/2026 · **Status:** Planejado

**Convenção:** **(existente)** = já existe no repositório; **(nova)** = a criar. Caminhos relativos a `frontend/src/app/`.

**Regra das ondas:** as ondas 1 a 9 **só adicionam** (campos opcionais, componentes novos, flags de interface). Qualquer remoção de código de compatibilidade do frontend acontece na **Onda 10**.

---

## 1. Resumo por onda

| Onda | Frontend |
|---|---|
| 1 | Nenhuma mudança (login externo continua enviando o `id_token`) |
| 2 | Nenhuma mudança (o servidor devolve `AnswersJson` já decifrado) |
| 3 | Nenhuma mudança (DTOs de perfil iguais) |
| 4 | Nenhuma mudança (o servidor devolve apelido e nome do perfil já decifrados, iguais aos de hoje) |
| **5** | **Tela de expiração do compartilhamento (principal entrega de frontend)** |
| 6 | Lista de links, aviso de "foto do momento", revogação |
| 7 | Nenhuma (só cabeçalhos do servidor) |
| 8 | Sessão (refresh token) e chave do rascunho de visitante; `noindex`/`no-referrer` na página pública |
| 9 | Consentimento, exportar meus dados, textos de privacidade |
| 10 | Remover códigos de compatibilidade do frontend (seção 8) |

---

## 2. Arquivos reais envolvidos

| Item | Arquivo (existente) | Observação |
|---|---|---|
| Painel de compartilhamento | `features/export/components/export-share-panel/export-share-panel.component.{ts,html,scss}` | inputs `shareUrl`, `isShareEnabled`, `canEditShareMetadata`, `shareLabel`, `shareExpiresAtUtc`, `shareIncludeProfile`; seletor de validade na criação (`showCreateExpiresOptions`, `draftCreateExpiresPreset`) e seção de rótulo/validade; `<select id="share-create-expires-preset">` com `none/30/60/90/custom` |
| Página de exportação | `features/export/pages/export-page/export-page.component.{ts,html}` | hospeda o painel |
| Modelos | `core/models/cloud-checklist.model.ts` | `ChecklistShareExpiresPreset = 'none' \| '30' \| '60' \| '90' \| 'custom'`, `GenerateChecklistShareRequest`, `UpdateChecklistShareMetadataRequest`, `ChecklistShareDto`, `SharedChecklistPublicDto` |
| API do dono | `core/services/checklist-cloud-api.service.ts` | `POST/PATCH/DELETE .../checklists/current/share` |
| Autosave | `core/services/checklist-autosave.service.ts` e `checklist-cloud-autosave.service.ts` | expõem `shareExpiresAtUtc`; atualizam rótulo/expiração |
| API pública | `core/services/shared-checklist-api.service.ts` | `GET api/v1/shared-checklists/{token}` |
| Página pública | `features/checklist/pages/shared-checklist-page/*` | rota `${APP_ROUTE_SEGMENTS.checklistShared}/:token` (`features/checklist/checklist.routes.ts`) |
| Interceptor | `core/interceptors/auth.interceptor.ts` | `PUBLIC_SHARED_CHECKLIST_REGEX` |
| Sessão | `core/services/auth.service.ts` + `core/services/storage.service.ts` | `AUTH_SESSION_STORAGE_KEY = 'kcm_auth_session_v1'`; `setLocal` persiste `user`, `accessToken`, `refreshToken`, `expiresAtUtc` |
| Rascunho de visitante | `core/services/checklist-local-autosave.service.ts` + `core/services/crypto.service.ts` | AES-GCM 256; chave extraível guardada em `sessionStorage` (`SESSION_CRYPTO_KEY_STORAGE = 'kcm_session_crypto_key_v1'`) |
| Textos | `assets/i18n/pages/export/{pt-BR,en-US,es-ES}.json` | já existem `shareExpiresField`, `shareExpiresNone`, `shareExpires30/60/90`, `shareExpiresCustom`, `shareMetadataSection`, `shareSaveMetadata`, `shareSaveMetadataSuccess` |
| Meta global | `src/index.html` | `robots=index, follow`, `referrer=strict-origin-when-cross-origin` |
| Política | `features/info/pages/privacy-page` | |

---

## 3. Onda 4 — Nome do perfil e apelido de login

Nenhuma mudança no frontend. O apelido de login e o nome do perfil são criptografados só em repouso; o backend decifra e devolve os valores normalmente nas respostas HTTPS (decisão do usuário). Não há criptografia no navegador.

---

## 4. Onda 5 — Tela de tempo de expiração do compartilhamento

**Dependência de backend:** presets `1` e `7`, validação de `custom` (mínimo 1 hora, máximo `MaxDays`), `ShareStatus`/`ShareExpiredAtUtc`/`ServerUtcNow` e a flag de plano (`PLANO_IMPLEMENTACAO_BACKEND.md`, Onda 5). A tela funciona com o contrato atual e usa os campos novos quando existirem.

### 4.1 Seletor de validade (criação e alteração)

- **Opções, nesta ordem:** `1 dia`, `7 dias`, `30 dias`, `60 dias`, `90 dias`, `Data personalizada`, `Sem expiração` (por último, com texto de alerta: "o link vale até você revogá-lo").
- `ChecklistShareExpiresPreset` passa a incluir `'1'` e `'7'`. Os rótulos novos entram em `assets/i18n/pages/export/*.json` (pt-BR, en-US, es-ES): `shareExpires1`, `shareExpires7`, `shareExpiresNoneWarning`.
- **Data personalizada:** campo de data e hora **no fuso local**, com `min` = agora + 1 h e `max` = hoje + `MaxDays`; ao enviar, converter para UTC ISO (`expiresAtUtc`). Mostrar o fuso (ex.: "horário de Brasília") e a data resultante por extenso.
- O padrão da criação continua `none` (como hoje), exceto se a flag de produto mudar.

### 4.2 Estado do link e contagem regressiva

- Distintivo: **Ativo**, **Expira em breve** (menos de 24 h), **Expirado**, **Revogado** (usa `ShareStatus`).
- Texto: "Expira em 12/12/2026 14:30 (em 4 dias)". A contagem usa `ServerUtcNow` quando disponível; senão, o relógio do navegador. Atualização por `signal` com timer a cada minuto (parando quando o componente é destruído).
- **Link expirado:** mensagem "Seu link expirou em ...", botão **Gerar novo link** e o seletor já aberto.
- **Free:** o novo link é gravado no mesmo compartilhamento; antes de confirmar, mostrar "O link anterior deixará de funcionar".
- **Pago:** o novo link cria outro compartilhamento; os anteriores continuam no histórico com o estado deles.

### 4.3 Alterar e remover a expiração

- Na seção de rótulo e validade existente (`shareMetadataSection`): mostrar a validade atual selecionada, botão **Salvar** (`shareSaveMetadata`) e ação **Remover expiração** (envia `expiresPreset = 'none'`) com confirmação (`ModalFactoryService`/`ConfirmDialogComponent`, existentes).
- Ao **diminuir** a validade, avisar: "Quem tem o link perderá o acesso em ...".
- Ao salvar, mostrar `shareSaveMetadataSuccess` e atualizar o painel.

### 4.4 Regra de plano na tela

- A escolha de expiração está **habilitada em todos os planos** (decisão do usuário). O código atual desabilita pela regra `canEditShareMetadata` (`maxShares > 1`, hoje sempre `false`); o campo continua no DTO por compatibilidade, mas a tela deixa de usá-lo para esconder o seletor.
- **Cartão único (Free):** um cartão com o link atual, estado e validade; ações **Gerar novo link**, **Alterar validade** e **Revogar**.
- **Lista com histórico (Pago):** lista dos compartilhamentos com filtros **Ativos**, **Expirados**, **Revogados**, todos; ação **Revogar** por linha; **Gerar novo link** cria outro.
- A tela decide entre cartão e lista por um campo de capacidade do servidor (`maxActiveShares` *(campo proposto, a definir no backend)*), não por regra fixa no frontend.
- Downgrade de Pago para Free (D-11, a confirmar): se o backend marcar os links antigos como revogados, a lista mostra o estado **Revogado**.
- Em erro de validação do servidor (400/422), mapear os códigos `InvalidExpiresPreset` e `InvalidCustomExpires` para mensagens traduzidas.

### 4.5 Página pública (efeito da expiração)

- Link expirado, revogado ou inexistente → **mesma mensagem** ("Link indisponível: pode ter expirado, sido revogado ou estar incorreto"), sem distinguir o motivo. Mensagem em `assets/i18n/pages/checklist/shared/*`.

### 4.6 Acessibilidade e UX

- `label` ligado ao `select`; `aria-live="polite"` para a mensagem de estado; foco volta ao botão depois de salvar; os textos do tempo restante têm equivalente por extenso para leitor de tela.

### 4.7 Flag e rollback

- Flag de interface `ShareExpirationUiV2` (ambiente/`environment`). Desligada = painel anterior. Os campos novos do DTO são opcionais, então não há quebra de contrato.

### 4.8 Testes (Jest)

- Painel: renderiza as 7 opções na ordem; `custom` exige data futura e respeita `min`/`max`; converte o horário local em UTC; seletor habilitado nos dois planos; remover expiração pede confirmação; estado Ativo/Expira em breve/Expirado/Revogado; Free mostra cartão único e confirma que o link anterior deixa de funcionar; Pago mostra lista com histórico e filtros; contagem regressiva com relógio simulado (fake timers).
- Serviços: `GenerateChecklistShareRequest`/`UpdateChecklistShareMetadataRequest` enviam o preset certo; mapeamento de erros.
- Página pública: mensagem única para 404.
- i18n: as chaves novas existem nos 3 idiomas (já há testes de paridade de i18n no projeto *(confirmar)*).

### 4.9 Critérios de pronto

Escolher, alterar, remover e ver a expiração na tela, conforme o plano; mensagens corretas nos 3 idiomas; testes verdes e cobertura mantida (`docs/Frontend/COVERAGE AND TEST/`).

---

## 5. Onda 6 — Lista de links e snapshot

- Aviso na criação: "Este link é uma **foto do momento**. Alterações futuras no checklist não aparecem nele. Para compartilhar a versão nova, gere um novo link." Mostrar a data da captura.
- **Lista de links** (nova, no painel; no Free vira o cartão único da seção 4.4): rótulo, criado em, expira em, data da captura, último acesso (`LastAccessedAtUtc`), estado; botão **Revogar** com confirmação, em todos os planos. Revogar não apaga: o link fica como **Revogado** no histórico.
- **Testes:** revogar chama a API e atualiza a lista; Free mantém um único link; Pago lista expirados e revogados.

## 6. Onda 8 — Sessão e armazenamento

- **Achado:** `AuthService` guarda `accessToken` e `refreshToken` em `localStorage` (`kcm_auth_session_v1`). Passar para: refresh token em cookie `HttpOnly; Secure; SameSite=Strict` (coordenado com `AuthController`), access token só em memória; no mínimo, `sessionStorage` e logout que limpa tudo.
- **Rascunho de visitante:** `CryptoService.generateKey()` passa a gerar chave **não extraível** (`extractable: false`) guardada em IndexedDB; migração: se existir `kcm_session_crypto_key_v1`, decifrar o rascunho com ela, recifrar com a chave nova e apagar a antiga.
- **Página pública:** `Meta` service aplica `noindex, nofollow` e `referrer = no-referrer` ao entrar em `SharedChecklistPageComponent` e remove ao sair; sem recursos de terceiros; `history.replaceState` para tirar o token da barra de endereço depois de carregar (avaliar o impacto no recarregamento). Opcional futuro: token no fragmento `#`.
- **Logout/exclusão de conta:** limpar `sessionStorage`, rascunhos e caches (`checklist-state.service`, `checklist-session.service`).
- **Testes:** sessão não vaza para `localStorage`; migração da chave antiga; metas aplicadas e removidas.

## 7. Onda 9 — Consentimento e privacidade (LGPD)

- Consentimento **específico e destacado** (dados sensíveis, "vida sexual") em `auth-register-form` e no primeiro login externo (`auth-external-section`), com link para a política; enviar `consentVersion`.
- **Perfil:** aviso de que os dados são cifrados e de que o nome de exibição pode ser um apelido.
- **"Incluir perfil no link":** pré-visualização do que será exibido.
- **Conta:** **Exportar meus dados** (endpoint novo) e **Excluir conta** (existente), com texto do que é apagado (links e snapshots).
- **`privacy-page`:** criptografia por registro, hash dos identificadores, retenção, encarregado e contato, direitos do titular.

## 8. Onda 10 — Limpeza do frontend

- Remover o suporte ao preset anterior da interface (flag `ShareExpirationUiV2`). O `ShareToken` continua sendo devolvido pelo servidor como hoje (decisão do usuário: o token de compartilhamento não precisa ser hash).
- **Testes:** suíte Jest completa e varredura por referências removidas.

## 9. Ordem

A Onda 5 pode entrar assim que o backend publicar os presets novos (ou até antes, com o contrato atual). A Onda 6 do frontend (lista de links e snapshot) acompanha o backend. A Onda 8 é independente e pode ser feita a qualquer momento. A Onda 10 só depois das demais.
