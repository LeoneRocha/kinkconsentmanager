# Levantamento Funcional e Técnico — Proteção Avançada de Tela (PWA) e Criptografia Ponta a Ponta (E2EE)

**Projeto:** KinkConsentManager · **Feature:** `ProtecaoAvancadaE2EE`  
**Versão:** 0.1 · **Criado em:** 25/12/2026  
**Status:** Levantamento inicial, aguardando as decisões do PO (seção 6). **Nada implementado.**  
**Origem:** desdobramento dos requisitos 3 e 4 (e marca d'água D9) de [ProtecaoCompartilhamentoExportacao](../ProtecaoCompartilhamentoExportacao/LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
**Planos:** [Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

> Este documento é a fonte única dos requisitos, regras, decisões (D1 a D12) e critérios de aceite (CA-01 a CA-14). Os planos apenas detalham a implementação. Nomes marcados como *proposta* ainda não existem no código.

---

## Sumário

1. [Resumo](#1-resumo)
2. [Estado atual do código](#2-estado-atual-do-código)
3. [Requisito 1: proteção de tela via Angular e PWA (sem app nativo)](#3-requisito-1-proteção-de-tela-via-angular-e-pwa-sem-app-nativo)
4. [Requisito 2: criptografia ponta a ponta (E2EE) reutilizável](#4-requisito-2-criptografia-ponta-a-ponta-e2ee-reutilizável)
5. [Escopo inicial vs. reuso futuro](#5-escopo-inicial-vs-reuso-futuro)
6. [Decisões](#6-decisões)
7. [Critérios de aceite](#7-critérios-de-aceite)
8. [Textos, idiomas e documentos institucionais](#8-textos-idiomas-e-documentos-institucionais)
9. [Privacidade, telemetria e governança](#9-privacidade-telemetria-e-governança)
10. [Fora de escopo](#10-fora-de-escopo)
11. [Histórico de revisões](#11-histórico-de-revisões)

---

## 1. Resumo

Esta feature trata duas frentes independentes e complementares de privacidade após a entrega de `ProtecaoCompartilhamentoExportacao`:

1. **Proteção de tela no celular via Angular e PWA instalado (sem app nativo):** mitigar capturas acidentais, miniaturas no alternador de apps (*app switcher*) e compartilhamento indevido de tela com **técnicas web/PWA reais** (véu de privacidade por ciclo de vida, marca d'água visual dinâmica e interceptação *best-effort* de atalhos), mantendo um **adaptador plugável** (`IScreenProtectionAdapter`) pronto para futura migração a wrapper nativo (ex.: Capacitor / `FLAG_SECURE` no Android).
2. **Criptografia Ponta a Ponta (E2EE) reutilizável:** criar um módulo genérico e agnóstico de domínio (`core/crypto/e2ee/` + envelope `KCM-E2EE-1`) para cifrar e decifrar payloads **inteiramente no navegador**, começando pelo **compartilhamento por link** (`/checklist/shared/:token#k=...`), mas desenhado desde o início para ser reaproveitado em futuros processos (contratos D/s, notas privadas, backups/exports cifrados e sincronização E2EE completa).

### 1.1. O que a entrega garante e o que não garante

| Frente | Garante | Não garante |
|---|---|---|
| **Tela (Angular + PWA)** | Oculta o conteúdo atrás de um véu quando a aba/app perde foco ou vai para segundo plano (evitando miniatura sensível no *app switcher*); exibe marca d'água visual discreta quando habilitada; intercepta atalhos comuns *best-effort* no desktop | Impedir captura de tela acionada pelo sistema operacional (Android/iOS) ou detectar de forma confiável que ela ocorreu em navegador/PWA; impedir foto com outro aparelho |
| **E2EE (`#k=`)** | O servidor, o banco, os logs e o cache **nunca** recebem a chave de decifragem nem o conteúdo E2EE em texto plano; payloads alterados ou com chave incorreta falham na autenticação `AES-GCM` | Impedir que quem recebeu o link completo (com `#k=`) copie ou fotografe o que vê; recuperar o conteúdo caso o dono perca o link completo com a chave |

> **Regra de comunicação:** nenhum texto da interface pode prometer bloqueio absoluto de captura de tela em navegador ou PWA.

---

## 2. Estado atual do código

| Área | Situação atual |
|---|---|
| `frontend/src/app/core/services/crypto.service.ts` | Já encapsula Web Crypto `AES-GCM` (256 bits) com chaves **não extraíveis** em `IndexedDB` (`CryptoKeyStoreService`) para o rascunho local de visitante |
| `frontend/src/app/shared/directives/content-protection.directive.ts` | Já bloqueia `copy`, `contextmenu` e `dragstart` quando `partnerExportBlocked` está ativo em `/checklist/shared/:token` |
| `frontend/public/site.webmanifest` | Manifesto PWA já existe e permite instalação (`standalone`) no celular e desktop |
| `frontend/src/app/features/checklist/pages/shared-checklist-page/` | Aplica `noindex, nofollow`, `no-referrer`, `user-select: none`, aviso no `@media print` e bloqueio de `Ctrl+P`/`Cmd+P` |
| `backend/.../UserKinkChecklistShare.cs` | Possui `IncludeProfile`, `AllowPartnerExport` (entregue em 24/12/2026) e snapshot de perfil em envelope `KCM1` (cifrado pelo servidor — **não** é E2EE) |
| `backend/.../SharedChecklistCacheService.cs` | Cache em memória campo a campo (`SharedChecklistCacheEntry`). Qualquer campo novo de E2EE precisa ser copiado em `MapToCacheEntry` e `MapFromCacheEntry` |

---

## 3. Requisito 1: proteção de tela via Angular e PWA (sem app nativo)

### 3.1. Limite técnico real das plataformas

Nenhuma API padrão da Web (nem em Chrome, Safari, Edge, Firefox ou PWA instalado) permite bloquear captura de tela do sistema operacional nem receber evento confiável quando ela ocorre.

| Plataforma | Bloqueio nativo de screenshot | O que Angular/PWA consegue fazer |
|---|---|---|
| Navegador mobile / desktop | Não existe API | Véu de privacidade em perda de foco/aba oculta, marca d'água visual e interceptação *best-effort* de atalhos |
| PWA instalado (`standalone`) | Não existe API (Android/iOS) | Mesmo conjunto acima + detecção de execução instalada (`display-mode: standalone` / `navigator.standalone`) para aplicar proteção com foco em app mobile |
| App nativo / Capacitor Android (futuro) | Sim (`FLAG_SECURE`) | Acionar via `IScreenProtectionAdapter` sem alterar as páginas Angular |
| App nativo / Capacitor iOS (futuro) | Sem bloqueio oficial; apenas detecção pós-captura / gravação | Acionar reação/véu via `IScreenProtectionAdapter` sem alterar as páginas Angular |
| Foto externa com outro aparelho | Impossível bloquear | Dissuasão apenas por marca d'água |

### 3.2. Estratégia adotada em Angular + PWA

1. **Detecção de modo instalado (PWA):** serviço *proposta* `ScreenPrivacyService` observa `(display-mode: standalone)` e `navigator.standalone` (Safari iOS), expondo `isInstalledPwa()` como `Signal<boolean>`.
2. **Véu de privacidade (`appScreenPrivacyShield` — *proposta*):** overlay opaco com fundo do tema e texto discreto (sem expor dados do checklist) ativado automaticamente quando:
   - `document.visibilityState === 'hidden'` (troca de aba, minimizar, abrir *app switcher*);
   - evento `blur` da janela (útil quando o sistema abre painel lateral, barra de notificação ou captura assistida em desktop/alguns celulares) — opcional via decisão `D2`;
   - evento `pagehide` (antes de persistir snapshot no *bfcache*).
   - Volta ao normal em `visibilitychange` (`visible`) / `focus`, com transição suave respeitando `prefers-reduced-motion`.
3. **Marca d'água visual dinâmica (*proposta* — D9):** camada `pointer-events: none; user-select: none; aria-hidden="true"` sobre a pré-visualização, repetindo de forma sutil e configurável o contexto (ex.: "Somente leitura", prefixo curto do token e data/hora de abertura), sem expor dados pessoais do dono ou do visitante.
4. **Atalhos *best-effort* no desktop:** quando habilitado, interceptar `PrintScreen` (limpando visualização temporariamente/ativando véu rápido, sem depender de sobrescrever área de transferência caso o navegador negue) e `Ctrl+Shift+S` / `Cmd+Shift+S` (quando aplicável). **Importante:** atalhos do SO (`Win+Shift+S`, `Cmd+Shift+3/4`, botões físicos no celular) não passam pelo DOM e não podem ser impedidos.
5. **Contrato de extensão nativa (`IScreenProtectionAdapter` — *proposta*):** token de injeção `SCREEN_PROTECTION_ADAPTER` com implementação padrão `WebPwaScreenProtectionAdapter` (Angular puro). No futuro, um wrapper nativo (Capacitor/Cordova/WebView) poderá prover `NativeScreenProtectionAdapter` com `FLAG_SECURE` no Android e listener de gravação/captura no iOS sem refatorar componentes.

### 3.3. Acessibilidade

- O véu de privacidade **não** é renderizado no DOM de leitura enquanto a página está visível e ativa.
- A marca d'água usa `aria-hidden="true"` para não poluir a navegação por leitor de tela (NVDA / VoiceOver / TalkBack).
- O contraste do checklist e o zoom continuam íntegros (opacidade baixa e calibrada nos 3 temas).

---

## 4. Requisito 2: criptografia ponta a ponta (E2EE) reutilizável

### 4.1. Escolha do modelo criptográfico

| Modelo | Protege do servidor/banco? | Veredito |
|---|:---:|---|
| Dados cifrados + chave temporária enviada pela mesma API | Não | **Descartado:** não é ponta a ponta real |
| **Chave simétrica aleatória no fragmento `#k=` do link** | **Sim** (fragmento `#` nunca é enviado ao servidor em requisições HTTP) | **Adotado como padrão (Fase 1)** |
| Chave derivada de senha combinada (`PBKDF2-SHA256`) | Sim (sem depender de `#`) | **Preparado no envelope (`kdf`)** para evolução futura / uso opcional em outros fluxos |

### 4.2. Contrato do envelope genérico `KCM-E2EE-1` (*proposta*)

Projetado para ser **independente de checklist**, reutilizável por qualquer feature do produto:

```json
{
  "v": 1,
  "alg": "AES-256-GCM",
  "purpose": "checklist-share",
  "iv": "<base64url 12 bytes>",
  "ct": "<base64url ciphertext + auth tag>",
  "kdf": null
}
```

- **Chave:** 32 bytes (256 bits) gerados por `crypto.getRandomValues`, codificados em Base64URL no fragmento `#k=<chave>`.
- **AAD (Additional Authenticated Data):** `kcm-e2ee:v1|<purpose>|<contextId>` (ex.: `kcm-e2ee:v1|checklist-share|<shareToken>`). Impede copiar um envelope cifrado de um link ou processo e colá-lo em outro sem que a decifragem falhe.
- **Formato de chave no código:** usar módulo dedicado `frontend/src/app/core/crypto/e2ee/` com funções/serviço puros (`encrypt`, `decrypt`, `generateLinkKey`, `parseFragmentKey`, `stripFragmentFromTelemetry`). **Não** altera `CryptoService` (que segue focado em chaves não extraíveis de rascunho local).
- **Extensibilidade:** o campo `purpose` permite reusar o mesmo formato em contratos D/s (`"contract-share"`), notas privadas (`"private-note"`), backups cifrados com senha (`"draft-backup"`, com `kdf: { name: "PBKDF2", hash: "SHA-256", iterations: ..., salt: "..." }`).

### 4.3. Como funciona no compartilhamento (escopo inicial)

1. **Dono ativa E2EE ao gerar o link** (ou em um novo link, pois links antigos sem E2EE continuam funcionando — `D1`):
   - O navegador gera a chave `K` (`256` bits).
   - Monta o payload JSON do compartilhamento no navegador (respostas públicas sem `origin`/`reviewStatus` + snapshot de perfil, se o dono optou por incluir).
   - Cifra com `E2eeCryptoService.encrypt(payload, { purpose: 'checklist-share', contextId: shareToken })`.
   - Envia apenas o envelope opaco `e2eePayload` e `e2eeVersion: 1` ao servidor. **O servidor nunca recebe `K`.**
   - A UI monta o endereço final `https://<host>/checklist/shared/<token>#k=<K>` e avisa claramente o dono de que **o link completo é a única chave de acesso** (o servidor não consegue recuperá-lo).
2. **Ordem do `shareToken` no AAD:** se o `POST` cria um token novo, a criação acontece em duas etapas simples ou o servidor aceita `shareToken` pré-gerado? **Decisão `D5`:** padrão adotado é **2 passos seguros** (servidor cria/valida o link e devolve `shareToken`; o cliente cifra com `contextId = shareToken` e envia `PUT /api/v1/checklists/current/share/e2ee-payload`), evitando que o cliente controle IDs/tokens e garantindo atomicidade na validação de completude.
3. **Quem abre o link (`/checklist/shared/:token#k=...`):**
   - Extrai `k` de `window.location.hash` **sem** enviar para telemetria, logs ou rotas do Angular.
   - Chama `GET /api/v1/shared-checklists/{token}` (que retorna `e2eeVersion: 1`, `e2eePayload`, `allowPartnerExport`, `expiresAtUtc`, `versionType`, `schemaVersion`, `language`).
   - Se `k` estiver ausente ou a decifragem falhar (`OperationError` / `InvalidAccessError`), exibe tela clara de **chave ausente ou inválida** sem vazar detalhes técnicos.
   - Se decifrar com sucesso, renderiza o checklist normalmente (respeitando `allowPartnerExport`, escudo de privacidade e marca d'água).
4. **Atualização do link quando o dono salva novas respostas:**
   - Como o servidor não consegue ler/recifrar o payload E2EE, o link E2EE exibe o **snapshot cifrado publicado pelo dono**.
   - Se o dono alterar respostas e salvar, a tela do dono informa que o link E2EE precisa ser atualizado (ex.: botão **"Atualizar cópia protegida"** usando a chave mantida **localmente** pelo dono, se ele optar por guardá-la em cofre local do navegador — `D4` — ou reenviando ao gerar novo link).
5. **Convivência com `allowPartnerExport`, cache e links antigos:**
   - Links criados antes desta entrega têm `E2eeVersion = 0` e funcionam exatamente como hoje.
   - O `allowPartnerExport` continua sendo um booleano público na linha do link (metadado de controle, não contém respostas).
   - O cache `SharedChecklistCacheService` guarda `E2eeVersion`, `E2eePayload` (opaco) e `E2eeUpdatedAtUtc` sem precisar decifrar nada.

---

## 5. Escopo inicial vs. reuso futuro

| Componente | Nesta feature (`ProtecaoAvancadaE2EE`) | Reuso futuro (sem reescrever o núcleo) |
|---|---|---|
| `core/crypto/e2ee/` (`KCM-E2EE-1`) | Compartilhamento por link (`purpose: 'checklist-share'`) | Contratos D/s, notas privadas, backup JSON com senha (`kdf`), sync E2EE |
| `ScreenPrivacyService` + `IScreenProtectionAdapter` | Página compartilhada (`/checklist/shared/:token`) e prévia opcional | Tela de preenchimento (`/checklist/fill`), perfil (`/profile`), futuro wrapper Capacitor/nativo |
| Véu de privacidade e marca d'água | Página compartilhada (quando habilitados) | Qualquer tela sensível do app |
| Backend `E2eeEnvelopeValidator` | Validação estrutural do `e2eePayload` no share | Qualquer endpoint futuro que armazene envelopes opacos `KCM-E2EE-1` |

---

## 6. Decisões

O PO ainda não respondeu. O **padrão assumido** permite planejar e pode mudar antes da implementação.

### 6.1. Precisam de resposta antes de começar

| # | Pergunta | Padrão assumido | Motivo | Confirmado |
|---|---|---|---|:---:|
| D1 | Links E2EE são **opcionais por link** (opt-in) ou obrigatórios em todo link novo? | Opcional (*opt-in*) por link | Não muda o fluxo atual de quem quer atualização automática pelo servidor nem perde compatibilidade | ⬜ |
| D2 | Ativar o véu de privacidade também no evento `blur` da janela (além de `visibilitychange`/`pagehide`)? | Sim em PWA/mobile; configurável no serviço | Cobre sobreposições e trocas de janela sem incomodar quem só muda foco no dev/desktop se ajustado | ⬜ |
| D3 | Marca d'água visual na página compartilhada: ligada sempre que a exportação estiver bloqueada, ou opção separada por link? | Ligada junto com o bloqueio de exportação (`allowPartnerExport === false`) e sempre sem PII | Menos botões na UI e coerente com a entrega anterior | ⬜ |
| D4 | Guardar a chave `#k=` do dono no dispositivo (para ele poder atualizar o snapshot E2EE sem gerar outro link)? | Não no servidor (nunca); opcional em `IndexedDB` local não extraível quando o usuário aceitar | Mantém Zero-Knowledge real no servidor e dá opção prática ao dono | ⬜ |
| D5 | Fluxo de criação do link E2EE em 2 passos (`POST` cria token → cliente cifra com `AAD=token` → `PUT .../share/e2ee-payload`)? | Sim | Mantém geração de token no servidor e garante `AAD` vinculado ao token definitivo | ⬜ |

### 6.2. Podem seguir o padrão

| # | Assunto | Padrão assumido | Confirmado |
|---|---|---|:---:|
| D6 | Escopo inicial do E2EE | Apenas compartilhamento por link; núcleo agnóstico em `core/crypto/e2ee/` | ⬜ |
| D7 | Derivação por senha (`PBKDF2`) | Apenas estrutura `kdf` reservada no envelope `KCM-E2EE-1`; UI de senha fica fora desta entrega | ⬜ |
| D8 | App nativo / Capacitor | Apenas interface `IScreenProtectionAdapter`; sem empacotar app nativo agora | ⬜ |
| D9 | Planos | Todos os planos podem usar E2EE e escudo de tela | ⬜ |
| D10 | Idiomas | `pt-BR`, `en-US` e `es-ES` | ⬜ |
| D11 | Limite de tamanho do `e2eePayload` | Até `512 KB` no validador estrutural do servidor | ⬜ |
| D12 | Termos, Política e Ajuda | Atualizar `helpSecShareBody` (explicar limite de screenshot no PWA e que a chave E2EE fica só no link); avaliar atualização de Política se E2EE for lançado para todos | ⬜ |

---

## 7. Critérios de aceite

| # | Critério | Testes |
|---|---|---|
| CA-01 | `ScreenPrivacyService` detecta corretamente modo PWA (`display-mode: standalone` / `navigator.standalone`) | FE-T01 |
| CA-02 | Véu de privacidade cobre a tela em `visibilitychange: hidden`, `pagehide` e (quando ativo) `blur`, e sai ao retornar o foco | FE-T02 |
| CA-03 | Marca d'água visual aparece apenas quando habilitada, tem `aria-hidden="true"` e nunca contém PII | FE-T03 |
| CA-04 | `IScreenProtectionAdapter` permite injetar adaptador nativo futuro sem alterar páginas | FE-T04 |
| CA-05 | `E2eeCryptoService` realiza round-trip `encrypt`/`decrypt` com `AES-256-GCM` + `AAD` e falha se `purpose`, `contextId`, `iv`, `ct` ou chave forem alterados | FE-T05 |
| CA-06 | `E2eeUrlFragmentHelper` lê e remove `#k=` com segurança e sanitiza URLs antes de telemetria/logs | FE-T06 |
| CA-07 | Dono gera link E2EE sem que a chave `#k=` trafegue em nenhuma chamada HTTP | FE-T07, BE-T05 |
| CA-08 | Servidor valida estrutura/tamanho/versão do envelope `KCM-E2EE-1` sem tentar decifrar e rejeita payload inválido com `422` | BE-T01, BE-T02 |
| CA-09 | `GET /api/v1/shared-checklists/{token}` devolve `e2eeVersion: 1` e `e2eePayload` sem `AnswersJson` em texto plano (inclusive via cache) | BE-T03, BE-T04 |
| CA-10 | Página compartilhada decifra e renderiza link E2EE válido; com `#k=` ausente ou inválida mostra mensagem clara de erro | FE-T08, FE-T09 |
| CA-11 | Links antigos (`E2eeVersion = 0`) continuam abrindo normalmente sem regressão | BE-T06, FE-T10 |
| CA-12 | Nenhuma requisição, log do backend ou evento de telemetria do frontend contém o fragmento `#k=` ou o payload em texto plano | FE-T11, BE-T05 |
| CA-13 | Migration sobre links existentes mantém `E2eeVersion = 0` e `E2eePayload = null` | BE-T07 |
| CA-14 | Textos nos 3 idiomas, sem prometer bloqueio absoluto de screenshot em navegador/PWA | FE-T12, BE-T08 |

---

## 8. Textos, idiomas e documentos institucionais

- Usar sempre "quem abrir o link" (nunca "parceiro" genérico nem "socio" em espanhol).
- Deixar explícito em todos os textos de proteção de tela que **no navegador/PWA o recurso oculta a tela em segundo plano e dificulta a cópia, mas não impede captura do sistema operacional**.
- Deixar explícito em todos os textos de E2EE que **o servidor não tem a chave** e que **perder o link completo impede abrir a cópia protegida**.
- Detalhes das chaves propostas ficam em [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md) e [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md).

---

## 9. Privacidade, telemetria e governança

- **Zero-Knowledge no E2EE:** o servidor nunca recebe `K`. `AnswersJson` público só não é enviado no `GET` quando `E2eeVersion >= 1`.
- **Telemetria e logs:** `TelemetryService` e qualquer logger **nunca** registram `window.location.hash` nem o texto do `e2eePayload`; logs de backend usam apenas prefixo do `ShareToken` e `E2eeVersion`.
- **Exclusão de conta (`R-GOV-ACCOUNT-DELETION`):** as novas colunas residem em `kink_consent.UserKinkChecklistShares`, já removida em cascata na exclusão da conta. Caso a opção `D4` armazene chave local de dono em `IndexedDB`, essa store **deve** ser limpa em `ChecklistAutosaveService.handleLogoutCleanup()` e `DeleteAccountPanelComponent.onConfirmDelete`.
- **Layout Clássico (`R-GOV-CLASSIC-LAYOUT`):** PDF e PNG não mudam (a marca d'água é apenas camada HTML de tela na visualização compartilhada).
- **Catálogo (`R-GOV-SCHEMA`):** sem impacto.

---

## 10. Fora de escopo

- Empacotar o app como aplicativo nativo (Capacitor, React Native, Flutter, Android/iOS store).
- Implementar `FLAG_SECURE` nativo real ou detecção de captura via API nativa iOS nesta entrega (apenas o contrato `IScreenProtectionAdapter`).
- Fluxo de UX com senha digitada (`PBKDF2`) — apenas reserva do campo `kdf` no envelope.
- Migrar o autosave/sync completo do checklist do usuário para E2EE (pode reutilizar `core/crypto/e2ee/` em feature futura).
- Alterar criptografia em repouso atual do servidor (`KCM1`) para checklists não-E2EE.
- Notificar o dono quando alguém abrir ou tirar screenshot do link.

---

## 11. Histórico de revisões

| Versão | Data | Mudança |
|---|---|---|
| 0.1 | 25/12/2026 | Criação da feature separada a partir dos requisitos 3, 4 e D9 de `ProtecaoCompartilhamentoExportacao` |
