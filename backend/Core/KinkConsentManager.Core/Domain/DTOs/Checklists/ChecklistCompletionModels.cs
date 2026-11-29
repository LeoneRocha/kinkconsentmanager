using System.Text.Json;
using FluentValidation.Results;

namespace KinkConsentManager.Core.Domain.DTOs.Checklists;

/// <summary>Definição estrutural de um item do schema embutido do checklist.</summary>
/// <param name="Id">Identificador estável da questão.</param>
/// <param name="Type">Tipo da questão (<c>scale_matrix</c>, <c>single_choice</c>, <c>multiple_choice</c> ou <c>restricted_text</c>).</param>
public sealed record ChecklistSchemaItemDefinition(string Id, string Type);

/// <summary>Definição estrutural cacheada de uma versão de schema do checklist.</summary>
/// <param name="SchemaVersion">Versão SemVer do schema.</param>
/// <param name="ValidScales">Conjunto de escalas válidas para itens <c>scale_matrix</c>.</param>
/// <param name="Items">Lista ordenada de itens do schema.</param>
public sealed record ChecklistSchemaDefinition(
    string SchemaVersion,
    IReadOnlySet<string> ValidScales,
    IReadOnlyList<ChecklistSchemaItemDefinition> Items);

/// <summary>Entrada tipada para o validador FluentValidation de completude do checklist.</summary>
/// <param name="SchemaVersion">Versão SemVer informada no upsert.</param>
/// <param name="Schema">Definição estrutural resolvida pelo catálogo (nula se versão não suportada).</param>
/// <param name="AnswersRoot">Raiz JSON das respostas em texto plano.</param>
public sealed record ChecklistCompletionValidationInput(
    string SchemaVersion,
    ChecklistSchemaDefinition? Schema,
    JsonElement AnswersRoot);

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
