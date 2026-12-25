# Etapa 03 — FluentValidation (`100` chars + Cotas `Free=1`/`Paid=3`), `.resx` e Serviços de Domínio

**Onda:** `EC-W3` · **Itens:** `EC-17` a `EC-23`  
**Dependências:** Etapa 02  
**Bloqueia:** Etapa 04

---

## 1. Objetivo e Escopo

Implementar configurações (`ChecklistEditorOptions`), DTOs, validadores **FluentValidation** (teto de `100` caracteres em perguntas/opções, cores hex de escalas, formato de UIDs, e cota por plano `Free = 1` / `Paid = 3`), recursos `.resx` (`en-US`, `pt-BR`, `es-ES`), `LegacyIdGenerator`, repositório e serviço de negócio (`ChecklistTemplateService`).

---

## 2. Arquivos a Criar / Alterar

| Ação | Caminho (`backend/Core/KinkConsentManager.Core/`) | Descrição |
|---|---|---|
| Criar | `Domain/Options/ChecklistEditorOptions.cs` | Seção `"ChecklistEditor"` (`MaxQuestionTextLength=100`, `MaxOptionTextLength=100`, `Free=1`, `Paid=3`) |
| Alterar | `backend/APIs/KinkConsentManager.API/appsettings.json` | Bloco `"ChecklistEditor"` |
| Criar | `Domain/DTOs/Checklists/ChecklistTemplateDtos.cs` | DTOs tipados de request/response |
| Criar | `Domain/Validators/Checklists/ChecklistTemplatePlanLimitValidator.cs` | Validador FluentValidation para cota `Free = 1` / `Paid = 3` |
| Criar | `Domain/Validators/Checklists/UpsertChecklistTemplateRequestValidator.cs` | Validador FluentValidation de payload, `100` chars, UIDs e cores hex |
| Criar | `Domain/Validators/Checklists/ModerateChecklistSuggestionRequestValidator.cs` | Validador de aprovação/rejeição no `/manager` |
| Alterar | `Domain/Localization/MessageKeys/ChecklistMessageKeys.cs` & `ValidationMessageKeys.cs` + `.resx` (`en-US`, `pt-BR`, `es-ES`) | Chaves de validação e erro |
| Criar | `Domain/Interfaces/Repositories/IChecklistTemplateRepository.cs` e `Infrastructure/Repositories/ChecklistTemplateRepository.cs` | Acesso EF Core (`AsNoTracking` em leitura) |
| Criar | `Service/Services/LegacyIdGenerator.cs` | Geração e deduplicação de `legacyId` minificado |
| Criar | `Service/Services/ChecklistTemplatePlanLimitService.cs` | Avalia `PlanTier` e invoca `ChecklistTemplatePlanLimitValidator` |
| Criar | `Domain/Interfaces/Services/IChecklistTemplateService.cs` e `Service/Services/ChecklistTemplateService.cs` | Regras de CRUD, clonagem, sugestão e moderação |
| Criar | Testes em `KinkConsentManager.Core.Tests/` | Cobertura completa de validadores, `LegacyIdGenerator` e `ChecklistTemplateService` |

---

## 3. Especificação e Exemplos de Código

### 3.1 DTOs (`Domain/DTOs/Checklists/ChecklistTemplateDtos.cs`)

