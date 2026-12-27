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

## 2. Diretriz

Seguir a recomendação do levantamento:

- **Identidade:** a Edição Simplificada é persistida como `versionType = Complete` mais um novo modo de resposta `answerMode` (`detailed = 0`, `yes_maybe_no = 1`). Não se cria `versionType = 4`, para não quebrar clientes antigos que não conhecem esse valor.
- **Escala:** mapeamento compatível sobre 0..5 (Não = 1, Talvez = 3, Sim = 4, Pular = não respondido). O backend **não** ganha valores novos de escala.
- **Catálogo:** o backend continua validando contra o catálogo da Completa (185 perguntas). A projeção para as 166 perguntas de escala é responsabilidade do frontend; respostas de perguntas sem escala já existentes continuam válidas e preservadas.

Se a decisão D1 escolher `versionType = 4`, ver a seção 5 (alternativa).

## 3. Ondas

### BE-1 — Contrato do modo de resposta

- Criar `Domain/Enums/ChecklistAnswerModeType.cs`: `Detailed = 0`, `YesMaybeNo = 1` (valores congelados, espelhados no frontend).
- Definir no `answersJson` (raiz, ao lado de `viewMode`): `answerMode` (número) e `answerModeUpdatedAt` (ISO UTC). Os dois andam juntos; se um faltar ou for inválido, o par é ignorado (mesmo comportamento de `viewMode`).
- DTOs de leitura (`UserKinkChecklistDto`, `SharedChecklistPublicDto`) não precisam de campo novo se o modo viajar dentro do `answersJson` devolvido. Confirmar no frontend que o `answersJson` chega íntegro.

### BE-2 — Leitura, escrita e preservação

- `ChecklistAnswersDocument`: ler `answerMode`/`answerModeUpdatedAt` nos formatos chaveados e regravar no `Write` quando `includeInternalFields` for verdadeiro, como já ocorre com `viewMode`.
- `UserKinkChecklistService.UpsertCurrentAsync`: aplicar ao `answerMode` a mesma regra de `ResolveViewMode` (último `updatedAt` vence; ausência preserva o salvo; relógio adiantado é limitado ao agora).
- `MergeForLegacyClient` (PUT sem `versionType`): preservar o `answerMode` salvo.
- Garantir que `answerMode = yes_maybe_no` só é aceito quando a edição efetiva é `Complete`. Se vier com `Minimal`, ignorar o par (não rejeitar), para não quebrar clientes.

### BE-3 — Validação

- Não há validação nova de escala: os valores continuam 0..5.
- `answerMode` inválido (tipo errado, valor desconhecido) é ignorado, não rejeitado, para manter compatibilidade.
- Completude (`ChecklistCompletionService`): manter o cálculo atual da Completa (185 perguntas). Opcionalmente, expor no frontend o progresso só das perguntas de escala; não mudar o status do servidor sem decisão de produto.

### BE-4 — Compartilhamento

- `GET /api/v1/shared-checklists/{token}` devolve o `answersJson` com `answerMode` quando presente.
- Links antigos (sem `answerMode`) continuam abrindo como hoje.
- `AllowPartnerExport` não muda.

### BE-5 — Banco e migração

- **Sem migração** na recomendação: `answerMode` fica dentro do payload protegido (`AnswersJsonProtected`), e `VersionType` continua 0/1.
- Não há `CHECK constraint` em `VersionType`, mas isso só importaria na alternativa com `versionType = 4`.

### BE-6 — Testes (xUnit)

| Teste | Verificação |
|---|---|
| Documento lê e regrava `answerMode` | Roundtrip v3 preserva o par. |
| Par incompleto/ inválido | Ignorado, sem erro. |
| Upsert sem `answerMode` | Mantém o salvo. |
| Upsert com `answerMode` mais recente | Substitui o salvo. |
| PUT legado sem `versionType` | Preserva `answerMode` e respostas fora da Mínima. |
| `answerMode = yes_maybe_no` com Mínima | Ignorado. |
| Escala 0..5 | Continua aceita; fora do mapa continua rejeitada. |
| Link compartilhado | Devolve `answerMode`; links antigos inalterados. |
| Completude | Resultado igual ao atual para a Completa. |

## 4. Retrocompatibilidade

| Cenário | Resultado |
|---|---|
| Cliente antigo lê checklist salvo pela Simplificada | Recebe `versionType = Complete` e escala 0..5; ignora `answerMode`; mostra a Completa detalhada. |
| Cliente antigo salva por cima | Se o backend preservar o `answerMode` salvo quando o campo não vier, o modo simplificado não se perde. |
| Cliente novo lê checklist antigo | Sem `answerMode` = modo detalhado. |
| Link compartilhado antigo | Inalterado. |

## 5. Alternativa: `versionType = 4` (Simplified)

Se D1 escolher edição persistida própria:

- Adicionar `Simplified = 4` em `ChecklistVersionType` (C# e TS) e registrar no catálogo uma **projeção** da Completa filtrada por `ScaleMatrix` (sem novo arquivo JSON).
- Ajustar `HasCatalog`, validadores, completude (denominador = só escala) e regras de subida/descida entre Mínima, Simplificada e Completa.
- Risco: clientes já publicados que recebem `versionType = 4` não reconhecem a edição. Seria preciso versionar a API ou garantir que todos os clientes foram atualizados antes.
- Sem migração de banco (coluna `smallint` sem constraint), mas com mudança de contrato.

Por isso a recomendação continua sendo `Complete` + `answerMode`.
