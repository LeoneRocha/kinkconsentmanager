# Plano de Implementação — Backend: Novas Práticas e Grupos

> .NET 10 (`backend/Core/KinkConsentManager.Core` e `backend/APIs/KinkConsentManager.API`) · 02/01/2027 · Regras (`RN-*`) no [levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md).
> **Nota:** os trechos de código ilustram o desenho esperado; nenhum arquivo de código-fonte foi alterado.

## 1. Visão geral do impacto

O backend já carrega o catálogo embutido (`EmbeddedChecklistCatalogProvider.cs`), valida o JSON via `ChecklistCatalogParser.cs`, projeta a Edição Simplificada via `SimplifiedCatalogProjection.cs` e valida respostas salvas via `UpsertUserKinkChecklistRequestValidator.cs`. Portanto, a maior parte da entrega no backend é **extensão retrocompatível do parser/DTO do catálogo** e **sincronização do arquivo embutido `checklist-v1-complete.json`**.

## 2. Etapas de implementação (`B1 → B5`)

### B1 — Estender DTOs e parser do catálogo para flags de sensibilidade e aviso de risco
- **Arquivos:**
  - `backend/Core/KinkConsentManager.Core/Domain/DTOs/Checklists/ChecklistSchemaDefinition.cs` (DTO de item/grupo)
  - `backend/Core/KinkConsentManager.Core/Infrastructure/Schemas/ChecklistCatalogParser.cs`
- **Alterações:**
  - Aceitar propriedades opcionais no item JSON: `sensitivityFlags` (array de strings conhecidas: `financial_risk`, `hygiene_health`, `high_risk_rack`, `emotional_intensity`) e `riskNoticeKey` (string opcional de chave i18n).
  - Manter leitura tolerante (campos ausentes = lista vazia / `null`) para não quebrar `checklist-v1.json` (Mínima) nem versões anteriores (`supersedes`).
  - Validar que, se `sensitivityFlags` contiver `financial_risk`, `riskNoticeKey` não pode ser vazio.
  - Garantir que mensagens de erro do parser continuem citando apenas posição e regra, **nunca o conteúdo do catálogo**.

### B2 — Atualizar o catálogo embutido (`checklist-v1-complete.json`) e verificar `SimplifiedCatalogProjection`
- **Arquivos:**
  - Recurso embutido do catálogo em `backend/Core/KinkConsentManager.Core/Infrastructure/Schemas/` (sincronizado com `frontend/src/assets/schemas/checklist-v1-complete.json`).
  - `backend/Core/KinkConsentManager.Core/Infrastructure/Schemas/SimplifiedCatalogProjection.cs`
- **Alterações:**
  - Atualizar `schemaVersion` para `3.2` (mantendo `supersedes` com `3.1` e anteriores para compatibilidade com payloads/links já persistidos).
  - Inserir os 109 novos itens com `questionUid` único (`question_<uuid>`), `type: 3` (`ScaleMatrix`), `origin: 0` e `rolePairId` coerente com o grupo/prática.
  - Caso novos grupos (`grp_body_visual_fetishes`, `grp_protocols_service`) sejam aprovados em DP-01, incluí-los com `groupUid` único (`group_<uuid>`) e `order` definido.
  - Confirmar que `SimplifiedCatalogProjection.Apply` mantém os 331 itens `ScaleMatrix` e preserva `sensitivityFlags` e `riskNoticeKey` na projeção.

### B3 — Validação de respostas e compatibilidade de links compartilhados
- **Arquivos:**
  - `backend/Core/KinkConsentManager.Core/Domain/Validators/Checklists/UpsertUserKinkChecklistRequestValidator.cs`
  - `backend/Core/KinkConsentManager.Core/Infrastructure/Caching/SharedChecklistCacheService.cs`
- **Verificações:**
  - Garantir que payloads antigos (sem os 109 novos `questionUid`) continuem válidos no `PUT /api/v1/checklists/current` e no `GET /api/v1/shared-checklists/{token}`.
  - Verificar limites de tamanho de payload (`answersJson` cifrado em `KCM1` no `jsonb`) considerando o crescimento de 241 → 350 respostas (~+45% no JSON de respostas).
  - Garantir invalidação/reload automático do `ChecklistSchemaCatalog.cs` no startup da nova versão.

### B4 — Localização da API (se aplicável)
- **Pasta:** `backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/`
- Textos das perguntas e avisos de risco são resolvidos no frontend via i18n (`questions/{lang}.json`); registrar apenas eventuais novas chaves genéricas de erro de validação.

### B5 — Testes automatizados (xUnit)
- **Projetos:** `KinkConsentManager.Core.Tests` e `KinkConsentManager.API.Tests`
1. `ChecklistCatalogParserTests`: parse bem-sucedido do `checklist-v1-complete.json` v3.2 com 350 itens (331 de escala), sem UIDs/`id` duplicados, e validação de `sensitivityFlags`/`riskNoticeKey` (incluindo Findom).
2. `SimplifiedCatalogProjectionTests`: projeção resulta em exatamente 331 itens `ScaleMatrix` e mantém flags de risco.
3. `ChecklistCompatibilityTests`: checklist salvo em v3.1 (241 itens) continua abrindo em `GET /api/v1/checklists/current` e `GET /api/v1/shared-checklists/{token}` sem erro.
4. Teste de paridade de UIDs entre Mínima (51) e Completa.

## 3. Riscos e mitigações

| Risco | Mitigação |
|---|---|
| Divergência entre o `checklist-v1-complete.json` do frontend e o recurso embutido do backend | Rodar teste de paridade no CI validando contagem e conjunto exato de UIDs entre ambos |
| Aumento do payload de respostas cifradas | Medir tamanho de um checklist 100% preenchido (350 itens) em teste de integração |
| Quebra de links compartilhados antigos | Garantir `supersedes` com `3.1` e testar desserialização de snapshot antigo |
