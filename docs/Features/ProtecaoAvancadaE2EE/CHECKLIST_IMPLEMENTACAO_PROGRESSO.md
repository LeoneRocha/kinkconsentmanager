# Checklist de Implementação e Progresso — Proteção Avançada de Tela (PWA) e E2EE Reutilizável

**Projeto:** KinkConsentManager · **Feature:** `ProtecaoAvancadaE2EE`  
**Versão:** 0.1 · **Criado em:** 25/12/2026  
**Status geral:** ⬜ Implementação não iniciada (0 de 41 tarefas). Documentação inicial pronta.  
**Próximo passo:** o PO responde às [decisões D1 a D5](./LEVANTAMENTO_FUNCIONAL_TECNICO.md#61-precisam-de-resposta-antes-de-começar).  
**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Plano Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md)

**Legenda:** ⬜ não iniciado · 🟨 em andamento · ✅ concluído · ⛔ bloqueado

> Atualizar este arquivo no início (🟨) e no término (✅, com data) de cada bloco, junto com o painel.

---

## 1. Ondas

```mermaid
flowchart LR
  DEC["Decisões do PO"] --> B0
  DEC --> F0
  DEC --> F1
  subgraph BE ["Backend"]
    B0["PAE-B0 Contratos"] --> B1["PAE-B1 Persistência"] --> B2["PAE-B2 Validador, domínio e cache"] --> B3["PAE-B3 Testes"]
  end
  subgraph FE ["Frontend"]
    F0["PAE-F0 Núcleo E2EE e i18n"] --> F2["PAE-F2 Fluxo do dono"]
    F0 --> F3["PAE-F3 Página compartilhada"]
    F1["PAE-F1 Proteção de tela PWA"] --> F3
    F2 --> F4["PAE-F4 QA"]
    F3 --> F4
  end
  B3 --> INT["INT Integração e fechamento"]
  F4 --> INT
```

---

## 2. Painel

| Trilha | Tarefas | Concluídas | Status |
|---|:---:|:---:|:---:|
| Documentação (PAE-W0) | 4 | 4 | ✅ |
| Decisões do PO | 1 | 0 | ⬜ |
| PAE-B0 Contratos | 4 | 0 | ⬜ |
| PAE-B1 Persistência | 3 | 0 | ⬜ |
| PAE-B2 Validador, domínio e cache | 5 | 0 | ⬜ |
| PAE-B3 Testes backend | 4 | 0 | ⬜ |
| PAE-F0 Núcleo E2EE e i18n | 5 | 0 | ⬜ |
| PAE-F1 Proteção de tela PWA | 4 | 0 | ⬜ |
| PAE-F2 Fluxo do dono | 4 | 0 | ⬜ |
| PAE-F3 Página compartilhada | 4 | 0 | ⬜ |
| PAE-F4 QA frontend | 3 | 0 | ⬜ |
| INT Integração e fechamento | 4 | 0 | ⬜ |
| **Total sem a documentação** | **41** | **0** | **0%** |

---

## 3. Tarefas

### PAE-W0: documentação

- ✅ `PAE-01` Levantamento funcional e técnico (25/12/2026)
- ✅ `PAE-02` Plano backend (25/12/2026)
- ✅ `PAE-03` Plano frontend (25/12/2026)
- ✅ `PAE-04` Checklist de progresso (25/12/2026)

### Decisões

