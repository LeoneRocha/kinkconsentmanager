# Plano de Implementação — Backend: Famílias, Níveis e Resultados Visuais

> .NET 10 (`backend/Core/KinkConsentManager.Core` e `backend/APIs/KinkConsentManager.API`) · 02/01/2027 · Regras (`RN-*`) no [levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md).
> **Nota:** os trechos de código ilustram o desenho esperado; nenhum arquivo de código-fonte foi alterado.

## 1. Visão geral do impacto

O cálculo dos **Resultados Visuais** (donut de áreas e barras de papéis) e a lógica de **revelação progressiva** rodam **100% no cliente (local-first)**, preservando o modelo de privacidade e reduzindo custo de CPU na API. O papel do backend nesta feature é:
1. Estender o contrato do catálogo (`ChecklistSchemaDefinition` e `ChecklistCatalogParser`) para suportar `families[]` e campos hierárquicos opcionais por item (`familyUid`, `hierarchyLevel`, `parentQuestionUid`, `isSexual`, `specialTaste`).
2. Validar a integridade referencial do grafo de famílias no startup/parse (sem ciclos, todo `familyUid` e `parentQuestionUid` válidos).
3. Garantir que a persistência de respostas (`answersJson` em `KCM1`) e os links compartilhados (`UserKinkChecklistShare`) permaneçam **100% retrocompatíveis**.

## 2. Etapas de implementação (`B1 → B4`)

### B1 — Estender DTOs e parser do catálogo (`schemaVersion: 3.3`)
- **Arquivos:**
  - `backend/Core/KinkConsentManager.Core/Domain/DTOs/Checklists/ChecklistSchemaDefinition.cs` (adicionar `ChecklistFamilyDefinition` e coleção `Families`)
  - `backend/Core/KinkConsentManager.Core/Infrastructure/Schemas/ChecklistCatalogParser.cs`
- **Validações obrigatórias no parser:**
  - Prefixos de UID: `family_<uuid>` para `familyUid`.
  - Todo `family.groupUid` deve existir em `groups[]`.
  - Todo `family.parentQuestionUid` deve existir em `items[]` e pertencer ao mesmo `familyUid` com `hierarchyLevel == 1`.
  - Todo `item.familyUid` (quando informado) deve apontar para uma família existente; `item.parentQuestionUid` não pode apontar para si mesmo nem formar ciclos.
  - `revealMinLevel` aceita inteiros entre `1` e `5` (padrão `2`).
  - Retrocompatibilidade: se `families` estiver ausente (ex.: `checklist-v1.json` Mínima), tratar como lista vazia sem erro.

### B2 — Preservar metadados de família na `SimplifiedCatalogProjection`
- **Arquivo:** `backend/Core/KinkConsentManager.Core/Infrastructure/Schemas/SimplifiedCatalogProjection.cs`
- Garantir que a projeção da Simplificada mantenha `Families` filtradas apenas às famílias que possuem itens `ScaleMatrix` remanescentes (todas as 34 famílias propostas são de escala).

### B3 — Persistência de respostas e compartilhamento (sem quebra de contrato)
- **Arquivos a revisar:**
  - `backend/Core/KinkConsentManager.Core/Domain/Validators/Checklists/UpsertUserKinkChecklistRequestValidator.cs`
  - `backend/Core/KinkConsentManager.Core/Domain/Entities/UserKinkChecklistShare.cs`
  - `backend/Core/KinkConsentManager.Core/Infrastructure/Caching/SharedChecklistCacheService.cs`
- Como as respostas continuam indexadas por `questionUid`, **não é necessária nenhuma migration de banco de dados** para suportar famílias e níveis.
- **Fase Posterior (Resultados Visuais):** opcionalmente, adicionar flag booleana `IncludeVisualSummary` (padrão `true`) na configuração de `UserKinkChecklistShare` caso o titular deseje escolher se quem abre o link vê os gráficos de áreas/papéis calculados no cliente a partir das respostas já compartilhadas.

### B4 — Testes automatizados (xUnit)
- `ChecklistCatalogParserFamilyTests`: testa catálogo válido com 34 famílias, rejeição de `familyUid` inexistente, rejeição de ciclo em `parentQuestionUid` e tolerância de catálogo sem `families` (Mínima).
- `SimplifiedCatalogProjectionTests`: verifica preservação de `Families` e metadados hierárquicos.
- `SharedChecklistCompatibilityTests`: garante leitura intacta de links criados antes da v3.3.