```csharp
namespace KinkConsentManager.Core.Domain.DTOs.Checklists;

public sealed record ChecklistTemplateSummaryDto(
    Guid PublicId,
    string? Code,
    ChecklistTemplateType Type,
    ChecklistTemplateStatus Status,
    ChecklistCategoryType Category,
    string SchemaVersion,
    string DefaultLanguage,
    IReadOnlyList<string> SupportedLanguages,
    string Title,
    string? Description,
    int GroupCount,
    int QuestionCount,
    int Version,
    string? ReviewNotes,
    DateTime CreatedAt,
    DateTime UpdatedAt);

public sealed record ChecklistTemplateDetailDto(
    Guid PublicId,
    string? Code,
    ChecklistTemplateType Type,
    ChecklistTemplateStatus Status,
    ChecklistCategoryType Category,
    string SchemaVersion,
    string DefaultLanguage,
    IReadOnlyList<string> SupportedLanguages,
    string Title,
    string? Description,
    string SchemaJson,
    string TranslationsJson,
    int GroupCount,
    int QuestionCount,
    int Version,
    string? ReviewNotes,
    DateTime CreatedAt,
    DateTime UpdatedAt);

public sealed record ChecklistTemplateQuotaDto(PlanTier PlanTier, int UsedCount, int MaxAllowed);

public sealed record MyChecklistTemplatesResponseDto(
    ChecklistTemplateQuotaDto Quota,
    IReadOnlyList<ChecklistTemplateSummaryDto> Templates);

public sealed record UpsertChecklistTemplateRequestDto(
    string Title,
    string? Description,
    ChecklistCategoryType Category,
    string DefaultLanguage,
    IReadOnlyList<string> SupportedLanguages,
    IReadOnlyList<ChecklistScaleInputDto> Scales,
    IReadOnlyList<ChecklistGroupInputDto> Groups,
    ChecklistTemplateTranslationsBundleDto Translations,
    ChecklistTemplateType? Type = null,
    int? ExpectedVersion = null);

public sealed record ModerateChecklistSuggestionRequestDto(
    ChecklistTemplateStatus Decision,
    ChecklistTemplateType? TargetType,
    ChecklistCategoryType? Category,
    string? ReviewNotes);
```

### 3.2 `ChecklistTemplatePlanLimitService.cs`

```csharp
public sealed class ChecklistTemplatePlanLimitService : IChecklistTemplatePlanLimitService
{
    private readonly IValidator<ChecklistTemplatePlanLimitValidationInput> _validator;
    private readonly IOptions<ChecklistEditorOptions> _options;

    public ChecklistTemplatePlanLimitService(
        IValidator<ChecklistTemplatePlanLimitValidationInput> validator,
        IOptions<ChecklistEditorOptions> options)
    {
        _validator = validator ?? throw new ArgumentNullException(nameof(validator));
        _options = options ?? throw new ArgumentNullException(nameof(options));
    }

    public int ResolveMaxForPlan(PlanTier planTier) => planTier switch
    {
        PlanTier.Paid => _options.Value.PaidPlanMaxCustomChecklists, // 3 fixo por enquanto
        _ => _options.Value.FreePlanMaxCustomChecklists              // 1 para Free
    };

    public async Task<ValidationResult> ValidateCanCreateCustomAsync(
        UserKink user,
        int activeCustomCount,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(user);
        var maxAllowed = ResolveMaxForPlan(user.PlanTier);
        var input = new ChecklistTemplatePlanLimitValidationInput(
            user.AccountKind,
            user.PlanTier,
            ChecklistTemplateType.UserCustom,
            Math.Max(0, activeCustomCount),
            maxAllowed);

        return await _validator.ValidateAsync(input, cancellationToken);
    }
}
```

### 3.3 `UpsertChecklistTemplateRequestValidator` (Exemplo de Falha Tipada com `WithErrorCode` / `WithMessageKey`)

```csharp
// Dentro do Custom validator para garantir ErrorCode e MessageKey padronizados no SDK:
if (!string.IsNullOrEmpty(trimmedLabel) && trimmedLabel.Length > opts.MaxQuestionTextLength)
{
    var failure = new ValidationFailure(
        $"Translations.{lang}.Items[{key}].Label",
        messages.GetMessage(
            ValidationMessageKeys.ChecklistTemplateQuestionTextTooLong,
            "Question text must not exceed {0} characters.",
            opts.MaxQuestionTextLength))
    {
        ErrorCode = "KinkConsentManager.Domain.UpsertChecklistTemplateValidator.QuestionTextTooLong"
    };
    failure.FormattedMessagePlaceholderValues["MessageKey"] = ValidationMessageKeys.ChecklistTemplateQuestionTextTooLong;
    context.AddFailure(failure);
}
```
> Validar também:
> - `Scales`: deve conter exatamente 6 itens com `Id` de `0..5`, `Color` e `ContrastColor` no regex `^#[0-9A-Fa-f]{6}$`.
> - `Groups`: `GroupUid` no regex `^group_<uuid>$`, `Id` (`legacyId`) não vazio e único, `Order >= 1` único.
> - `Items`: `QuestionUid` no regex `^question_<uuid>$`, `Type` em `Enum.IsDefined(typeof(ChecklistQuestionType), item.Type)` (Regra do `0`: `SingleChoice = 0` é válido!), e se `Type is SingleChoice or MultipleChoice` sem `AllowOtherOption == true`, exige `Options.Count >= 1`.
> - `Options`: `OptionUid` no regex `^option_<uuid>$`, label `<= opts.MaxOptionTextLength` (`100`).

