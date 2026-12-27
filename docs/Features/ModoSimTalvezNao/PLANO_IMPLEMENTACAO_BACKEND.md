# Plano de implementação — Backend · Modo Sim / Talvez / Não (Edição Simplificada)

> Kink Consent Manager (KCM) · 27/12/2026 (horário de Brasília). Somente documentação; backend analisado em leitura.  
> Requisito: a **Edição Simplificada** reutiliza **somente as questões de escala (`scale_matrix`)** da Edição Completa (hoje **166** de 185) e cresce automaticamente quando novos termos de escala entrarem na Completa.

## 1. Diagnóstico do backend atual (.NET 10)

| Camada | Arquivo(s) encontrado(s) | Papel |
|---|---|---|
| API | `backend/APIs/KinkConsentManager.API/Controllers/V1/ChecklistsController.cs` | `GET/PUT/DELETE current`, `POST/PATCH/DELETE current/share`. |
| API | `backend/APIs/KinkConsentManager.API/Controllers/V1/SharedChecklistsController.cs` | `GET /api/v1/shared-checklists/{token}` (anônimo). |
| Enums | `Domain/Enums/ChecklistVersionType.cs` | `Minimal = 0`, `Complete = 1`, `UserCustom = 2`, `TemplateCustom = 3`. |
| Enums | `Domain/Enums/ChecklistViewModeType.cs` | `Classic = 0`, `QuickFill = 1`, `Stepper = 2`, `Full = 3`. |
| Enums | `Domain/Enums/ChecklistScaleLevelType.cs`, `ChecklistEnumWire.cs` | Escala 0..5; leitura de número ou string legada. |
| Enums | `Domain/Enums/ChecklistQuestionType.cs` | `ScaleMatrix = 3`. |
| Entidade | `Domain/Entities/UserKinkCheclist.cs` | `VersionType`, `SchemaVersion`, `AnswersJsonProtected` (KCM1), `Status`. |
| Entidade | `Domain/Entities/UserKinkChecklistShare.cs` | Token, rótulo, revogação, expiração; o conteúdo vem do checklist. |
| EF Core | `Infrastructure/Data/Configurations/UserKinkCheclistConfiguration.cs` | `VersionType` como `smallint`, padrão `Minimal`; sem `CHECK constraint`. |
| DTOs | `Domain/DTOs/Checklists/UserKinkChecklistDtos.cs` | `UpsertUserKinkChecklistRequestDto` (`VersionType` opcional), `SharedChecklistPublicDto` (`VersionType`, `AllowPartnerExport`). |
| Validação | `Domain/Validators/Checklists/UpsertUserKinkChecklistRequestValidator.cs`, `StartNewUserKinkChecklistRequestValidator.cs` | `VersionType` aceito só se `schemaCatalog.HasCatalog`; escala fora do mapa rejeitada em v2/v3; idiomas `pt-BR`, `en-US`, `es-ES`. |
| Documento | `Domain/Models/Checklists/ChecklistAnswersDocument.cs` | Lê/escreve v3; preserva só `viewMode`/`viewModeUpdatedAt` na raiz; descarta perguntas fora do catálogo da edição; `viewMode` desconhecido é ignorado. |
| Catálogo | `Infrastructure/Schemas/ChecklistSchemaCatalog.cs`, `Providers/EmbeddedChecklistCatalogProvider.cs` | Mapa edição → `checklist-v1.json` / `checklist-v1-complete.json`. |
| Serviço | `Service/Services/UserKinkChecklistService.cs` | Upsert, recusa `Complete -> Minimal`, merge de app antigo, subida com pré-preenchimento, `ResolveViewMode`. |
| Serviço | `Service/Services/ChecklistCompletionService.cs` | Completude calculada sobre os itens do catálogo da edição. |
| Testes | `APIs/KinkConsentManager.API.Tests` (integração e controllers), `Core/KinkConsentManager.Core.Tests` (validadores, serviços, catálogo) | xUnit. |

## 2. Diretriz (decisões do PO)

- **Identidade:** a Edição Simplificada terá um **novo id próprio em `ChecklistVersionType`**: `Simplified = 4` (semelhante à Edição Completa `Complete = 1`). **Não criar `answerMode` / `ChecklistAnswerModeType`.**
- **Regra de migração:** quem começar com a Edição Simplificada (`Simplified = 4`) pode **migrar apenas para a Edição Completa (`Complete = 1`)**. Transições `Simplified -> Minimal` são recusadas.
- **Escala:** **Opção 2 aprovada** — mapeamento compatível sobre `0..5` (Não = `1`, Talvez = `3`, Sim = `4`, Pular = não respondido, Mais opções = `0..5`). A Opção 1 (`scaleSet` dedicado `yes_maybe_no`) está **DESCONSIDERADA** — não implementar e não perguntar novamente ao PO.
- **Catálogo:** sem novo arquivo JSON. Registrar no catálogo uma **projeção dinâmica** da Edição Completa filtrada por `ScaleMatrix` (166 perguntas hoje; cresce automaticamente quando novos termos de escala entrarem na Completa).

