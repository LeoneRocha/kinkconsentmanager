# Plano de Implementação Frontend — Proteção Avançada de Tela (PWA) e E2EE Reutilizável

**Projeto:** KinkConsentManager · **Feature:** `ProtecaoAvancadaE2EE`  
**Versão:** 0.1 · **Criado em:** 25/12/2026  
**Status:** Planejado, aguardando decisões do PO. **Nada implementado.**  
**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

> O frontend entrega dois blocos reutilizáveis — `core/crypto/e2ee/` (E2EE agnóstico de domínio) e `ScreenPrivacyService` + `IScreenProtectionAdapter` (proteção de tela PWA/web preparada para futuro wrapper nativo) — e os integra inicialmente ao compartilhamento do checklist.

---

## 1. Diretrizes

1. **Núcleo agnóstico de domínio:** `core/crypto/e2ee/` e `ScreenPrivacyService` não conhecem checklist, perfil nem rotas de exportação.
2. **Honestidade técnica:** nenhum texto promete bloqueio absoluto de captura de tela em navegador ou PWA.
3. **Blindagem de telemetria:** `window.location.hash` (fragmento `#k=`) **nunca** pode ser enviado ao `TelemetryService`, Application Insights ou logs de erro.
4. **Limpeza LGPD (`R-GOV-ACCOUNT-DELETION`):** se o armazenamento opcional da chave do dono (`D4`) for habilitado em `IndexedDB`, limpar obrigatoriamente em logout e exclusão de conta.
5. **Regras do projeto:** padrão 4+1 em componentes novos, `OnPush`, Signals, `inject()`, zero strings hardcoded (paridade `pt-BR`, `en-US`, `es-ES`).

---

## 2. Ondas

```mermaid
flowchart LR
  F0["PAE-F0 Núcleo E2EE e i18n"] --> F2["PAE-F2 Fluxo do dono"]
  F0 --> F3["PAE-F3 Página compartilhada"]
  F1["PAE-F1 Proteção de tela PWA"] --> F3
  F2 --> F4["PAE-F4 QA"]
  F3 --> F4
```

---

## 3. Arquivos-alvo (*proposta*)

Caminhos relativos a `frontend/src/`.

| Arquivo | Alteração |
|---|---|
| `app/core/crypto/e2ee/e2ee-envelope.model.ts` | **Novo** — contratos `E2eeEnvelopeV1`, `E2eeEncryptOptions`, `E2eeKdfParams` |
| `app/core/crypto/e2ee/e2ee-crypto.service.ts` e `.spec.ts` | **Novo** — `generateKey()`, `encrypt()`, `decrypt()` via Web Crypto `AES-256-GCM` + `AAD` |
| `app/core/crypto/e2ee/e2ee-url-fragment.helper.ts` e `.spec.ts` | **Novo** — leitura/gravação de `#k=`, remoção de fragmento para telemetria (`stripUrlFragment`) |
| `app/core/crypto/e2ee/index.ts` | **Novo** — barrel |
| `app/core/security/screen-protection.adapter.ts` | **Novo** — interface `IScreenProtectionAdapter`, token `SCREEN_PROTECTION_ADAPTER` e `WebPwaScreenProtectionAdapter` |
| `app/core/services/screen-privacy.service.ts` e `.spec.ts` | **Novo** — detecção PWA (`display-mode: standalone`), ciclo de vida (`visibilitychange`, `blur`, `pagehide`) e estado `isShielded` |
| `app/shared/components/screen-privacy-shield/*` | **Novo (4+1)** — overlay opaco com ícone/texto i18n quando `isShielded()` está ativo |
| `app/shared/components/screen-watermark/*` | **Novo (4+1)** — camada `aria-hidden="true"`, `pointer-events: none` e padrão diagonal discreto |
| `app/core/models/cloud-checklist.model.ts` | Campos E2EE em `ChecklistShareDto`, `CloudChecklistDto`, `SharedChecklistPublicDto` e `UpdateChecklistShareE2eePayloadRequest` |
| `app/core/services/checklist-cloud-api.service.ts` | `updateShareE2eePayload(payload)` (`PUT .../share/e2ee-payload`) |
| `app/features/export/components/export-share-panel/*` | Toggle opcional E2EE, aviso da chave única no link, cópia de URL com `#k=` e ação de atualizar cópia protegida |
| `app/features/export/pages/export-page/*` | Orquestrar fluxo em 2 passos (`POST` token → cifrar com `AAD=token` → `PUT e2ee-payload`) |
| `app/features/checklist/pages/shared-checklist-page/*` | Extrair `#k=`, decifrar payload E2EE, tratar chave ausente/inválida e acoplar `app-screen-privacy-shield` + `app-screen-watermark` |
| `app/core/services/telemetry.service.ts` | Garantir sanitização de `#` em page views e exceções (conferir interceptação antes de enviar) |
| `assets/i18n/pages/export/*.json` | Chaves do dono (E2EE + aviso de link completo) |
| `assets/i18n/pages/checklist/shared/*.json` | Chaves de chave ausente/inválida e véu de privacidade |
| `assets/i18n/pages/info/help/*.json` | Atualização de `helpSecShareBody` (3 idiomas) |

