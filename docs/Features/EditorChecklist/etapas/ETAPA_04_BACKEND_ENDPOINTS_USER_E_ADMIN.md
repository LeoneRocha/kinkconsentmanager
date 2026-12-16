# Etapa 04 — Endpoints User & Admin, CQRS, `DatabaseChecklistCatalogProvider` e Integração

**Onda:** `EC-W4` · **Itens:** `EC-24` a `EC-30`  
**Dependências:** Etapa 01 e Etapa 03  
**Bloqueia:** Etapas 05, 06 e 07

---

## 1. Objetivo e Escopo

Implementar os Commands/Queries CQRS (`ICommand<T>` / `IQuery<T>`), os dois controllers REST v1 (`ChecklistTemplatesController` e `AdminChecklistTemplatesController`), o `DatabaseChecklistCatalogProvider` para leitura do catálogo base a partir do banco de dados, o suporte a `TemplatePublicId` opcional no `ChecklistsController` e os testes de integração em `API.Tests`.

---

## 2. Arquivos a Criar / Alterar

| Ação | Caminho (`backend/`) | Descrição |
|---|---|---|
| Criar | `Core/KinkConsentManager.Core/Service/Cqrs/ChecklistTemplates/Commands/*.cs` | Commands + Handlers (`ICommand<T>`, `ICommandHandler<TCommand, T>`) |
| Criar | `Core/KinkConsentManager.Core/Service/Cqrs/ChecklistTemplates/Queries/*.cs` | Queries + Handlers (`IQuery<T>`, `IQueryHandler<TQuery, T>`) |
| Criar | `APIs/KinkConsentManager.API/Controllers/V1/ChecklistTemplatesController.cs` | Endpoints `[Authorize]` para biblioteca, meus checklists, clone, CRUD e sugestão |
| Criar | `APIs/KinkConsentManager.API/Controllers/V1/AdminChecklistTemplatesController.cs` | Endpoints `[Authorize(Policy = "AdminOnly")]` para `/manager` |
| Criar | `Core/KinkConsentManager.Core/Infrastructure/Schemas/Providers/DatabaseChecklistCatalogProvider.cs` | Provider `"database"` com fallback seguro no `ChecklistSchemaCatalog` |
| Alterar | `Core/KinkConsentManager.Core/Domain/DTOs/Checklists/UserKinkChecklistDtos.cs`, `Service/Services/UserKinkChecklistService.cs` e `APIs/KinkConsentManager.API/Controllers/V1/ChecklistsController.cs` | Suporte a `TemplatePublicId` opcional em `StartNew` |
| Alterar | `Core/KinkConsentManager.Core/Service/API/DI/WebApplicationBuilderServicesConfigure.cs` | Registrar opções, validadores, repositórios, serviços e `DatabaseChecklistCatalogProvider` |
| Criar | `APIs/KinkConsentManager.API.Tests/Controllers/V1/ChecklistTemplatesControllerTests.cs` e `AdminChecklistTemplatesControllerTests.cs` | Testes de autorização (`401`/`403`) e fluxos completos |

---

## 3. Especificação e Exemplos de Código

### 3.1 `ChecklistTemplatesController.cs` (`APIs/KinkConsentManager.API/Controllers/V1/`)