- ⬜ `PAE-05` Respostas do PO registradas em [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md#6-decisões) (D1–D12)

### PAE-B0: contratos

- ⬜ `PAE-06` `E2eeVersion`, `E2eePayload` e `E2eeUpdatedAtUtc` em `UserKinkChecklistShare`
- ⬜ `PAE-07` Campos E2EE nos DTOs + `UpdateChecklistShareE2eePayloadRequestDto`
- ⬜ `PAE-08` Endpoint `PUT /api/v1/checklists/current/share/e2ee-payload` em `ChecklistsController`
- ⬜ `PAE-09` Chaves `Checklist.ShareE2eeUpdated` e `Checklist.ShareE2eeInvalid` nos 3 `.resx`

### PAE-B1: persistência

- ⬜ `PAE-10` Configuração EF (`HasDefaultValue((short)0)` + `HasSentinel((short)0)`, `jsonb`) e teste do modelo (`BE-T07`)
- ⬜ `PAE-11` Migration `AddShareE2eePayload` gerada pelo EF Core (`Up` e `Down` conferidos)
- ⬜ `PAE-12` Aplicação e conferência no PostgreSQL (links antigos com `E2eeVersion = 0`)

### PAE-B2: validador, domínio e cache

- ⬜ `PAE-13` `IE2eeEnvelopeValidator` e `E2eeEnvelopeValidator` reutilizáveis (`KCM-E2EE-1`, limite `512 KB`)
- ⬜ `PAE-14` `UpdateChecklistShareE2eePayloadValidator`
- ⬜ `PAE-15` `UpdateShareE2eePayloadAsync` + limpeza de E2EE ao regenerar ou reaproveitar linha no plano gratuito
- ⬜ `PAE-16` `GetSharedByTokenAsync` omitindo `AnswersJson`/`Profile` em texto plano quando `E2eeVersion >= 1`
- ⬜ `PAE-17` `SharedChecklistCacheEntry` e `SharedChecklistCacheService` copiando os campos E2EE na ida e na volta

### PAE-B3: testes backend

- ⬜ `PAE-18` `E2eeEnvelopeValidatorTests` (`BE-T01`, `BE-T02`)
- ⬜ `PAE-19` `SharedChecklistCacheServiceTests` (`BE-T03`)
- ⬜ `PAE-20` `UserKinkChecklistShareE2eeTests` (`BE-T04`, `BE-T06`, `BE-T08`)
- ⬜ `PAE-21` `ShareE2eeApiIntegrationTests` (`BE-T05`) + `dotnet build` e `dotnet test` sem falhas

### PAE-F0: núcleo E2EE e i18n

- ⬜ `PAE-22` `e2ee-envelope.model.ts` (`E2eeEnvelopeV1`, `E2eeKdfParams`)
- ⬜ `PAE-23` `e2ee-crypto.service.ts` (`AES-256-GCM` + `AAD` reutilizável)
- ⬜ `PAE-24` `e2ee-url-fragment.helper.ts` (`#k=` + `stripUrlFragment`)
- ⬜ `PAE-25` Sanitização de fragmento `#` em `TelemetryService`
- ⬜ `PAE-26` Modelos em `cloud-checklist.model.ts`, `checklist-cloud-api.service.ts` e chaves i18n nos 3 idiomas (`pages/export`, `pages/checklist/shared`, `helpSecShareBody`)

### PAE-F1: proteção de tela PWA

- ⬜ `PAE-27` `IScreenProtectionAdapter`, `SCREEN_PROTECTION_ADAPTER` e `WebPwaScreenProtectionAdapter`
- ⬜ `PAE-28` `ScreenPrivacyService` (detecção PWA `standalone`, `visibilitychange`/`blur`/`pagehide`)
- ⬜ `PAE-29` `ScreenPrivacyShieldComponent` (padrão 4+1, `OnPush`)
- ⬜ `PAE-30` `ScreenWatermarkComponent` (padrão 4+1, `OnPush`, `aria-hidden="true"`, sem PII)

### PAE-F2: fluxo do dono

- ⬜ `PAE-31` Opção *opt-in* de E2EE e selo em `ExportSharePanelComponent`
- ⬜ `PAE-32` Orquestração em 2 passos em `ExportPageComponent` (`POST` → cifrar com `AAD=token` → `PUT e2ee-payload`)
- ⬜ `PAE-33` Montagem e cópia do link completo com `#k=` + aviso de chave única no link
- ⬜ `PAE-34` Atualização de cópia protegida (e limpeza LGPD em logout/exclusão caso `D4` salve chave local)

### PAE-F3: página compartilhada

- ⬜ `PAE-35` Leitura de `#k=` e decifragem client-side em `SharedChecklistPageComponent`
- ⬜ `PAE-36` Estados de erro claros para chave ausente ou inválida (sem vazar detalhes)
- ⬜ `PAE-37` Integração de `app-screen-privacy-shield` e `app-screen-watermark` (combinável com `appContentProtection`)
- ⬜ `PAE-38` Garantia de compatibilidade com links `E2eeVersion = 0`

### PAE-F4: QA frontend

- ⬜ `PAE-39` Testes Jest `FE-T01` a `FE-T12`
- ⬜ `PAE-40` `tsc` (app e spec), Prettier, `check:i18n`, `test:ci` e `build:prod`
- ⬜ `PAE-41` Roteiro manual em Android (Chrome + PWA), iPhone (Safari + PWA), desktop e leitor de tela

### INT: integração e fechamento

- ⬜ `PAE-42` Fluxo ponta a ponta com PostgreSQL: criar link E2EE, conferir ausência de texto plano no banco/cache/API, abrir com `#k=` válido e inválido
- ⬜ `PAE-43` Regressão de links antigos (`E2eeVersion = 0`) e de `/checklist/export` do dono
- ⬜ `PAE-44` Atualizar documentos vivos (`README.md`, `ARCHITECTURE.md`, `README-TECNICO.md`, `CHANGELOG.md`)
- ⬜ `PAE-45` Revisão final, stage parcial conforme [GIT_STAGING_GUIDELINES.md](../../GIT_STAGING_GUIDELINES.md) e mover pasta para `done/` com autorização do PO

---

## 4. Critério de pronto

- [ ] `CA-01` a `CA-14` do [levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md#7-critérios-de-aceite) atendidos.
- [ ] Nenhuma requisição, log ou telemetria registra o fragmento `#k=`.
- [ ] Suítes backend e frontend sem falhas.
- [ ] Textos nos 3 idiomas sem promessa de bloqueio absoluto de captura de tela em navegador/PWA.
- [ ] Nenhum commit, push, branch ou PR automático (`R-GOV-GIT`).

---

## 5. Notas

- **25/12/2026:** documentação inicial criada a partir dos requisitos 3, 4 e D9 de [ProtecaoCompartilhamentoExportacao](../ProtecaoCompartilhamentoExportacao/LEVANTAMENTO_FUNCIONAL_TECNICO.md). Nenhum código alterado.
- **Reuso previsto:** `core/crypto/e2ee/` (`KCM-E2EE-1`), `IE2eeEnvelopeValidator` e `ScreenPrivacyService` / `IScreenProtectionAdapter` nascem desacoplados para serem reaproveitados em contratos D/s, notas privadas, backups com senha (`PBKDF2`) e futuro wrapper nativo (Capacitor / `FLAG_SECURE`).