---

## 4. Detalhamento

### 4.1. PAE-F0: núcleo E2EE reutilizável (`core/crypto/e2ee/`)

- `E2eeEnvelopeV1`: `{ v: 1; alg: 'AES-256-GCM'; purpose: string; iv: string; ct: string; kdf: E2eeKdfParams | null }`.
- `E2eeCryptoService`:
  - `generateKeyBase64Url(): Promise<string>` — 32 bytes de `crypto.getRandomValues` em Base64URL (sem `=`, `+`, `/`).
  - `encrypt<T>(payload: T, keyBase64Url: string, context: { purpose: string; contextId: string }): Promise<E2eeEnvelopeV1>`.
  - `decrypt<T>(envelope: E2eeEnvelopeV1, keyBase64Url: string, context: { purpose: string; contextId: string }): Promise<T>`.
  - `AAD = TextEncoder.encode('kcm-e2ee:v1|' + purpose + '|' + contextId)`.
  - Validação de `v === 1`, `alg === 'AES-256-GCM'` e `purpose` antes de tentar decifrar.
- `E2eeUrlFragmentHelper`:
  - `readKeyFromHash(hash: string): string | null` (lê `#k=...` via `URLSearchParams`).
  - `appendKeyToUrl(baseUrl: string, keyBase64Url: string): string`.
  - `stripUrlFragment(url: string): string` (remove tudo a partir de `#`).

**Chaves i18n (*proposta*)** — sempre nos 3 idiomas (`pt-BR`, `en-US`, `es-ES`), sem prometer bloqueio absoluto:

| Namespace | Chave | Propósito |
|---|---|---|
| `pages/export` | `shareE2eeToggleLabel` | Ativar criptografia ponta a ponta neste link |
| `pages/export` | `shareE2eeToggleHint` | Explica que o servidor não tem a chave e que quem perder o link completo perde o acesso |
| `pages/export` | `shareE2eeKeyLostWarning` | Alerta exibido quando o link E2EE precisa ser atualizado mas a chave não está disponível neste aparelho |
| `pages/export` | `shareE2eeUpdateCopyButton` | Atualizar cópia protegida |
| `pages/export` | `shareE2eeBadge` | Protegido de ponta a ponta (o servidor não lê) |
| `pages/checklist/shared` | `sharedPrivacyShieldMessage` | Conteúdo ocultado enquanto o app/aba está em segundo plano |
| `pages/checklist/shared` | `sharedE2eeMissingKeyTitle` | Chave ausente no link |
| `pages/checklist/shared` | `sharedE2eeMissingKeyMessage` | Oriente a pessoa a usar o endereço completo enviado pelo dono |
| `pages/checklist/shared` | `sharedE2eeDecryptErrorMessage` | A chave não combina com os dados deste link ou o endereço foi alterado |
| `pages/checklist/shared` | `sharedWatermarkLabel` | Rótulo curto da marca d'água (ex.: "Somente leitura") |

### 4.2. PAE-F1: proteção de tela PWA/web reutilizável

- `ScreenPrivacyService`:
  - `isInstalledPwa = signal<boolean>(...)` (observa `matchMedia('(display-mode: standalone)')` + fallback `navigator.standalone`).
  - `isShielded = signal<boolean>(false)`.
  - `acquire(options?: { shieldOnBlur?: boolean; blockPrintScreen?: boolean }): () => void` — contador de consumidores ativos; libera listeners automaticamente quando o último sai da página (`DestroyRef`).
  - Aciona `IScreenProtectionAdapter.setEnabled(true/false)` para que um futuro app nativo (Capacitor) ative `FLAG_SECURE` no Android sem mudar os componentes.
- `ScreenPrivacyShieldComponent` (Dumb, 4+1, `OnPush`): overlay fixo em `z-index` alto com fundo opaco do tema e texto i18n quando `visible()` é `true`.
- `ScreenWatermarkComponent` (Dumb, 4+1, `OnPush`): grade repetida sutil de texto (`aria-hidden="true"`, `pointer-events: none`, `user-select: none`) com texto curto recebido por `input<string>()`.

### 4.3. PAE-F2: fluxo do dono em `/checklist/export`