```csharp
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Service.Cqrs.ChecklistTemplates.Commands;
using KinkConsentManager.Core.Service.Cqrs.ChecklistTemplates.Queries;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Security;
using SmartCoreHub.Core.SDK.Service.API.Generic;

namespace KinkConsentManager.API.Controllers.V1;

[Authorize]
[Route("api/v1/checklist-templates")]
[Produces("application/json")]
public sealed class ChecklistTemplatesController : BaseApiController
{
    private readonly IApplicationDispatcher _dispatcher;

    public ChecklistTemplatesController(IApplicationDispatcher dispatcher)
    {
        _dispatcher = dispatcher ?? throw new ArgumentNullException(nameof(dispatcher));
    }

    [HttpGet("library")]
    [ProducesResponseType(typeof(ServiceResponse<IReadOnlyList<ChecklistTemplateSummaryDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetLibrary(
        [FromQuery] ChecklistCategoryType? category = null,
        [FromQuery] string? search = null,
        CancellationToken cancellationToken = default)
    {
        var response = await _dispatcher.QueryAsync(
            new GetPublishedTemplateLibraryQuery(category, search),
            cancellationToken);
        return StatusCode(response.StatusCode, response);
    }

    [HttpGet("mine")]
    [ProducesResponseType(typeof(ServiceResponse<MyChecklistTemplatesResponseDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetMine(CancellationToken cancellationToken = default)
    {
        var userKinkId = UserClaimsHelper.TryGetUserId(User).GetValueOrDefault();
        var response = await _dispatcher.QueryAsync(new GetMyChecklistTemplatesQuery(userKinkId), cancellationToken);
        return StatusCode(response.StatusCode, response);
    }

    [HttpGet("{publicId:guid}")]
    [ProducesResponseType(typeof(ServiceResponse<ChecklistTemplateDetailDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetDetail(Guid publicId, CancellationToken cancellationToken = default)
    {
        var userKinkId = UserClaimsHelper.TryGetUserId(User).GetValueOrDefault();
        var response = await _dispatcher.QueryAsync(new GetChecklistTemplateDetailQuery(userKinkId, publicId), cancellationToken);
        return StatusCode(response.StatusCode, response);
    }

    [HttpPost]
    [ProducesResponseType(typeof(ServiceResponse<ChecklistTemplateDetailDto>), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> CreateCustom(
        [FromBody] UpsertChecklistTemplateRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var userKinkId = UserClaimsHelper.TryGetUserId(User).GetValueOrDefault();
        var response = await _dispatcher.SendAsync(new CreateUserCustomTemplateCommand(userKinkId, request), cancellationToken);
        return StatusCode(response.StatusCode, response);
    }

    [HttpPost("{publicId:guid}/clone")]
    [ProducesResponseType(typeof(ServiceResponse<ChecklistTemplateDetailDto>), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Clone(
        Guid publicId,
        [FromBody] CloneChecklistTemplateRequestDto? request = null,
        CancellationToken cancellationToken = default)
    {
        var userKinkId = UserClaimsHelper.TryGetUserId(User).GetValueOrDefault();
        var response = await _dispatcher.SendAsync(new CloneChecklistTemplateCommand(userKinkId, publicId, request), cancellationToken);
        return StatusCode(response.StatusCode, response);
    }

    [HttpPut("{publicId:guid}")]
    public async Task<IActionResult> UpdateCustom(
        Guid publicId,
        [FromBody] UpsertChecklistTemplateRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var userKinkId = UserClaimsHelper.TryGetUserId(User).GetValueOrDefault();
        var response = await _dispatcher.SendAsync(new UpdateUserCustomTemplateCommand(userKinkId, publicId, request), cancellationToken);
        return StatusCode(response.StatusCode, response);
    }

    [HttpDelete("{publicId:guid}")]
    public async Task<IActionResult> DeleteCustom(Guid publicId, CancellationToken cancellationToken = default)
    {
        var userKinkId = UserClaimsHelper.TryGetUserId(User).GetValueOrDefault();
        var response = await _dispatcher.SendAsync(new DeleteUserCustomTemplateCommand(userKinkId, publicId), cancellationToken);
        return StatusCode(response.StatusCode, response);
    }

    [HttpPost("{publicId:guid}/suggest")]
    public async Task<IActionResult> Suggest(Guid publicId, CancellationToken cancellationToken = default)
    {
        var userKinkId = UserClaimsHelper.TryGetUserId(User).GetValueOrDefault();
        var response = await _dispatcher.SendAsync(new SuggestChecklistTemplateCommand(userKinkId, publicId), cancellationToken);
        return StatusCode(response.StatusCode, response);
    }
}
```

### 3.2 `AdminChecklistTemplatesController.cs` (`AdminOnly`)