## 3. Ondas

### BE-1 — Novo valor de enum `ChecklistVersionType.Simplified = 4`

- Adicionar `Simplified = 4` em `Domain/Enums/ChecklistVersionType.cs` (espelhado no frontend).
- Não criar `ChecklistAnswerModeType`, `answerMode` nem `answerModeUpdatedAt` no `answersJson`.

### BE-2 — Registro no catálogo e projeção dinâmica

- Em `Infrastructure/Schemas/ChecklistSchemaCatalog.cs` / `EmbeddedChecklistCatalogProvider.cs`: registrar `ChecklistVersionType.Simplified` usando a projeção do catálogo `Complete` filtrada por `type == ChecklistQuestionType.ScaleMatrix` (removendo grupos vazios; 166 perguntas e 11 grupos hoje).
- `schemaCatalog.HasCatalog(ChecklistVersionType.Simplified)` passa a retornar `true`.
- Sem arquivo JSON duplicado: novos itens `scale_matrix` adicionados à Completa aparecem automaticamente na Simplificada.

### BE-3 — Validação e regras de migração

- Escala continua `0..5` (sem validação nova e sem `scaleSet` dedicado).
- `UpsertCurrentAsync` e validadores (`UpsertUserKinkChecklistRequestValidator`, `StartNewUserKinkChecklistRequestValidator`):
  - Aceitar `versionType = Simplified (4)`.
  - **Permitir** migração `Simplified (4) -> Complete (1)`, preservando todas as respostas já preenchidas (mesmos `questionUid` e escala `0..5`).
  - **Recusar** migração `Simplified (4) -> Minimal (0)` (quem começa com a Simplificada pode migrar apenas para a Completa).
  - Manter a recusa atual `Complete (1) -> Minimal (0)`.
- `MergeForLegacyClient` (PUT sem `versionType`): preservar respostas fora da Mínima quando o checklist salvo for `Simplified (4)` ou `Complete (1)`.
- Completude (`ChecklistCompletionService`): usar o catálogo projetado de `Simplified (4)` (denominador = 166 perguntas de escala hoje).

### BE-4 — Compartilhamento

- `GET /api/v1/shared-checklists/{token}` devolve `versionType = 4` (`Simplified`) e o `answersJson` padrão `0..5`.
- `AllowPartnerExport` não muda.

### BE-5 — Banco e migração

- **Sem migração de banco obrigatória:** `UserKinkCheclist.VersionType` já é coluna `smallint` sem `CHECK constraint`.
- Atenção: clientes antigos que ainda não reconhecem `versionType = 4` devem ser atualizados em conjunto.

### BE-6 — Testes (xUnit)

| Teste | Verificação |
|---|---|
| Catálogo `Simplified (4)` | Retorna projeção da Completa apenas com `ScaleMatrix` (166 perguntas hoje, 11 grupos). |
| Upsert `Simplified (4)` | Aceita `versionType = 4` e escala `0..5`; rejeita escala fora do mapa. |
| Migração `Simplified -> Complete` | Permitida e preserva respostas existentes. |
| Migração `Simplified -> Minimal` | Recusada. |
| PUT legado sem `versionType` | Preserva `versionType = Simplified` e respostas fora da Mínima. |
| Link compartilhado | Devolve `versionType = 4` (`Simplified`); links antigos inalterados. |
| Completude | Usa denominador das perguntas de escala para `Simplified (4)`. |

## 4. Compatibilidade

| Cenário | Resultado |
|---|---|
| Cliente atualizado lê checklist `Simplified (4)` | Abre no modo simplificado (apenas perguntas de escala). |
| Migração `Simplified (4) -> Complete (1)` | Todas as respostas existentes permanecem válidas na escala `0..5`. |
| Tentativa `Simplified (4) -> Minimal (0)` | Bloqueada pela API. |
| Cliente antigo lê checklist/link `Simplified (4)` | Pode não reconhecer `versionType = 4`; recomenda-se deploy coordenado. |
| Link compartilhado antigo | Inalterado. |
