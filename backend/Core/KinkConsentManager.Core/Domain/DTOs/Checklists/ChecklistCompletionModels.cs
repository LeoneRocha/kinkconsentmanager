using FluentValidation.Results;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Models.Checklists;

namespace KinkConsentManager.Core.Domain.DTOs.Checklists;

/// <summary>Definição estrutural de uma opção de pergunta do catálogo do checklist.</summary>
/// <param name="OptionUid">UID estável da opção (<c>option_&lt;guid&gt;</c>).</param>
/// <param name="QuestionUid">UID da pergunta pai.</param>
/// <param name="LegacyId">ID legado da opção, mantido por compatibilidade.</param>
/// <param name="LanguageStringKey">Chave do i18n da opção (o backend não traduz).</param>
/// <param name="Order">Posição da opção dentro da pergunta (base 1).</param>
public sealed record ChecklistSchemaOptionDefinition(
    string OptionUid,
    string QuestionUid,
    string LegacyId,
    string LanguageStringKey,
    int Order);

/// <summary>Definição estrutural de um grupo do catálogo do checklist.</summary>
/// <param name="GroupUid">UID estável do grupo (<c>group_&lt;guid&gt;</c>).</param>
/// <param name="LegacyId">ID legado do grupo, mantido por compatibilidade.</param>
/// <param name="LanguageStringKey">Chave do i18n do grupo.</param>
/// <param name="Order">Posição do grupo no catálogo (base 1).</param>
/// <param name="Origin">Origem do grupo (<see cref="ChecklistItemOriginType.Base"/> hoje; <see cref="ChecklistItemOriginType.Custom"/> reservado).</param>
/// <param name="RolePairId">Par de papéis do grupo, quando declarado.</param>
/// <param name="ParticipantRoles">Papéis de participante do grupo (vazio quando não declarados).</param>
/// <param name="OrderGroup">Grupo de ordenação, quando declarado; a exibição ordena por ele antes de <paramref name="Order"/>.</param>
public sealed record ChecklistSchemaGroupDefinition(
    string GroupUid,
    string LegacyId,
    string LanguageStringKey,
    int Order,
    ChecklistItemOriginType Origin,
    ChecklistRolePairType? RolePairId = null,
    IReadOnlyList<ChecklistParticipantRoleType>? ParticipantRoles = null,
    ChecklistOrderGroupType? OrderGroup = null);

/// <summary>Definição estrutural de um item (pergunta) do catálogo do checklist.</summary>
/// <param name="QuestionUid">UID estável da pergunta (<c>question_&lt;guid&gt;</c>).</param>
/// <param name="GroupUid">UID do grupo pai.</param>
/// <param name="LegacyId">ID legado da pergunta, mantido por compatibilidade.</param>
/// <param name="LanguageStringKey">Chave do i18n da pergunta.</param>
/// <param name="Type">Tipo da questão (<see cref="ChecklistQuestionType"/>).</param>
/// <param name="Order">Posição da pergunta dentro do grupo (base 1).</param>
/// <param name="Origin">Origem da pergunta (<see cref="ChecklistItemOriginType.Base"/> hoje; <see cref="ChecklistItemOriginType.Custom"/> reservado).</param>
/// <param name="ProfileEligible">Indica se a pergunta pode ter resposta padrão no perfil.</param>
/// <param name="Options">Opções da pergunta, ordenadas (vazio quando o tipo não usa opções).</param>
/// <param name="AllowOtherOption">Indica se a pergunta aceita a opção "outro" (<c>__other__</c>).</param>
/// <param name="MaxLength">Tamanho máximo do texto livre, quando o catálogo o declara (ainda não aplicado pelo backend).</param>
/// <param name="RolePairId">Par de papéis da pergunta, quando declarado (herda o do grupo se ausente).</param>
/// <param name="ParticipantRoles">Papéis de participante da pergunta (vazio quando não declarados).</param>
public sealed record ChecklistSchemaItemDefinition(
    string QuestionUid,
    string GroupUid,
    string LegacyId,
    string LanguageStringKey,
    ChecklistQuestionType Type,
    int Order,
    ChecklistItemOriginType Origin,
    bool ProfileEligible,
    IReadOnlyList<ChecklistSchemaOptionDefinition> Options,
    bool AllowOtherOption = false,
    int? MaxLength = null,
    ChecklistRolePairType? RolePairId = null,
    IReadOnlyList<ChecklistParticipantRoleType>? ParticipantRoles = null)
{
    /// <summary>Alias de <see cref="LegacyId"/>: identificador legado usado como chave nas respostas v1.</summary>
    public string Id => LegacyId;
}

/// <summary>Definição estrutural cacheada de uma versão de schema do checklist.</summary>
/// <param name="SchemaVersion">Versão do schema.</param>
/// <param name="ValidScales">Conjunto de escalas válidas para itens <see cref="ChecklistQuestionType.ScaleMatrix"/>.</param>
/// <param name="Groups">Grupos ordenados por <c>order</c>.</param>
/// <param name="Items">Itens ordenados por (ordem do grupo, ordem do item).</param>
/// <param name="VersionType">Versão do checklist inteiro declarada na raiz do arquivo (ausente = Mínima).</param>
public sealed record ChecklistSchemaDefinition(
    string SchemaVersion,
    IReadOnlySet<ChecklistScaleLevelType> ValidScales,
    IReadOnlyList<ChecklistSchemaGroupDefinition> Groups,
    IReadOnlyList<ChecklistSchemaItemDefinition> Items,
    ChecklistVersionType VersionType = ChecklistVersionType.Minimal);

/// <summary>Entrada tipada para o validador FluentValidation de completude do checklist.</summary>
/// <param name="SchemaVersion">Versão do schema informada no upsert.</param>
/// <param name="Schema">Definição estrutural resolvida pelo catálogo (nula se versão não suportada).</param>
/// <param name="Answers">Documento normalizado de respostas (nulo quando o JSON é inválido ou não é um objeto).</param>
public sealed record ChecklistCompletionValidationInput(
    string SchemaVersion,
    ChecklistSchemaDefinition? Schema,
    ChecklistAnswersDocument? Answers);

/// <summary>Resultado da avaliação de completude do checklist.</summary>
/// <param name="IsComplete">Indica se todas as questões foram respondidas validamente.</param>
/// <param name="TotalQuestions">Total de questões definidas no schema.</param>
/// <param name="AnsweredQuestions">Quantidade de questões respondidas validamente.</param>
/// <param name="MissingItemIds">Identificadores das questões pendentes ou inválidas.</param>
/// <param name="ValidationFailures">Falhas FluentValidation associadas às pendências.</param>
public sealed record ChecklistCompletionResult(
    bool IsComplete,
    int TotalQuestions,
    int AnsweredQuestions,
    IReadOnlyList<string> MissingItemIds,
    IReadOnlyList<ValidationFailure> ValidationFailures);