### 3.4 `ChecklistTemplateService.cs` (Regras de Clonagem & Privacidade)
- **`CloneForUserAsync(long userId, Guid sourcePublicId, CancellationToken ct)`:**
  1. Busca usuário (`IUserKinkRepository`) + contagem atual de `UserCustom` ativos (`IChecklistTemplateRepository.CountActiveCustomByOwnerAsync(userId)`).
  2. Executa `ChecklistTemplatePlanLimitService.ValidateCanCreateCustomAsync` — se inválido, retorna `409 Conflict` com `ChecklistMessageKeys.ChecklistEditorPlanLimitReached`.
  3. Carrega `source` (`Published` e `Type` igual a `BaseTemplate` ou `PracticeTemplate`) — se não encontrado, retorna `404`.
  4. Clona `SchemaJson` e `TranslationsJson` **preservando todos os `groupUid`, `questionUid`, `optionUid`, `id` (`legacyId`) e `origin = 0`**, definindo `Type = UserCustom`, `Status = Draft`, `OwnerUserKinkId = userId`, `SourceTemplateId = source.Id`.
- **`UpdateCustomAsync(long userId, Guid publicId, UpsertChecklistTemplateRequestDto request, CancellationToken ct)`:**
  - Busca por `PublicId`. Se `entity.Type != UserCustom` ou `entity.OwnerUserKinkId != userId`, retorna `404`/`403` sem vazar dados de terceiros.
  - Verifica `ExpectedVersion == entity.Version` (`409 Conflict` se divergente).
  - Executa `UpsertChecklistTemplateRequestValidator`.
  - Normaliza eventuais `id` vazios com `LegacyIdGenerator`.

---

## 4. Critérios de Aceite e Validação

- [ ] `ChecklistTemplatePlanLimitValidatorTests`: `Free` (0/1 passa, 1/1 falha), `Paid` (2/3 passa, 3/3 falha).
- [ ] `UpsertChecklistTemplateRequestValidatorTests`: pergunta/opção com 100 chars passa; 101 chars falha com `QuestionTextTooLong` / `OptionTextTooLong`; cor `#XYZ` falha.
- [ ] `orderGroup` e `icons` (grupo e pergunta): ausente, incoerente com as perguntas, nome fora da lista e ícone faltando em grupo de dois papéis são recusados ([plano, §4.4](../PLANO_IMPLEMENTACAO_BACKEND.md)).
- [ ] `LegacyIdGeneratorTests`: acentos (`"Amarração & Cordas!"` -> `"item_amarracao_cordas"`), colisão gera `_2`, título vazio cai em fallback de UID.
- [ ] `ChecklistTemplateServiceTests`: isolamento estrito de `UserCustom` por `OwnerUserKinkId`.
- **Comandos (em `backend/`):**
  - `dotnet build KinkConsentManager.sln -c Release`
  - `dotnet test KinkConsentManager.sln -c Release`

---

## 5. Prompt Pronto para Delegação

> Implemente a **Etapa 03** da feature `EditorChecklist` seguindo `docs/Features/EditorChecklist/etapas/ETAPA_03_BACKEND_VALIDACAO_E_SERVICOS_TEMPLATE.md` e `docs/PROJECT_GUIDELINES.md`. Crie `ChecklistEditorOptions` (`appsettings.json`), `ChecklistTemplateDtos`, validadores FluentValidation (`ChecklistTemplatePlanLimitValidator` com Free=1/Paid=3, `UpsertChecklistTemplateRequestValidator` com limite de 100 chars, e `ModerateChecklistSuggestionRequestValidator`), chaves `.resx` nas 3 culturas, `LegacyIdGenerator`, `ChecklistTemplateRepository` e `ChecklistTemplateService`, além da suíte de testes NUnit. Atualize `EC-17` a `EC-23` em `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`.