```csharp
[Authorize(Policy = AuthenticationExtensions.AdminOnlyPolicyName)]
[Route("api/v1/admin/checklist-templates")]
[Produces("application/json")]
public sealed class AdminChecklistTemplatesController : BaseApiController
{
    private readonly IApplicationDispatcher _dispatcher;

    public AdminChecklistTemplatesController(IApplicationDispatcher dispatcher)
    {
        _dispatcher = dispatcher ?? throw new ArgumentNullException(nameof(dispatcher));
    }

    [HttpGet]
    public async Task<IActionResult> List(
        [FromQuery] ChecklistTemplateType? type = null,
        [FromQuery] ChecklistCategoryType? category = null,
        [FromQuery] ChecklistTemplateStatus? status = null,
        [FromQuery] string? search = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var adminUserId = UserClaimsHelper.TryGetUserId(User).GetValueOrDefault();
        var response = await _dispatcher.QueryAsync(
            new AdminListChecklistTemplatesQuery(adminUserId, type, category, status, search, page, pageSize),
            cancellationToken);
        return StatusCode(response.StatusCode, response);
    }

    [HttpPost("{publicId:guid}/moderate")]
    public async Task<IActionResult> Moderate(
        Guid publicId,
        [FromBody] ModerateChecklistSuggestionRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var adminUserId = UserClaimsHelper.TryGetUserId(User).GetValueOrDefault();
        var response = await _dispatcher.SendAsync(
            new AdminModerateSuggestedTemplateCommand(adminUserId, publicId, request),
            cancellationToken);
        return StatusCode(response.StatusCode, response);
    }
    // + GET {publicId:guid}, POST, PUT {publicId:guid}, PATCH {publicId:guid}/status, DELETE {publicId:guid}
}
```

### 3.3 `DatabaseChecklistCatalogProvider.cs` & Fallback
- Implementa `IChecklistCatalogProvider` com `Kind = "database"`.
- Registra no DI via `services.AddSingleton<IChecklistCatalogProvider, DatabaseChecklistCatalogProvider>()` (usando `IServiceScopeFactory` para abrir escopo e consultar `IChecklistTemplateRepository` sem captive dependency no `ChecklistSchemaCatalog` singleton).
- Em `ChecklistSchemaCatalog`: se `DatabaseChecklistCatalogProvider` lançar exceção ou não encontrar registro antes do seed, o fallback existente para `EmbeddedChecklistCatalogProvider` garante disponibilidade imediata.

---

## 4. Critérios de Aceite e Validação

- [ ] `AdminChecklistTemplatesController` retorna `401` sem JWT e `403` para usuário `AccountKind.General`.
- [ ] `ChecklistTemplatesController` permite CRUD completo do próprio `UserCustom`, bloqueia excesso de cota (`Free=1`/`Paid=3`) com `409` e impede leitura de `UserCustom` de terceiros.
- [ ] `DependencyInjectionGraphTests` passa sem erros de escopo/captive dependency.
- **Comandos (em `backend/`):**
  - `dotnet build KinkConsentManager.sln -c Release`
  - `dotnet test KinkConsentManager.sln -c Release`

---

## 5. Prompt Pronto para Delegação

> Implemente a **Etapa 04** da feature `EditorChecklist` seguindo `docs/Features/EditorChecklist/etapas/ETAPA_04_BACKEND_ENDPOINTS_USER_E_ADMIN.md` e `docs/PROJECT_GUIDELINES.md`. Crie os handlers CQRS (`ICommand<T>`/`IQuery<T>`), `ChecklistTemplatesController`, `AdminChecklistTemplatesController` (`AdminOnly`), `DatabaseChecklistCatalogProvider` (com `IServiceScopeFactory`), o suporte opcional a `TemplatePublicId` em `ChecklistsController`, registros no DI e testes em `API.Tests`. Valide com `dotnet build` e `dotnet test` em Release e atualize `EC-24` a `EC-30` em `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`.
