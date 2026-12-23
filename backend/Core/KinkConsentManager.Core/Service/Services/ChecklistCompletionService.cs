using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Models.Checklists;
using KinkConsentManager.Core.Domain.Validators.Checklists;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Serviço isolado que orquestra o catálogo de schema e o validador FluentValidation de completude.
/// </summary>
public sealed class ChecklistCompletionService : IChecklistCompletionService
{
    private readonly IChecklistSchemaCatalog _schemaCatalog;
    private readonly IChecklistAnswerKeyResolver _answerKeyResolver;
    private readonly IValidator<ChecklistCompletionValidationInput> _completionValidator;
    private readonly IAppLogger _logger;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="ChecklistCompletionService"/>.
    /// </summary>
    /// <param name="schemaCatalog">Catálogo de schemas embutidos.</param>
    /// <param name="answerKeyResolver">Resolvedor de chaves de resposta (UID ou ID legado).</param>
    /// <param name="completionValidator">Validador FluentValidation de completude.</param>
    /// <param name="logger">Logger transversal da aplicação.</param>
    public ChecklistCompletionService(
        IChecklistSchemaCatalog schemaCatalog,
        IChecklistAnswerKeyResolver answerKeyResolver,
        IValidator<ChecklistCompletionValidationInput> completionValidator,
        IAppLogger logger)
    {
        _schemaCatalog = schemaCatalog ?? throw new ArgumentNullException(nameof(schemaCatalog));
        _answerKeyResolver = answerKeyResolver ?? throw new ArgumentNullException(nameof(answerKeyResolver));
        _completionValidator = completionValidator ?? throw new ArgumentNullException(nameof(completionValidator));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    public async Task<ChecklistCompletionResult> EvaluateAsync(
        string schemaVersion,
        string plainAnswersJson,
        ChecklistVersionType versionType = ChecklistVersionType.Minimal,
        CancellationToken cancellationToken = default)
    {
        try
        {
            ArgumentException.ThrowIfNullOrWhiteSpace(schemaVersion);
            ArgumentNullException.ThrowIfNull(plainAnswersJson);

            var schema = _schemaCatalog.GetSchema(versionType, schemaVersion.Trim());
            var trimmedVersion = schemaVersion.Trim();
            var answers = ParseAnswers(plainAnswersJson, trimmedVersion, versionType);

            var input = new ChecklistCompletionValidationInput(trimmedVersion, schema, answers);
            var validationResult = await _completionValidator.ValidateAsync(input, cancellationToken);

            var totalQuestions = schema?.Items.Count ?? 0;
            var missingItemIds = validationResult.Errors
                .Where(e => !string.IsNullOrWhiteSpace(e.PropertyName)
                            && e.ErrorCode == ChecklistCompletionValidator.UnansweredErrorCode)
                .Select(e => e.PropertyName)
                .Distinct(StringComparer.Ordinal)
                .ToArray();

            if (missingItemIds.Length == 0 && !validationResult.IsValid)
            {
                missingItemIds = validationResult.Errors
                    .Select(e => e.PropertyName)
                    .Where(p => !string.IsNullOrWhiteSpace(p))
                    .Distinct(StringComparer.Ordinal)
                    .ToArray();
            }

            var answeredQuestions = Math.Max(0, totalQuestions - missingItemIds.Count(id =>
                schema?.Items.Any(i => string.Equals(i.Id, id, StringComparison.Ordinal)) == true));

            return new ChecklistCompletionResult(
                validationResult.IsValid && schema is not null,
                totalQuestions,
                answeredQuestions,
                missingItemIds,
                validationResult.Errors.AsReadOnly());
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (ArgumentException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(
                ex,
                "Unexpected error evaluating checklist completion for SchemaVersion {SchemaVersion}.",
                schemaVersion);
            throw;
        }
    }

    /// <summary>
    /// Interpreta as respostas armazenadas; devolve <c>null</c> quando o formato é inválido, registrando só o tipo do erro.
    /// </summary>
    private ChecklistAnswersDocument? ParseAnswers(string plainAnswersJson, string schemaVersion, ChecklistVersionType versionType)
    {
        try
        {
            return ChecklistAnswersDocument.Parse(plainAnswersJson, schemaVersion, _schemaCatalog, _answerKeyResolver, versionType);
        }
        catch (ChecklistAnswersFormatException ex)
        {
            // Registra só o tipo do erro: nem a mensagem nem o conteúdo das respostas vão para o log.
            _logger.LogWarning(
                "Invalid AnswersJson while evaluating checklist completion for SchemaVersion {SchemaVersion}: {FormatError}.",
                schemaVersion,
                ex.Error);
            return null;
        }
    }
}