- No `ExportSharePanelComponent`: opção *opt-in* (padrão conforme `D1`) para gerar o link com E2EE.
- Ao gerar com E2EE ligado (`D5` — 2 passos):
  1. `POST /api/v1/checklists/current/share` gera/obtém `shareToken`.
  2. Cliente gera `K`, monta o payload público local (respostas públicas sem `origin`/`reviewStatus` + perfil se incluído), cifra com `E2eeCryptoService.encrypt(..., { purpose: 'checklist-share', contextId: shareToken })`.
  3. Cliente envia `PUT /api/v1/checklists/current/share/e2ee-payload` (sem `K`).
  4. Monta `shareUrl = baseUrl + '#k=' + K` para cópia e compartilhamento nativo.
- Aviso persistente lembrando que a chave está **apenas no link** (e no cofre local do dono se `D4` for aprovado).
- Em falha no passo 3, oferecer tentativa novamente ou excluir o link incompleto para nunca deixar o dono com um endereço quebrado.

### 4.4. PAE-F3: página compartilhada (`/checklist/shared/:token#k=...`)

- No `ngOnInit`:
  - Lê `k` via `E2eeUrlFragmentHelper.readKeyFromHash(window.location.hash)`.
  - Ativa `ScreenPrivacyService.acquire(...)` (registrando cleanup em `DestroyRef`).
- Após resposta do `GET`:
  - Se `shared.e2eeVersion === 0` (ou ausente): fluxo atual inalterado.
  - Se `shared.e2eeVersion === 1`:
    - Se `k` estiver ausente → estado `'e2ee_missing_key'`.
    - Tenta decifrar com `E2eeCryptoService.decrypt(envelope, k, { purpose: 'checklist-share', contextId: currentToken })`.
    - Em falha → estado `'e2ee_decrypt_error'`.
    - Em sucesso → alimenta `answers` e `sharedProfileSection` em memória e exibe estado `'ready'`.
- Renderiza `<app-screen-watermark>` quando a marca d'água estiver ativa (`D3`) e `<app-screen-privacy-shield>` sempre que `screenPrivacy.isShielded()`.
- Confirma em `TelemetryService` que todas as URLs registradas passam por `stripUrlFragment`.

### 4.5. PAE-F4: testes Jest e roteiro manual

| # | Caso | Esperado |
|---|---|---|
| FE-T01 | `ScreenPrivacyService` com `display-mode: standalone` e `navigator.standalone` | `isInstalledPwa()` retorna `true`/`false` corretamente |
| FE-T02 | Eventos `visibilitychange: hidden`, `pagehide`, `blur` e retorno a `visible`/`focus` | `isShielded()` liga e desliga corretamente e limpa listeners no release |
| FE-T03 | `ScreenWatermarkComponent` | `aria-hidden="true"`, `pointer-events: none` e sem PII |
| FE-T04 | `IScreenProtectionAdapter` customizado injetado | `setEnabled(true/false)` chamado ao ativar/desativar proteção |
| FE-T05 | `E2eeCryptoService` round-trip e adulteração (`purpose`, `contextId`, `iv`, `ct`, chave) | Round-trip idêntico; qualquer adulteração rejeita a decifragem |
| FE-T06 | `E2eeUrlFragmentHelper` | Extrai `#k=` e `stripUrlFragment` remove `#` em qualquer URL |
| FE-T07 | Fluxo do dono gerando link E2EE | Nenhuma chamada HTTP contém a chave `#k=` |
| FE-T08 | Página compartilhada com `e2eeVersion: 1` e `#k=` válido | Decifra e renderiza checklist |
| FE-T09 | Página compartilhada com `e2eeVersion: 1` sem `#k=` ou com `#k=` errado | Exibe estado de erro claro sem exception não tratada |
| FE-T10 | Página compartilhada com `e2eeVersion: 0` | Comportamento atual inalterado |
| FE-T11 | Telemetria em página com `#k=` | Nenhum evento contém `#k=` |
| FE-T12 | `check:i18n` | 100% das chaves novas sincronizadas nos 3 idiomas |

Roteiro manual adicional:
- Android (Chrome + PWA instalado): abrir *app switcher*, alternar app, checar véu e marca d'água; validar que não há promessa falsa de bloqueio de screenshot nativo.
- iPhone (Safari + PWA na Tela de Início): alternar app, checar véu, conferir leitura no VoiceOver.
- Desktop (Chrome/Edge/Firefox): `blur`, troca de aba, impressão e cópia de link E2EE com `#k=`.

---

## 5. Riscos

| Risco | Mitigação |
|---|---|
| Dono perde o link completo e não consegue recuperar a chave | Aviso explícito na criação; opção `D4` para cofre local não extraível |
| `#k=` vazar em telemetria ou `Referer` | `stripUrlFragment` no `TelemetryService` e `no-referrer` já ativo na rota |
| `ScreenPrivacyShield` incomodar durante uso normal no desktop | Permitir ajuste de `shieldOnBlur` por decisão `D2` |
| Navegadores sem `crypto.subtle` (contexto não-HTTPS) | Detectar suporte antes de habilitar opção E2EE e informar erro claro |
