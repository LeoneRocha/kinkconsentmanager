# Plano de Implementação — Backend: Modo Mapeamento

> .NET 10 (`backend/Core/KinkConsentManager.Core` e `backend/APIs/KinkConsentManager.API`) · 02/01/2027 · Regras no [levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md).
> **Nota:** os trechos de código ilustram o desenho esperado; nenhum arquivo de código-fonte foi alterado.

## 1. Visão geral do impacto

Assim como a Edição Simplificada (`Simplified = 4`), o **Modo Mapeamento (`Mapping = 5`)** reutiliza o catálogo da Completa (`checklist-v1-complete.json` v3.3) via projeção em memória e armazena respostas no mesmo payload cifrado `KCM1` (`answersJson`), sem exigir novas tabelas no banco de dados.

## 2. Etapas de implementação (`B1 → B5`)

### B1 — Estender enums congelados e transições de edição
- **Arquivos:**
  - `backend/Core/KinkConsentManager.Core/Domain/Enums/ChecklistVersionType.cs`: adicionar `Mapping = 5` (nunca renumerar `0..4`).
  - `backend/Core/KinkConsentManager.Core/Domain/Enums/ChecklistViewModeType.cs`: adicionar `Mapping = 4`.
  - `ChecklistVersionTransitions` (onde estiver centralizada a regra de upgrade/migração entre edições): permitir migração preservando respostas entre `Mapping (5)` e `Complete (1)`.

### B2 — Projeção `MappingCatalogProjection`
- **Arquivo novo:** `backend/Core/KinkConsentManager.Core/Infrastructure/Schemas/MappingCatalogProjection.cs` (espelho de `SimplifiedCatalogProjection.cs`).
- **Comportamento:**
  - Recebe o catálogo `Complete` (v3.3) e filtra apenas `Type == ChecklistQuestionType.ScaleMatrix`.
  - Mantém `Families`, `hierarchyLevel`, `parentQuestionUid`, `isSexual`, `specialTaste`, `sensitivityFlags` e `riskNoticeKey`.
  - Define `ValidScales = { Enjoy (4), Favorite (5) }` e `VersionType = ChecklistVersionType.Mapping`.
- Registrar em `ChecklistSchemaCatalog.cs` para que `GetByVersion(ChecklistVersionType.Mapping)` retorne a projeção pronta.

### B3 — Suporte ao bloco opcional `mappingMeta` no payload de respostas
- **Arquivos:**
  - `backend/Core/KinkConsentManager.Core/Domain/Validators/Checklists/UpsertUserKinkChecklistRequestValidator.cs`
  - DTO de payload de respostas (`answersJson` cifrado em `KCM1`).
- Aceitar campo opcional `mappingMeta` dentro do JSON de respostas contendo:
  - `superKeys?: string[]` (lista de `<questionUid>:<side>` marcados como `Super ★`);
  - `refineOrder?: Record<string, string[]>` (ranking local por lado gerado na etapa *Refinar*);
  - `nonSexualOnly?: boolean` (preferência do filtro na sessão).
- Validar tamanho máximo de `superKeys` (ex.: até 200 chaves para segurança de payload) e que os `questionUid` referenciados pertencem ao catálogo.

### B4 — Comparação entre parceiros (privacy-safe)
- **Premissa adotada (DP-01 = A):** a comparação entre dois usuários acontece **100% no navegador do cliente**, lendo o checklist local/logado do usuário A e o link público de compartilhamento (`GET /api/v1/shared-checklists/{token}`) do usuário B (já existente em `SharedChecklistsController.cs` e cacheado por `SharedChecklistCacheService.cs`).
- Dessa forma, **nenhum endpoint novo de pareamento nem armazenamento de cruzamento no servidor** é necessário na Fase 1, garantindo privacidade absoluta (o servidor nunca sabe quem comparou com quem).

### B5 — Testes automatizados (xUnit)
- `EnumParityTests`: garante `ChecklistVersionType.Mapping == 5` e `ChecklistViewModeType.Mapping == 4`.
- `MappingCatalogProjectionTests`: valida projeção de 331 itens, preservação das 34 famílias e `ValidScales = { 4, 5 }`.
- `UpsertChecklistMappingTests`: valida salvamento e leitura de payload `Mapping` com `mappingMeta` cifrado em `KCM1` e compartilhamento via `GET /api/v1/shared-checklists/{token}`.
