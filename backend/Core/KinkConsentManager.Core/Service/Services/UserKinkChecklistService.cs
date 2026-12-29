using System.Security.Cryptography;
using System.Text.Json;
using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Domain.Models.Checklists;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Domain.Security;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Service.Validation;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Serviço de aplicação responsável pelo ciclo de vida do checklist on-line em <c>kink_consent.UserKinkCheclists</c>
/// (current via <c>IsCurrent</c>, com base para histórico multi-checklist).
/// Nunca grava o conteúdo de <c>AnswersJson</c> nem o <c>ShareToken</c> completo nos logs.
/// </summary>
public sealed class UserKinkChecklistService : IUserKinkChecklistService
{
    /// <summary>Mensagem padrão (fallback) para conflito de versão otimista no upsert.</summary>
    private const string VersionConflictFallbackMessage =
        "A newer version of this checklist already exists online. Reload before saving.";

    /// <summary>Mensagem padrão (fallback) quando a troca de edição não é permitida.</summary>
    private const string VersionTransitionFallbackMessage =
        "This checklist can't be changed to that edition. To use it, start a new one.";

    /// <summary>Mensagem padrão (fallback) quando o link compartilhado não está disponível.</summary>
    private const string SharedChecklistUnavailableMessage =
        "The shared checklist link is invalid, expired, or no longer available.";

    /// <summary><c>AnswersJson</c> vazio no formato persistido (v3).</summary>
    private const string EmptyAnswersJson = "{\"formatVersion\":3,\"answers\":{}}";

    /// <summary>Propriedade das respostas no <c>AnswersJson</c> v3.</summary>
    private const string AnswersProperty = "answers";
    /// <summary>Nome da propriedade JSON do status de revisão da resposta.</summary>
    private const string ReviewStatusProperty = "reviewStatus";

    /// <summary>Versão de schema usada quando o cliente não informa uma.</summary>
    private const string DefaultSchemaVersion = "3.1";
    /// <summary>Idioma usado quando o cliente não informa um.</summary>
    private const string DefaultLanguage = "pt-BR";
    /// <summary>Folga aceita para o relógio do aparelho; além dela a data do modo vale como a do servidor.</summary>
    private static readonly TimeSpan ViewModeClockTolerance = TimeSpan.FromMinutes(5);

    private readonly IUserKinkChecklistRepository _checklistRepository;
    private readonly IUserKinkChecklistShareRepository _shareRepository;
    private readonly ISharedChecklistCacheService _sharedChecklistCache;
    private readonly IUserKinkProfileRepository _profileRepository;
    private readonly IAppLogger _logger;
    private readonly IValidator<UpsertUserKinkChecklistRequestDto> _validator;
    private readonly IValidator<StartNewUserKinkChecklistRequestDto> _startNewValidator;
    private readonly IValidator<GenerateChecklistShareRequestDto> _generateShareValidator;
    private readonly IValidator<UpdateChecklistShareMetadataRequestDto> _shareMetadataValidator;
    private readonly IValidationMessageService _validationMessages;
    private readonly IErrorGetLocalizationService _errorLocalizationService;
    private readonly IChecklistPayloadProtector _payloadProtector;
    private readonly IChecklistCompletionService _completionService;
    private readonly IChecklistPlanLimitService _planLimitService;
    private readonly IChecklistProfilePrefillService _prefillService;
    private readonly IChecklistSharePlanLimitService _sharePlanLimitService;
    private readonly IProfilePayloadProtector _profileProtector;
    private readonly IChecklistSchemaCatalog _schemaCatalog;
    private readonly IChecklistAnswerKeyResolver _answerKeyResolver;
    private readonly ChecklistFormatOptions _formatOptions;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="UserKinkChecklistService"/>.
    /// </summary>
    /// <param name="persistence">Dependências de repositório, cache e perfil.</param>
    /// <param name="policy">Dependências de proteção de payload, completude e limites de plano.</param>
    /// <param name="validation">Dependências de validação e localização.</param>
    /// <param name="format">Dependências de formato do <c>AnswersJson</c> (catálogo, resolvedor e opções).</param>
    /// <param name="logger">Logger transversal da aplicação.</param>
    /// <param name="profileProtector">Protetor de envelope <c>KCM1</c> para snapshot e nome do perfil.</param>
    public UserKinkChecklistService(
        UserKinkChecklistPersistenceDependencies persistence,
        UserKinkChecklistPolicyDependencies policy,
        UserKinkChecklistValidationDependencies validation,
        UserKinkChecklistFormatDependencies format,
        IAppLogger logger,
        IProfilePayloadProtector profileProtector)
    {
        ArgumentNullException.ThrowIfNull(persistence);
        ArgumentNullException.ThrowIfNull(policy);
        ArgumentNullException.ThrowIfNull(validation);
        ArgumentNullException.ThrowIfNull(format);

        _checklistRepository = persistence.ChecklistRepository;
        _shareRepository = persistence.ShareRepository;
        _sharedChecklistCache = persistence.SharedChecklistCache;
        _profileRepository = persistence.ProfileRepository;
        _payloadProtector = policy.PayloadProtector;
        _completionService = policy.CompletionService;
        _planLimitService = policy.PlanLimitService;
        _prefillService = policy.ProfilePrefillService;
        _sharePlanLimitService = policy.SharePlanLimitService;
        _profileProtector = profileProtector ?? throw new ArgumentNullException(nameof(profileProtector));
        _schemaCatalog = format.SchemaCatalog;
        _answerKeyResolver = format.AnswerKeyResolver;
        _formatOptions = format.FormatOptions.Value;
        _validator = validation.UpsertValidator;
        _startNewValidator = validation.StartNewValidator;
        _generateShareValidator = validation.GenerateShareValidator;
        _shareMetadataValidator = validation.ShareMetadataValidator;
        _validationMessages = validation.ValidationMessages;
        _errorLocalizationService = validation.ErrorLocalizationService;
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<UserKinkChecklistDto>> GetCurrentAsync(
        long userKinkId,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var existing = await _checklistRepository.GetByUserKinkIdAsync(userKinkId, cancellationToken);
            if (existing is null || !existing.IsActive)
            {
                return BuildLocalizedFailResponse<UserKinkChecklistDto>(
                    ChecklistMessageKeys.ChecklistNotFound,
                    "No saved online checklist was found for this user.",
                    404);
            }

            var activeShare = await _shareRepository.GetActiveByChecklistIdAsync(existing.Id, cancellationToken);
            return ServiceResponse<UserKinkChecklistDto>.Ok(
                await MapWithDecryptedAnswersAsync(existing, activeShare, cancellationToken),
                _validationMessages.GetMessage(ChecklistMessageKeys.ChecklistRetrieved, "Checklist retrieved successfully."),
                ChecklistMessageKeys.ChecklistRetrieved);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving online checklist for UserKinkId {UserKinkId}.", userKinkId);
            return BuildUnexpectedErrorResponse<UserKinkChecklistDto>();
        }
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<UserKinkChecklistDto>> UpsertCurrentAsync(
        long userKinkId,
        UpsertUserKinkChecklistRequestDto request,
        CancellationToken cancellationToken = default)
    {
        try
        {
            ArgumentNullException.ThrowIfNull(request);

            // A troca de edição é recusada antes da validação das perguntas: o corpo lido pelo catálogo da edição
            // pedida responderia UnknownQuestion.
            var (existing, existingLoaded, transitionRejection) = await CheckRequestedVersionTransitionAsync(
                userKinkId,
                request.VersionType,
                cancellationToken);
            if (transitionRejection is not null)
            {
                return transitionRejection;
            }

            var validationResult = await _validator.ValidateAsync(request, cancellationToken);
            if (!validationResult.IsValid)
            {
                return await BuildValidationErrorResponseAsync<UserKinkChecklistDto>(
                    validationResult.Errors,
                    cancellationToken: cancellationToken);
            }

            var normalizedClientUpdatedAtUtc = NormalizeUtc(request.ClientUpdatedAtUtc);
            var normalizedSchemaVersion = request.SchemaVersion.Trim();
            var normalizedLanguage = request.Language.Trim();

            var (document, rejection) = ParseAndGuardLegacy(
                request.AnswersJson,
                normalizedSchemaVersion,
                request.VersionType ?? ChecklistVersionType.Minimal);
            if (rejection is not null)
            {
                return rejection;
            }

            if (!existingLoaded)
            {
                existing = await _checklistRepository.GetByUserKinkIdAsync(userKinkId, cancellationToken);
            }

            // App antigo (PUT sem versionType) sobre a Simplificada: recusa, para não gravar níveis 2 e 5.
            if (request.VersionType is null && existing is { VersionType: ChecklistVersionType.Simplified })
            {
                return RejectDisallowedVersionTransition();
            }

            // Nulo preserva a versão salva; no primeiro save vale a Mínima. Troca não permitida já foi recusada acima.
            var versionType = request.VersionType ?? existing?.VersionType ?? ChecklistVersionType.Minimal;

            LogDiscardedCounters(userKinkId, document!);
            document = document!.WithViewMode(ResolveViewMode(document.ViewMode, existing));
            var (storedAnswersJson, mergeRejection) = MergeForLegacyClient(request, existing, document.ToJson());
            if (mergeRejection is not null)
            {
                return mergeRejection;
            }

            if (existing is not null && ChecklistVersionTransitions.IsUpgrade(existing.VersionType, versionType))
            {
                storedAnswersJson = await ApplyUpgradePrefillAsync(
                    userKinkId,
                    document,
                    existing.VersionType,
                    cancellationToken);
            }

            var completion = await _completionService.EvaluateAsync(
                normalizedSchemaVersion,
                storedAnswersJson,
                versionType,
                cancellationToken);
            var payload = new ChecklistUpsertPayload(
                normalizedSchemaVersion,
                normalizedLanguage,
                normalizedClientUpdatedAtUtc,
                document,
                storedAnswersJson,
                completion,
                versionType);

            return existing is null
                ? await CreateFirstChecklistAsync(userKinkId, payload, cancellationToken)
                : await UpdateExistingChecklistAsync(userKinkId, existing, request.ExpectedVersion, payload, cancellationToken);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (ArgumentNullException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error upserting online checklist for UserKinkId {UserKinkId}.", userKinkId);
            return BuildUnexpectedErrorResponse<UserKinkChecklistDto>();
        }
    }

    /// <summary>
    /// Confere a troca de edição pedida contra o checklist salvo. Só edições com catálogo entram na matriz e leem o
    /// banco; as demais seguem ao validador com <c>Loaded</c> falso.
    /// </summary>
    private async Task<(UserKinkCheclist? Existing, bool Loaded, ServiceResponse<UserKinkChecklistDto>? Rejection)>
        CheckRequestedVersionTransitionAsync(
            long userKinkId,
            ChecklistVersionType? requestedVersionType,
            CancellationToken cancellationToken)
    {
        if (requestedVersionType is not { } requestedVersion || !_schemaCatalog.HasCatalog(requestedVersion))
        {
            return (null, false, null);
        }

        var existing = await _checklistRepository.GetByUserKinkIdAsync(userKinkId, cancellationToken);
        var rejection = existing is not null
            && !ChecklistVersionTransitions.IsAllowed(existing.VersionType, requestedVersion)
                ? RejectDisallowedVersionTransition()
                : null;

        return (existing, true, rejection);
    }

    /// <summary>
    /// Modo de preenchimento a gravar: vale o escolhido mais recentemente (o enviado, em empate), independentemente da
    /// disputa pelas respostas. Sem modo válido no envio, o salvo é preservado. Data no futuro é limitada ao servidor.
    /// </summary>
    private ChecklistViewModePreference? ResolveViewMode(
        ChecklistViewModePreference? incoming,
        UserKinkCheclist? existing)
    {
        var utcNow = DateTime.UtcNow;
        if (incoming is not null && incoming.UpdatedAtUtc > utcNow + ViewModeClockTolerance)
        {
            incoming = incoming with { UpdatedAtUtc = utcNow };
        }

        var saved = existing is null ? null : ReadStoredViewMode(existing);
        if (incoming is null)
        {
            return saved;
        }

        return saved is null || incoming.UpdatedAtUtc >= saved.UpdatedAtUtc ? incoming : saved;
    }

    /// <summary>Lê o modo salvo; falha de leitura não impede o salvamento e só o tipo do erro é logado.</summary>
    private ChecklistViewModePreference? ReadStoredViewMode(UserKinkCheclist existing)
    {
        try
        {
            return ChecklistAnswersDocument.TryReadViewMode(_payloadProtector.ReadAnswers(existing));
        }
        catch (Exception ex) when (ex is PayloadUnreadableException or CryptographicException or FormatException or JsonException)
        {
            _logger.LogWarning(
                "Stored checklist view mode could not be read for UserKinkId {UserKinkId} ({ExceptionType}).",
                existing.UserKinkId,
                ex.GetType().Name);
            return null;
        }
    }

    /// <summary>
    /// Subida para a Completa: preenche com o perfil só as perguntas da Completa que não estavam no catálogo de origem
    /// e ainda não têm resposta, marcadas como <c>prefilled</c>. Respostas existentes nunca mudam; sem nada novo devolve o JSON original.
    /// </summary>
    private async Task<string> ApplyUpgradePrefillAsync(
        long userKinkId,
        ChecklistAnswersDocument document,
        ChecklistVersionType sourceVersion,
        CancellationToken cancellationToken)
    {
        var answersJson = document.ToJson();
        var schemaVersion = document.SchemaVersion;
        var complete = _schemaCatalog.GetSchema(ChecklistVersionType.Complete, schemaVersion);
        var source = _schemaCatalog.GetSchema(sourceVersion, schemaVersion);
        if (complete is null || source is null)
        {
            return answersJson;
        }

        var prefill = await _prefillService.BuildAsync(userKinkId, complete, cancellationToken);
        if (prefill.Entries.Count == 0)
        {
            return answersJson;
        }

        var sourceUids = source.Items.Select(i => i.QuestionUid).ToHashSet(StringComparer.Ordinal);
        var additions = prefill.Entries
            .Where(e => !sourceUids.Contains(e.QuestionUid) && !document.Answers.ContainsKey(e.QuestionUid))
            .ToList();
        if (additions.Count == 0)
        {
            return answersJson;
        }

        try
        {
            return ChecklistAnswersDocument
                .FromEntries(schemaVersion, _schemaCatalog, document.Answers.Values.Concat(additions), ChecklistVersionType.Complete)
                .WithViewMode(document.ViewMode)
                .ToJson();
        }
        catch (ChecklistAnswersFormatException ex)
        {
            _logger.LogWarning(
                "Upgrade prefill dropped for UserKinkId {UserKinkId} (Error {FormatError}).",
                userKinkId,
                ex.Error);
            return answersJson;
        }
    }

    /// <summary>Recusa 400 da troca de edição, com a chave que o app já conhece.</summary>
    private ServiceResponse<UserKinkChecklistDto> RejectDisallowedVersionTransition() =>
        BuildLocalizedFailResponse<UserKinkChecklistDto>(
            ValidationMessageKeys.ChecklistVersionTypeDowngrade,
            VersionTransitionFallbackMessage,
            400);

    /// <summary>
    /// App antigo (PUT sem <c>versionType</c>) em checklist de edição maior que a Mínima: preserva as respostas salvas
    /// das perguntas fora do catálogo Mínimo. Nos demais casos devolve o JSON enviado (substitui tudo).
    /// </summary>
    private (string Json, ServiceResponse<UserKinkChecklistDto>? Rejection) MergeForLegacyClient(
        UpsertUserKinkChecklistRequestDto request,
        UserKinkCheclist? existing,
        string incomingJson)
    {
        if (request.VersionType is not null || existing is null || existing.VersionType == ChecklistVersionType.Minimal)
        {
            return (incomingJson, null);
        }

        var minimal = _schemaCatalog.GetSchema(ChecklistVersionType.Minimal, request.SchemaVersion.Trim());
        if (minimal is null)
        {
            return (incomingJson, null);
        }

        var minimalUids = minimal.Items.Select(i => i.QuestionUid).ToHashSet(StringComparer.Ordinal);
        try
        {
            var merged = ChecklistAnswersMerger.MergePreservingOutsideMinimal(
                _payloadProtector.ReadAnswers(existing),
                incomingJson,
                minimalUids);
            if (!_schemaCatalog.HasCatalog(existing.VersionType))
            {
                return (merged, null);
            }

            // Relê o resultado na edição salva: o que foi preservado e não existe mais no catálogo não volta a ser gravado.
            var document = ParseStoredDocument(merged, request.SchemaVersion.Trim(), existing.VersionType);
            LogDiscardedCounters(existing.UserKinkId, document);
            return (document.ToJson(), null);
        }
        catch (ChecklistAnswersFormatException ex)
        {
            // Salvo ilegível: recusa sem gravar (o salvo fica intacto) e sem logar conteúdo, só a categoria do erro.
            _logger.LogWarning(
                "Stored checklist answers could not be merged for UserKinkId {UserKinkId} (Error {FormatError}); update rejected.",
                existing.UserKinkId,
                ex.Error);
            return (
                incomingJson,
                BuildLocalizedFailResponse<UserKinkChecklistDto>(
                    ValidationMessageKeys.ChecklistStoredAnswersUnreadable,
                    "The saved checklist answers could not be read, so this update was not applied.",
                    400));
        }
    }

    /// <summary>
    /// Dados já validados e normalizados de um upsert, prontos para criar ou atualizar o checklist.
    /// </summary>
    /// <param name="SchemaVersion">Versão do schema do checklist.</param>
    /// <param name="Language">Idioma do checklist.</param>
    /// <param name="ClientUpdatedAtUtc">Instante da última edição informado pelo cliente (UTC).</param>
    /// <param name="Document">Documento de respostas já interpretado.</param>
    /// <param name="StoredAnswersJson">JSON v3 em texto plano que será protegido antes de gravar.</param>
    /// <param name="Completion">Resultado da avaliação de completude.</param>
    /// <param name="VersionType">Versão do checklist inteiro já resolvida (informada ou preservada).</param>
    private sealed record ChecklistUpsertPayload(
        string SchemaVersion,
        string Language,
        DateTime ClientUpdatedAtUtc,
        ChecklistAnswersDocument Document,
        string StoredAnswersJson,
        ChecklistCompletionResult Completion,
        ChecklistVersionType VersionType);

    /// <summary>
    /// O validador já aceitou o corpo; o Parse normaliza v1, v2 e v3 e o banco passa a guardar sempre v3 (CD-40).
    /// Devolve a rejeição 400 quando o formato legado não é mais aceito.
    /// </summary>
    private (ChecklistAnswersDocument? Document, ServiceResponse<UserKinkChecklistDto>? Rejection) ParseAndGuardLegacy(
        string answersJson,
        string schemaVersion,
        ChecklistVersionType versionType)
    {
        var document = ParseStoredDocument(answersJson, schemaVersion, versionType);
        if (document.SourceFormat == ChecklistAnswersFormatType.Legacy && !_formatOptions.AcceptLegacyWrites)
        {
            return (
                null,
                BuildLocalizedFailResponse<UserKinkChecklistDto>(
                    ValidationMessageKeys.ChecklistLegacyFormatNotAccepted,
                    "The legacy checklist answers format is no longer accepted.",
                    400));
        }

        return (document, null);
    }

    /// <summary>
    /// Cria o primeiro checklist atual do usuário (versão 1) a partir do payload do upsert.
    /// </summary>
    private async Task<ServiceResponse<UserKinkChecklistDto>> CreateFirstChecklistAsync(
        long userKinkId,
        ChecklistUpsertPayload payload,
        CancellationToken cancellationToken)
    {
        var entity = new UserKinkCheclist
        {
            UserKinkId = userKinkId,
            IsCurrent = true,
            SchemaVersion = payload.SchemaVersion,
            VersionType = payload.VersionType,
            Language = payload.Language,
            ClientUpdatedAtUtc = payload.ClientUpdatedAtUtc,
            Version = 1,
            IsActive = true
        };
        _payloadProtector.ProtectAnswers(entity, payload.StoredAnswersJson);
        ApplyCompletionStatus(entity, payload.Completion);

        var created = await _checklistRepository.AddAsync(entity, cancellationToken);
        _logger.LogInfo(
            "Created online checklist for UserKinkId {UserKinkId} (Version {Version}, SchemaVersion {SchemaVersion}, Status {Status}).",
            userKinkId,
            created.Version,
            created.SchemaVersion,
            created.Status);

        return ServiceResponse<UserKinkChecklistDto>.Ok(
            await MapWithPlainAnswersAsync(created, payload.StoredAnswersJson, null, cancellationToken),
            _validationMessages.GetMessage(ChecklistMessageKeys.ChecklistSaved, "Checklist saved online successfully."),
            ChecklistMessageKeys.ChecklistSaved);
    }

    /// <summary>
    /// Atualiza o checklist atual com controle de concorrência otimista: devolve 409 quando a versão esperada diverge e invalida o cache do link ativo após gravar.
    /// </summary>
    private async Task<ServiceResponse<UserKinkChecklistDto>> UpdateExistingChecklistAsync(
        long userKinkId,
        UserKinkCheclist existing,
        int? expectedVersion,
        ChecklistUpsertPayload payload,
        CancellationToken cancellationToken)
    {
        if (expectedVersion.HasValue && expectedVersion.Value != existing.Version)
        {
            _logger.LogWarning(
                "Checklist version conflict for UserKinkId {UserKinkId}: expected {ExpectedVersion}, current {ActualVersion}.",
                userKinkId,
                expectedVersion.Value,
                existing.Version);

            return BuildLocalizedFailResponse<UserKinkChecklistDto>(
                ChecklistMessageKeys.ChecklistVersionConflict,
                VersionConflictFallbackMessage,
                409);
        }

        existing.SchemaVersion = payload.SchemaVersion;
        existing.VersionType = payload.VersionType;
        existing.Language = payload.Language;
        _payloadProtector.ProtectAnswers(existing, payload.StoredAnswersJson);
        existing.ClientUpdatedAtUtc = payload.ClientUpdatedAtUtc;
        existing.Version += 1;
        existing.IsActive = true;
        ApplyCompletionStatus(existing, payload.Completion);
        existing.UpdateTimestamp();

        var activeShareBeforeUpdate = await _shareRepository.GetActiveByChecklistIdAsync(
            existing.Id,
            cancellationToken);
        try
        {
            var updated = await _checklistRepository.UpdateAsync(existing, cancellationToken);
            var activeShare = await RefreshShareAfterUpdateAsync(
                updated,
                payload.StoredAnswersJson,
                activeShareBeforeUpdate,
                cancellationToken);

            _logger.LogInfo(
                "Updated online checklist for UserKinkId {UserKinkId} to Version {Version} (SchemaVersion {SchemaVersion}, Status {Status}).",
                userKinkId,
                updated.Version,
                updated.SchemaVersion,
                updated.Status);

            return ServiceResponse<UserKinkChecklistDto>.Ok(
                await MapWithPlainAnswersAsync(updated, payload.StoredAnswersJson, activeShare, cancellationToken),
                _validationMessages.GetMessage(ChecklistMessageKeys.ChecklistSaved, "Checklist saved online successfully."),
                ChecklistMessageKeys.ChecklistSaved);
        }
        catch (DbUpdateConcurrencyException)
        {
            _logger.LogWarning(
                "Optimistic concurrency exception while saving checklist for UserKinkId {UserKinkId}.",
                userKinkId);

            return BuildLocalizedFailResponse<UserKinkChecklistDto>(
                ChecklistMessageKeys.ChecklistVersionConflict,
                VersionConflictFallbackMessage,
                409);
        }
    }

    /// <summary>
    /// Depois de gravar: checklist sem nenhuma resposta revoga o link ativo (mesmo efeito da exclusão) e, havendo link,
    /// invalida o cache dele com <c>CancellationToken.None</c> e falha isolada (RN-02, RN-03, RN-04).
    /// A gravação já foi confirmada, então falha na revogação ou no cache não vira erro nem conflito de versão.
    /// Devolve o link que continua valendo.
    /// </summary>
    private async Task<UserKinkChecklistShare?> RefreshShareAfterUpdateAsync(
        UserKinkCheclist checklist,
        string storedAnswersJson,
        UserKinkChecklistShare? activeShare,
        CancellationToken cancellationToken)
    {
        if (activeShare is null)
        {
            return null;
        }

        var revoked = false;
        try
        {
            if (HasNoAnswers(storedAnswersJson))
            {
                await _shareRepository.RevokeActiveByChecklistIdAsync(checklist.Id, cancellationToken);
                revoked = true;
                _logger.LogInfo("Checklist share revoked for emptied checklist of UserKinkId {UserKinkId}.", checklist.UserKinkId);
            }
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogWarning(
                "Checklist share could not be revoked for UserKinkId {UserKinkId} ({ExceptionType}).",
                checklist.UserKinkId,
                ex.GetType().Name);
        }
        finally
        {
            // RN-02 / RN-03 / RN-04: nunca SetAsync em escrita; invalida sempre sem o token da requisição.
            await InvalidateShareTokensAsync([activeShare.ShareToken]);
        }

        return revoked ? null : activeShare;
    }

    /// <summary>
    /// Indica se o JSON gravado não tem nenhuma resposta confirmada: pré-preenchida pelo perfil e não revisada não conta.
    /// Lê o texto gravado, e não o documento enviado, porque a
    /// mesclagem de app antigo e o prefill acrescentam respostas que o documento não tem.
    /// JSON ilegível devolve <c>false</c> para a leitura pública seguir o 404 uniforme, sem registrar o conteúdo.
    /// </summary>
    private static bool HasNoAnswers(string storedAnswersJson)
    {
        try
        {
            using var parsed = JsonDocument.Parse(storedAnswersJson);
            if (parsed.RootElement.ValueKind != JsonValueKind.Object)
            {
                return false;
            }

            if (parsed.RootElement.TryGetProperty(AnswersProperty, out var answers))
            {
                return answers.ValueKind == JsonValueKind.Object
                    && answers.EnumerateObject().All(IsUnconfirmedPrefill);
            }

            // Formato legado v1: o mapa de respostas fica na raiz.
            return parsed.RootElement.EnumerateObject().All(IsUnconfirmedPrefill);
        }
        catch (JsonException)
        {
            return false;
        }
    }

    /// <summary>Indica se a entrada gravada ainda é um pré-preenchimento não confirmado (número 0 ou texto <c>prefilled</c>).</summary>
    private static bool IsUnconfirmedPrefill(JsonProperty answer)
        => answer.Value.ValueKind == JsonValueKind.Object
            && answer.Value.TryGetProperty(ReviewStatusProperty, out var property)
            && ChecklistEnumWire.TryReadReviewStatus(property, out var status, out _)
            && status == ChecklistReviewStatusType.Prefilled;

    /// <summary>
    /// Lê o JSON decifrado só para decidir se o link público deve responder 404 por checklist sem respostas.
    /// Não registra o conteúdo.
    /// </summary>
    private bool HasNoShareableAnswers(UserKinkCheclist entity)
        => HasNoAnswers(_payloadProtector.ReadAnswers(entity));

    /// <inheritdoc />
    public async Task<ServiceResponse<UserKinkChecklistDto>> StartNewAsync(
        long userKinkId,
        StartNewUserKinkChecklistRequestDto request,
        CancellationToken cancellationToken = default)
    {
        try
        {
            ArgumentNullException.ThrowIfNull(request);

            var validationResult = await _startNewValidator.ValidateAsync(request, cancellationToken);
            if (!validationResult.IsValid)
            {
                return await BuildValidationErrorResponseAsync<UserKinkChecklistDto>(
                    validationResult.Errors,
                    cancellationToken: cancellationToken);
            }

            var activeCount = await _checklistRepository.CountActiveByUserKinkIdAsync(userKinkId, cancellationToken);
            var planLimit = await _planLimitService.EvaluateStartNewAsync(
                userKinkId,
                activeCount,
                cancellationToken);

            if (!planLimit.IsAllowed)
            {
                return BuildLocalizedFailResponse<UserKinkChecklistDto>(
                    ChecklistMessageKeys.ChecklistPlanLimitReached,
                    "Checklist limit reached for your plan. Export your current checklist or enable replace.",
                    409);
            }

            await ApplyPlanLimitReplaceOrClearAsync(userKinkId, planLimit.RequiresReplace, activeCount, cancellationToken);

            var schemaVersion = string.IsNullOrWhiteSpace(request.SchemaVersion)
                ? DefaultSchemaVersion
                : request.SchemaVersion.Trim();
            var language = string.IsNullOrWhiteSpace(request.Language)
                ? DefaultLanguage
                : request.Language.Trim();
            var nowUtc = DateTime.UtcNow;

            var entity = new UserKinkCheclist
            {
                UserKinkId = userKinkId,
                IsCurrent = true,
                SchemaVersion = schemaVersion,
                VersionType = request.VersionType ?? ChecklistVersionType.Minimal,
                Language = language,
                ClientUpdatedAtUtc = nowUtc,
                Version = 1,
                Status = ChecklistCompletionStatusType.InProgress,
                CompletedAtUtc = null,
                IsActive = true
            };
            var initialAnswersJson = await BuildInitialAnswersAsync(userKinkId, schemaVersion, entity.VersionType, cancellationToken);
            _payloadProtector.ProtectAnswers(entity, initialAnswersJson);

            var created = await _checklistRepository.AddAsync(entity, cancellationToken);
            _logger.LogInfo(
                "Started new online checklist for UserKinkId {UserKinkId} (Id {ChecklistId}, RequiresReplace={RequiresReplace}, Max={MaxChecklists}).",
                userKinkId,
                created.Id,
                planLimit.RequiresReplace,
                planLimit.MaxChecklists);

            return ServiceResponse<UserKinkChecklistDto>.Ok(
                await MapWithPlainAnswersAsync(created, initialAnswersJson, null, cancellationToken),
                _validationMessages.GetMessage(
                    ChecklistMessageKeys.ChecklistStarted,
                    "New checklist session started successfully."),
                ChecklistMessageKeys.ChecklistStarted);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (ArgumentNullException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error starting new online checklist for UserKinkId {UserKinkId}.", userKinkId);
            return BuildUnexpectedErrorResponse<UserKinkChecklistDto>();
        }
    }

    /// <summary>RequiresReplace / create adicional: decisão exclusiva do plan limit service.</summary>
    private async Task ApplyPlanLimitReplaceOrClearAsync(
        long userKinkId,
        bool requiresReplace,
        int activeCount,
        CancellationToken cancellationToken)
    {
        if (requiresReplace)
        {
            var revokedShareTokens = await _shareRepository.RevokeAllActiveByUserKinkIdAsync(
                userKinkId,
                cancellationToken);
            await InvalidateShareTokensAsync(revokedShareTokens);
            var removedShareTokens = await _checklistRepository.DeleteAllByUserKinkIdAsync(
                userKinkId,
                cancellationToken);
            await InvalidateShareTokensAsync(removedShareTokens);
        }
        else if (activeCount > 0)
        {
            await _checklistRepository.ClearCurrentFlagsAsync(userKinkId, cancellationToken);
        }
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<bool>> DeleteCurrentAsync(
        long userKinkId,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var tokensToInvalidate = new List<Guid>();
            var current = await _checklistRepository.GetByUserKinkIdAsync(userKinkId, cancellationToken);
            if (current is not null)
            {
                var allTokens = await _shareRepository.ListAllTokensByChecklistIdAsync(current.Id, cancellationToken);
                if (allTokens is not null)
                {
                    tokensToInvalidate.AddRange(allTokens);
                }

                var revokedToken = await _shareRepository.RevokeActiveByChecklistIdAsync(
                    current.Id,
                    cancellationToken);
                if (revokedToken is Guid token && token != Guid.Empty)
                {
                    tokensToInvalidate.Add(token);
                }
            }

            var (deleted, deletedToken) = await _checklistRepository.DeleteByUserKinkIdAsync(
                userKinkId,
                cancellationToken);
            if (deletedToken is Guid removedToken && removedToken != Guid.Empty)
            {
                tokensToInvalidate.Add(removedToken);
            }

            if (tokensToInvalidate.Count > 0)
            {
                await InvalidateShareTokensAsync(tokensToInvalidate);
            }

            _logger.LogInfo(
                "Checklist deletion processed for UserKinkId {UserKinkId} (Removed={Removed}).",
                userKinkId,
                deleted);

            return ServiceResponse<bool>.Ok(
                true,
                _validationMessages.GetMessage(ChecklistMessageKeys.ChecklistDeleted, "Saved checklist removed successfully."),
                ChecklistMessageKeys.ChecklistDeleted);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting online checklist for UserKinkId {UserKinkId}.", userKinkId);
            return BuildUnexpectedErrorResponse<bool>();
        }
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<ChecklistShareDto>> GenerateShareTokenAsync(
        long userKinkId,
        GenerateChecklistShareRequestDto request,
        CancellationToken cancellationToken = default)
    {
        try
        {
            ArgumentNullException.ThrowIfNull(request);

            var gateError = await ValidateGenerateShareGateAsync(request, cancellationToken);
            if (gateError is not null)
            {
                return gateError;
            }

            var canEditMetadata = await _sharePlanLimitService.CanEditShareMetadataAsync(
                userKinkId,
                cancellationToken);

            var existing = await _checklistRepository.GetByUserKinkIdAsync(userKinkId, cancellationToken);
            if (existing is null || !existing.IsActive)
            {
                return BuildLocalizedFailResponse<ChecklistShareDto>(
                    ChecklistMessageKeys.ChecklistNotFound,
                    "No saved online checklist was found for this user.",
                    404);
            }

            // Link ativo: opções e regeneração não dependem de completude (RN-12).
            var existingShareResult = await TryHandleExistingShareAsync(
                existing,
                request,
                canEditMetadata,
                userKinkId,
                cancellationToken);
            if (existingShareResult is not null)
            {
                return existingShareResult;
            }

            // Primeiro link: exige checklist completo (RN-13).
            var incompleteError = await EnsureChecklistReadyForShareAsync(existing, cancellationToken);
            if (incompleteError is not null)
            {
                return incompleteError;
            }

            return await CreateShareUnderPlanLimitsAsync(
                existing,
                request,
                canEditMetadata,
                userKinkId,
                cancellationToken);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (ArgumentNullException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error generating checklist share token for UserKinkId {UserKinkId}.", userKinkId);
            return BuildUnexpectedErrorResponse<ChecklistShareDto>();
        }
    }

    /// <summary>
    /// Valida as opções de geração do link; devolve <c>null</c> quando válidas ou a resposta 422 quando inválidas.
    /// </summary>
    private async Task<ServiceResponse<ChecklistShareDto>?> ValidateGenerateShareGateAsync(
        GenerateChecklistShareRequestDto request,
        CancellationToken cancellationToken)
    {
        var generateValidation = await _generateShareValidator.ValidateAsync(request, cancellationToken);
        if (generateValidation.IsValid)
        {
            return null;
        }

        return await BuildValidationErrorResponseAsync<ChecklistShareDto>(
            generateValidation.Errors,
            ChecklistMessageKeys.ChecklistShareMetadataInvalid,
            "Share generation options are invalid.",
            422,
            cancellationToken);
    }

    /// <summary>
    /// Reavalia a completude do checklist e sincroniza <c>Status</c>/<c>CompletedAtUtc</c>. Devolve <c>null</c> quando completo ou a resposta 422 quando o compartilhamento ainda não é permitido.
    /// </summary>
    private async Task<ServiceResponse<ChecklistShareDto>?> EnsureChecklistReadyForShareAsync(
        UserKinkCheclist existing,
        CancellationToken cancellationToken)
    {
        var plainAnswers = _payloadProtector.ReadAnswers(existing);
        var completion = await _completionService.EvaluateAsync(
            existing.SchemaVersion,
            plainAnswers,
            existing.VersionType,
            cancellationToken);

        if (!completion.IsComplete)
        {
            if (existing.Status != ChecklistCompletionStatusType.InProgress || existing.CompletedAtUtc is not null)
            {
                existing.Status = ChecklistCompletionStatusType.InProgress;
                existing.CompletedAtUtc = null;
                existing.UpdateTimestamp();
                await _checklistRepository.UpdateAsync(existing, cancellationToken);
                await InvalidateActiveShareOfChecklistAsync(existing.Id);
            }

            return await BuildValidationErrorResponseAsync<ChecklistShareDto>(
                completion.ValidationFailures,
                ChecklistMessageKeys.ChecklistIncompleteForShare,
                "Complete and save all checklist questions before enabling sharing.",
                422,
                cancellationToken);
        }

        if (existing.Status != ChecklistCompletionStatusType.Completed || existing.CompletedAtUtc is null)
        {
            existing.Status = ChecklistCompletionStatusType.Completed;
            existing.CompletedAtUtc ??= DateTime.UtcNow;
            existing.UpdateTimestamp();
            await _checklistRepository.UpdateAsync(existing, cancellationToken);
            await InvalidateActiveShareOfChecklistAsync(existing.Id);
        }

        return null;
    }

    /// <summary>
    /// Trata o caso de já existir link ativo no checklist (regenerar, alternar inclusão do perfil ou devolver o atual). Devolve <c>null</c> quando não há link ativo e um novo deve ser criado.
    /// </summary>
    private async Task<ServiceResponse<ChecklistShareDto>?> TryHandleExistingShareAsync(
        UserKinkCheclist existing,
        GenerateChecklistShareRequestDto request,
        bool canEditMetadata,
        long userKinkId,
        CancellationToken cancellationToken)
    {
        var activeOnChecklist = await _shareRepository.GetActiveByChecklistIdAsync(
            existing.Id,
            cancellationToken);

        if (activeOnChecklist is null)
        {
            return null;
        }

        if (request.Regenerate)
        {
            return await RegenerateExistingShareAsync(
                activeOnChecklist,
                existing,
                request,
                canEditMetadata,
                userKinkId,
                cancellationToken);
        }

        return await UpdateExistingShareOptionsAsync(
            activeOnChecklist,
            existing,
            request,
            canEditMetadata,
            userKinkId,
            cancellationToken);
    }

    /// <summary>
    /// Atualiza inclusão de perfil e/ou permissão de exportação em um link ativo sem trocar o token, gravando no banco e invalidando o cache após gravar (RN-02, RN-03).
    /// Só recaptura o snapshot do perfil quando a inclusão dele muda; sem mudança nas opções, devolve o link atual sem gravar.
    /// </summary>
    private async Task<ServiceResponse<ChecklistShareDto>> UpdateExistingShareOptionsAsync(
        UserKinkChecklistShare activeOnChecklist,
        UserKinkCheclist checklist,
        GenerateChecklistShareRequestDto request,
        bool canEditMetadata,
        long userKinkId,
        CancellationToken cancellationToken)
    {
        var includeProfileChanged = request.IncludeProfile.HasValue
            && activeOnChecklist.IncludeProfile != request.IncludeProfile.Value;
        var allowPartnerExportChanged = request.AllowPartnerExport.HasValue
            && activeOnChecklist.AllowPartnerExport != request.AllowPartnerExport.Value;

        if (!includeProfileChanged && !allowPartnerExportChanged)
        {
            return BuildShareEnabledOk(activeOnChecklist, checklist.Status, canEditMetadata);
        }

        if (includeProfileChanged)
        {
            var requestedInclude = request.IncludeProfile!.Value;
            var (snapshot, snapshotError) = await ResolveProfileSnapshotForShareAsync(
                userKinkId,
                requestedInclude,
                cancellationToken);
            if (snapshotError is not null)
            {
                return snapshotError;
            }

            ApplyShareProfileSnapshot(activeOnChecklist, requestedInclude, snapshot);
        }

        if (allowPartnerExportChanged)
        {
            activeOnChecklist.AllowPartnerExport = request.AllowPartnerExport!.Value;
        }

        activeOnChecklist.UpdateTimestamp();

        var updated = await _shareRepository.UpdateAsync(activeOnChecklist, cancellationToken);
        await InvalidateShareTokensAsync([updated.ShareToken]);

        var (messageKey, fallback) = ResolveShareOptionsUpdateMessage(
            updated,
            includeProfileChanged,
            allowPartnerExportChanged);

        return ServiceResponse<ChecklistShareDto>.Ok(
            MapShareDto(updated, checklist.Status, canEditMetadata),
            _validationMessages.GetMessage(messageKey, fallback),
            messageKey);
    }

    /// <summary>
    /// Escolhe a chave de mensagem após atualizar perfil e/ou permissão de exportação em link ativo.
    /// </summary>
    private static (string Key, string Fallback) ResolveShareOptionsUpdateMessage(
        UserKinkChecklistShare updated,
        bool includeProfileChanged,
        bool allowPartnerExportChanged)
    {
        if (includeProfileChanged && allowPartnerExportChanged)
        {
            return (ChecklistMessageKeys.ChecklistShareEnabled, "Checklist sharing link generated successfully.");
        }

        if (includeProfileChanged)
        {
            return updated.IncludeProfile
                ? (ChecklistMessageKeys.ChecklistShareProfileIncluded, "Profile interests included in the sharing link.")
                : (ChecklistMessageKeys.ChecklistShareProfileExcluded, "Profile interests excluded from the sharing link.");
        }

        return updated.AllowPartnerExport
            ? (ChecklistMessageKeys.ChecklistSharePartnerExportAllowed, "Anyone with the link can now export or print the checklist.")
            : (ChecklistMessageKeys.ChecklistSharePartnerExportBlocked, "Export and print options were turned off for this link.");
    }

    /// <summary>
    /// Troca o token de um link ativo por um novo, grava no banco primeiro e depois invalida o cache do token anterior com <c>CancellationToken.None</c>, sem gravar no cache (RN-02, RN-03).
    /// </summary>
    private async Task<ServiceResponse<ChecklistShareDto>> RegenerateExistingShareAsync(
        UserKinkChecklistShare activeOnChecklist,
        UserKinkCheclist checklist,
        GenerateChecklistShareRequestDto request,
        bool canEditMetadata,
        long userKinkId,
        CancellationToken cancellationToken)
    {
        var regenIncludeProfile = await ResolveEffectiveIncludeProfileAsync(
            userKinkId,
            request.IncludeProfile,
            cancellationToken);
        var (regenSnapshot, regenError) = await ResolveProfileSnapshotForShareAsync(
            userKinkId,
            regenIncludeProfile,
            cancellationToken);
        if (regenError is not null)
        {
            return regenError;
        }

        var previousToken = activeOnChecklist.ShareToken;
        activeOnChecklist.ShareToken = Guid.NewGuid();
        if (request.AllowPartnerExport.HasValue)
        {
            activeOnChecklist.AllowPartnerExport = request.AllowPartnerExport.Value;
        }
        ApplyShareProfileSnapshot(activeOnChecklist, regenIncludeProfile, regenSnapshot);
        ApplyExpirationIfAllowed(activeOnChecklist, request);
        activeOnChecklist.UpdateTimestamp();

        var regenerated = await _shareRepository.UpdateAsync(activeOnChecklist, cancellationToken);
        if (previousToken != Guid.Empty)
        {
            await InvalidateShareTokensAsync([previousToken]);
        }

        _logger.LogInfo(
            "Checklist share token regenerated for UserKinkId {UserKinkId} (TokenPrefix={TokenPrefix}).",
            userKinkId,
            regenerated.ShareToken.ToString("N")[..8]);

        return BuildShareEnabledOk(regenerated, checklist.Status, canEditMetadata);
    }

    /// <summary>
    /// Define <c>IncludeProfile</c> no link e grava ou limpa o snapshot protegido do perfil conforme o caso.
    /// </summary>
    private void ApplyShareProfileSnapshot(
        UserKinkChecklistShare share,
        bool includeProfile,
        SharedProfileSnapshot? snapshot)
    {
        share.IncludeProfile = includeProfile;
        if (includeProfile)
        {
            ApplyProtectedProfileSnapshot(share, snapshot);
        }
        else
        {
            ClearProtectedProfileSnapshot(share);
        }
    }

    /// <summary>
    /// Cria um link novo respeitando o limite do plano: reaproveita o último link no plano gratuito, revoga os ativos quando o plano exige substituição e recusa com 409 quando o limite foi atingido.
    /// </summary>
    private async Task<ServiceResponse<ChecklistShareDto>> CreateShareUnderPlanLimitsAsync(
        UserKinkCheclist existing,
        GenerateChecklistShareRequestDto request,
        bool canEditMetadata,
        long userKinkId,
        CancellationToken cancellationToken)
    {
        var allowPartnerExport = request.AllowPartnerExport ?? true;
        var includeProfile = await ResolveEffectiveIncludeProfileAsync(
            userKinkId,
            request.IncludeProfile,
            cancellationToken);
        var (snapshot, snapshotError) = await ResolveProfileSnapshotForShareAsync(
            userKinkId,
            includeProfile,
            cancellationToken);
        if (snapshotError is not null)
        {
            return snapshotError;
        }

        var activeCount = await _shareRepository.CountActiveByUserKinkIdAsync(userKinkId, cancellationToken);
        var planLimit = await _sharePlanLimitService.EvaluateCreateShareAsync(
            userKinkId,
            activeCount,
            cancellationToken);

        if (!planLimit.IsAllowed)
        {
            return BuildLocalizedFailResponse<ChecklistShareDto>(
                ChecklistMessageKeys.ChecklistSharePlanLimitReached,
                "Share link limit reached for your plan.",
                409);
        }

        if (planLimit.MaxShares == ChecklistSharePlanLimitService.FreePlanMaxShares)
        {
            var latestFreeShare = await _shareRepository.GetLatestByUserKinkIdAsync(
                userKinkId,
                cancellationToken);
            if (latestFreeShare is not null)
            {
                var previousFreeToken = latestFreeShare.ShareToken;
                latestFreeShare.UserKinkCheclistId = existing.Id;
                latestFreeShare.ShareToken = Guid.NewGuid();
                latestFreeShare.Label = UserKinkChecklistShare.CreateDefaultLabel(DateTime.UtcNow);
                latestFreeShare.ExpiresAtUtc = ResolveExpirationIfAllowed(request);
                latestFreeShare.RevokedAtUtc = null;
                latestFreeShare.AllowPartnerExport = allowPartnerExport;
                ApplyShareProfileSnapshot(latestFreeShare, includeProfile, snapshot);

                latestFreeShare.IsActive = true;
                latestFreeShare.UpdateTimestamp();

                var reusedShare = await _shareRepository.UpdateAsync(latestFreeShare, cancellationToken);
                if (previousFreeToken != Guid.Empty)
                {
                    await InvalidateShareTokensAsync([previousFreeToken]);
                }

                _logger.LogInfo(
                    "Checklist share token reused on Free plan for UserKinkId {UserKinkId} (TokenPrefix={TokenPrefix}).",
                    userKinkId,
                    reusedShare.ShareToken.ToString("N")[..8]);

                return BuildShareEnabledOk(reusedShare, existing.Status, canEditMetadata);
            }
        }

        if (planLimit.RequiresReplace)
        {
            var revoked = await _shareRepository.RevokeAllActiveByUserKinkIdAsync(
                userKinkId,
                cancellationToken);
            await InvalidateShareTokensAsync(revoked);
        }

        var createdAtUtc = DateTime.UtcNow;
        var newShare = new UserKinkChecklistShare
        {
            UserKinkCheclistId = existing.Id,
            UserKinkId = userKinkId,
            ShareToken = Guid.NewGuid(),
            Label = UserKinkChecklistShare.CreateDefaultLabel(createdAtUtc),
            ExpiresAtUtc = ResolveExpirationIfAllowed(request),
            IncludeProfile = includeProfile,
            AllowPartnerExport = allowPartnerExport,
            IsActive = true
        };
        if (includeProfile)
        {
            ApplyProtectedProfileSnapshot(newShare, snapshot);
        }

        var createdShare = await _shareRepository.AddAsync(newShare, cancellationToken);

        _logger.LogInfo(
            "Checklist share token created for UserKinkId {UserKinkId} (RequiresReplace={RequiresReplace}, TokenPrefix={TokenPrefix}).",
            userKinkId,
            planLimit.RequiresReplace,
            createdShare.ShareToken.ToString("N")[..8]);

        return BuildShareEnabledOk(createdShare, existing.Status, canEditMetadata);
    }

    /// <summary>
    /// Monta a resposta de sucesso padrão de link de compartilhamento habilitado.
    /// </summary>
    private ServiceResponse<ChecklistShareDto> BuildShareEnabledOk(
        UserKinkChecklistShare share,
        ChecklistCompletionStatusType status,
        bool canEditMetadata) =>
        ServiceResponse<ChecklistShareDto>.Ok(
            MapShareDto(share, status, canEditMetadata),
            _validationMessages.GetMessage(
                ChecklistMessageKeys.ChecklistShareEnabled,
                "Checklist sharing link generated successfully."),
            ChecklistMessageKeys.ChecklistShareEnabled);

    /// <summary>
    /// Aplica ao link a expiração pedida; sem preset informado, mantém a expiração atual.
    /// </summary>
    private static void ApplyExpirationIfAllowed(
        UserKinkChecklistShare share,
        GenerateChecklistShareRequestDto request)
    {
        if (string.IsNullOrWhiteSpace(request.ExpiresPreset))
        {
            return;
        }

        share.ExpiresAtUtc = ResolveExpiresAtUtc(request.ExpiresPreset.Trim(), request.ExpiresAtUtc);
    }

    /// <summary>
    /// Resolve a expiração (UTC) do pedido para um link novo; <c>null</c> significa sem expiração.
    /// </summary>
    private static DateTime? ResolveExpirationIfAllowed(GenerateChecklistShareRequestDto request)
    {
        if (string.IsNullOrWhiteSpace(request.ExpiresPreset))
        {
            return null;
        }

        return ResolveExpiresAtUtc(request.ExpiresPreset.Trim(), request.ExpiresAtUtc);
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<ChecklistShareDto>> UpdateShareMetadataAsync(
        long userKinkId,
        UpdateChecklistShareMetadataRequestDto request,
        CancellationToken cancellationToken = default)
    {
        try
        {
            ArgumentNullException.ThrowIfNull(request);

            var validationResult = await _shareMetadataValidator.ValidateAsync(request, cancellationToken);
            if (!validationResult.IsValid)
            {
                return await BuildValidationErrorResponseAsync<ChecklistShareDto>(
                    validationResult.Errors,
                    ChecklistMessageKeys.ChecklistShareMetadataInvalid,
                    "Share metadata update is invalid.",
                    422,
                    cancellationToken);
            }

            var canEdit = await _sharePlanLimitService.CanEditShareMetadataAsync(userKinkId, cancellationToken);
            if (!canEdit && request.Label is not null)
            {
                return BuildLocalizedFailResponse<ChecklistShareDto>(
                    ChecklistMessageKeys.ChecklistShareMetadataPaidOnly,
                    "Updating share label and expiration requires a paid plan.",
                    403);
            }

            var existing = await _checklistRepository.GetByUserKinkIdAsync(userKinkId, cancellationToken);
            if (existing is null || !existing.IsActive)
            {
                return BuildLocalizedFailResponse<ChecklistShareDto>(
                    ChecklistMessageKeys.ChecklistNotFound,
                    "No saved online checklist was found for this user.",
                    404);
            }

            var activeShare = await _shareRepository.GetActiveByChecklistIdAsync(existing.Id, cancellationToken);
            if (activeShare is null)
            {
                return BuildLocalizedFailResponse<ChecklistShareDto>(
                    ChecklistMessageKeys.ChecklistSharedNotFound,
                    SharedChecklistUnavailableMessage,
                    404);
            }

            var previousToken = activeShare.ShareToken;
            var updateLabel = request.Label is not null;
            var newLabel = updateLabel ? request.Label!.Trim() : null;
            var updateExpiresAt = !string.IsNullOrWhiteSpace(request.ExpiresPreset);
            var newExpiresAtUtc = updateExpiresAt
                ? ResolveExpiresAtUtc(request.ExpiresPreset!.Trim(), request.ExpiresAtUtc)
                : null;
            var updatedAtUtc = DateTime.UtcNow;

            var updated = await _shareRepository.UpdateMetadataAsync(
                activeShare.Id,
                updateLabel,
                newLabel,
                updateExpiresAt,
                newExpiresAtUtc,
                updatedAtUtc,
                cancellationToken);
            if (updated is null)
            {
                await InvalidateShareTokensAsync([previousToken]);
                return BuildLocalizedFailResponse<ChecklistShareDto>(
                    ChecklistMessageKeys.ChecklistSharedNotFound,
                    SharedChecklistUnavailableMessage,
                    404);
            }

            await InvalidateShareTokensAsync([previousToken, updated.ShareToken]);

            _logger.LogInfo(
                "Checklist share metadata updated for UserKinkId {UserKinkId} (TokenPrefix={TokenPrefix}).",
                userKinkId,
                updated.ShareToken.ToString("N")[..8]);

            return ServiceResponse<ChecklistShareDto>.Ok(
                MapShareDto(updated, existing.Status, canEditMetadata: true),
                _validationMessages.GetMessage(
                    ChecklistMessageKeys.ChecklistShareMetadataUpdated,
                    "Share label and expiration updated successfully."),
                ChecklistMessageKeys.ChecklistShareMetadataUpdated);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (ArgumentNullException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating checklist share metadata for UserKinkId {UserKinkId}.", userKinkId);
            return BuildUnexpectedErrorResponse<ChecklistShareDto>();
        }
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<bool>> RevokeShareTokenAsync(
        long userKinkId,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var existing = await _checklistRepository.GetByUserKinkIdAsync(userKinkId, cancellationToken);
            if (existing is not null && existing.IsActive)
            {
                var tokensToInvalidate = new List<Guid>();
                var allTokens = await _shareRepository.ListAllTokensByChecklistIdAsync(existing.Id, cancellationToken);
                if (allTokens is not null)
                {
                    tokensToInvalidate.AddRange(allTokens);
                }

                var previousShareToken = await _shareRepository.RevokeActiveByChecklistIdAsync(
                    existing.Id,
                    cancellationToken);
                if (previousShareToken is Guid token && token != Guid.Empty)
                {
                    tokensToInvalidate.Add(token);
                }

                if (tokensToInvalidate.Count > 0)
                {
                    await InvalidateShareTokensAsync(tokensToInvalidate);
                }

                _logger.LogInfo("Checklist share deleted for UserKinkId {UserKinkId}.", userKinkId);
            }

            return ServiceResponse<bool>.Ok(
                true,
                _validationMessages.GetMessage(
                    ChecklistMessageKeys.ChecklistShareRevoked,
                    "Checklist sharing link removed successfully."),
                ChecklistMessageKeys.ChecklistShareRevoked);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error revoking checklist share token for UserKinkId {UserKinkId}.", userKinkId);
            return BuildUnexpectedErrorResponse<bool>();
        }
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<SharedChecklistPublicDto>> GetSharedByTokenAsync(
        Guid shareToken,
        CancellationToken cancellationToken = default)
    {
        try
        {
            if (shareToken == Guid.Empty)
            {
                return BuildLocalizedFailResponse<SharedChecklistPublicDto>(
                    ChecklistMessageKeys.ChecklistSharedNotFound,
                    SharedChecklistUnavailableMessage,
                    404);
            }

            var (existing, loadedFromDatabase) = await LoadSharedChecklistAsync(shareToken, cancellationToken);

            if (existing is null
                || !existing.IsActive
                || HasNoShareableAnswers(existing))
            {
                return BuildLocalizedFailResponse<SharedChecklistPublicDto>(
                    ChecklistMessageKeys.ChecklistSharedNotFound,
                    SharedChecklistUnavailableMessage,
                    404);
            }

            if (loadedFromDatabase)
            {
                await _sharedChecklistCache.SetAsync(existing, shareToken, cancellationToken);
            }

            var activeShare = existing.Shares.FirstOrDefault(s => s.ShareToken == shareToken);
            if (activeShare is null)
            {
                return BuildLocalizedFailResponse<SharedChecklistPublicDto>(
                    ChecklistMessageKeys.ChecklistSharedNotFound,
                    SharedChecklistUnavailableMessage,
                    404);
            }

            // Visão pública (D-21): parse em memória, sem origin/reviewStatus e sem persistir nada (CD-43).
            var publicAnswers = TryBuildPublicAnswers(existing, shareToken);
            if (publicAnswers is null)
            {
                return BuildLocalizedFailResponse<SharedChecklistPublicDto>(
                    ChecklistMessageKeys.ChecklistSharedNotFound,
                    SharedChecklistUnavailableMessage,
                    404);
            }

            var resolvedSnapshot = activeShare is { IncludeProfile: true }
                ? ReadProfileSnapshot(activeShare)
                : null;
            var publicProfile = resolvedSnapshot?.ToPublicDto();
            var owner = publicProfile is not null && !string.IsNullOrWhiteSpace(publicProfile.DisplayName)
                ? publicProfile.DisplayName
                : await ResolvePublicOwnerNameAsync(
                    existing.UserKinkId,
                    existing.UserKink,
                    cancellationToken);

            return ServiceResponse<SharedChecklistPublicDto>.Ok(
                new SharedChecklistPublicDto(
                    existing.SchemaVersion,
                    existing.Language,
                    publicAnswers,
                    existing.CompletedAtUtc,
                    existing.UpdatedAt,
                    owner,
                    publicProfile,
                    activeShare.ExpiresAtUtc,
                    existing.VersionType,
                    activeShare.AllowPartnerExport),
                _validationMessages.GetMessage(
                    ChecklistMessageKeys.ChecklistSharedRetrieved,
                    "Shared checklist retrieved successfully."),
                ChecklistMessageKeys.ChecklistSharedRetrieved);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(
                ex,
                "Error retrieving shared checklist for TokenPrefix {TokenPrefix}.",
                shareToken == Guid.Empty ? "empty" : shareToken.ToString("N")[..8]);
            return BuildUnexpectedErrorResponse<SharedChecklistPublicDto>();
        }
    }

    /// <summary>
    /// Lê o checklist do link no cache público e, na ausência, no banco. <c>LoadedFromDatabase</c> indica que a
    /// entrada ainda pode ser gravada no cache.
    /// </summary>
    private async Task<(UserKinkCheclist? Checklist, bool LoadedFromDatabase)> LoadSharedChecklistAsync(
        Guid shareToken,
        CancellationToken cancellationToken)
    {
        var cached = await _sharedChecklistCache.TryGetAsync(shareToken, cancellationToken);
        if (cached is not null)
        {
            return (cached, false);
        }

        var resolved = await _shareRepository.GetActiveWithChecklistByTokenAsync(shareToken, cancellationToken);
        if (resolved is null)
        {
            return (null, false);
        }

        var checklist = resolved.Value.Checklist;
        // Cada token tem a própria chave. Plano pago pode manter vários links ativos no mesmo checklist.
        checklist.Shares = new List<UserKinkChecklistShare> { resolved.Value.Share };
        return (checklist, true);
    }

    /// <summary>
    /// Decide se o link inclui o perfil: usa o valor pedido ou, na ausência, o padrão salvo no perfil (falso quando não há perfil ativo).
    /// </summary>
    private async Task<bool> ResolveEffectiveIncludeProfileAsync(
        long userKinkId,
        bool? requestedIncludeProfile,
        CancellationToken cancellationToken)
    {
        if (requestedIncludeProfile.HasValue)
        {
            return requestedIncludeProfile.Value;
        }

        var profile = await _profileRepository.GetByUserKinkIdAsync(userKinkId, cancellationToken);
        if (profile is null || !profile.IsActive || string.IsNullOrEmpty(profile.MetadataProtected))
        {
            return false;
        }

        var metadata = _profileProtector.UnprotectMetadata(profile.MetadataProtected, profile.UserKinkId);
        return metadata.IncludeProfileInShareByDefault;
    }

    /// <summary>
    /// Monta o snapshot do perfil para o link. Devolve erro 422 quando a inclusão foi pedida mas não há perfil ativo salvo.
    /// </summary>
    private async Task<(SharedProfileSnapshot? Snapshot, ServiceResponse<ChecklistShareDto>? Error)>
        ResolveProfileSnapshotForShareAsync(
            long userKinkId,
            bool includeProfile,
            CancellationToken cancellationToken)
    {
        if (!includeProfile)
        {
            return (null, null);
        }

        var profile = await _profileRepository.GetByUserKinkIdAsync(userKinkId, cancellationToken);
        if (profile is null || !profile.IsActive || string.IsNullOrEmpty(profile.MetadataProtected))
        {
            return (
                null,
                BuildLocalizedFailResponse<ChecklistShareDto>(
                    ProfileMessageKeys.ProfileRequiredForShareInclude,
                    "Complete and save your profile before including it in a share link.",
                    422));
        }

        var metadata = _profileProtector.UnprotectMetadata(profile.MetadataProtected, profile.UserKinkId);
        var displayName = ResolveProfileDisplayName(profile, profile.UserKinkId);
        return (SharedProfileSnapshot.FromMetadata(displayName, metadata, DateTime.UtcNow), null);
    }

    /// <summary>
    /// Nome público do dono: DisplayName do perfil quando existir; senão Login decifrado (nunca e-mail).
    /// </summary>
    private async Task<string> ResolvePublicOwnerNameAsync(
        long userKinkId,
        UserKink? ownerUser,
        CancellationToken cancellationToken)
    {
        var fallback = ResolveOwnerLoginFallback(ownerUser);
        if (userKinkId <= 0)
        {
            return fallback;
        }

        var profile = await _profileRepository.GetByUserKinkIdAsync(userKinkId, cancellationToken);
        if (profile is not null)
        {
            var protectedDisplayName = ResolveProfileDisplayName(profile, userKinkId);
            if (!string.IsNullOrWhiteSpace(protectedDisplayName))
            {
                return protectedDisplayName;
            }
        }

        return fallback;
    }

    /// <summary>
    /// Decifra o nome de exibição do perfil; devolve vazio quando ausente ou sem <c>PayloadId</c> do usuário.
    /// </summary>
    private string ResolveProfileDisplayName(UserKinkProfile profile, long userKinkId)
    {
        if (string.IsNullOrEmpty(profile.DisplayNameProtected))
        {
            return string.Empty;
        }

        var payloadId = profile.UserKink?.PayloadId ?? Guid.Empty;
        if (payloadId == Guid.Empty)
        {
            return string.Empty;
        }

        return _profileProtector.UnprotectText(
            profile.DisplayNameProtected,
            EnvelopeAadContext.Create(KcmCryptoConventions.DisplayNameKind, payloadId, userKinkId)).Trim();
    }

    /// <summary>
    /// Obtém o login do dono para uso como nome público de último recurso (nunca o e-mail).
    /// </summary>
    private string ResolveOwnerLoginFallback(UserKink? ownerUser)
    {
        if (ownerUser is null)
        {
            return string.Empty;
        }

        if (!string.IsNullOrWhiteSpace(ownerUser.Login))
        {
            return ownerUser.Login.Trim();
        }

        if (!string.IsNullOrEmpty(ownerUser.LoginProtected) && ownerUser.PayloadId != Guid.Empty)
        {
            return _profileProtector.UnprotectText(
                ownerUser.LoginProtected,
                EnvelopeAadContext.Create(KcmCryptoConventions.LoginKind, ownerUser.PayloadId, 0)).Trim();
        }

        return string.Empty;
    }

    /// <summary>
    /// Atualiza <c>Status</c> e <c>CompletedAtUtc</c> da entidade conforme o resultado de completude.
    /// </summary>
    private static void ApplyCompletionStatus(UserKinkCheclist entity, ChecklistCompletionResult completion)
    {
        if (completion.IsComplete)
        {
            entity.Status = ChecklistCompletionStatusType.Completed;
            entity.CompletedAtUtc ??= DateTime.UtcNow;
            return;
        }

        entity.Status = ChecklistCompletionStatusType.InProgress;
        entity.CompletedAtUtc = null;
    }

    /// <summary>
    /// Converte a entidade em DTO lendo e decifrando as respostas armazenadas e as devolve em v3.
    /// </summary>
    private async Task<UserKinkChecklistDto> MapWithDecryptedAnswersAsync(
        UserKinkCheclist entity,
        UserKinkChecklistShare? activeShare,
        CancellationToken cancellationToken)
    {
        var canEdit = await _sharePlanLimitService.CanEditShareMetadataAsync(
            entity.UserKinkId,
            cancellationToken);
        var answersJson = await ResolveAnswersForReadAsync(entity, activeShare, cancellationToken);
        return MapToDto(entity, answersJson, activeShare, canEdit);
    }

    /// <summary>
    /// Leitura do dono (CD-41): converte v1 e v2 em memória e, com <c>PersistOnRead</c>, regrava v3 sem alterar
    /// <c>Version</c>, <c>UpdatedAt</c> nem <c>ClientUpdatedAtUtc</c>. Documento já v3 ou com valor não mapeado nunca é regravado. JSON ilegível devolve o texto plano atual, sem persistir.
    /// </summary>
    private async Task<string> ResolveAnswersForReadAsync(
        UserKinkCheclist entity,
        UserKinkChecklistShare? activeShare,
        CancellationToken cancellationToken)
    {
        var plainAnswers = _payloadProtector.ReadAnswers(entity);
        ChecklistAnswersDocument document;
        try
        {
            document = ParseStoredDocument(plainAnswers, entity.SchemaVersion, entity.VersionType);
        }
        catch (ChecklistAnswersFormatException ex)
        {
            // Nunca derruba a leitura nem loga conteúdo: só a categoria do erro e o identificador do usuário.
            _logger.LogWarning(
                "Stored checklist answers could not be parsed for UserKinkId {UserKinkId} (Error {FormatError}); returning stored payload unchanged.",
                entity.UserKinkId,
                ex.Error);
            return plainAnswers;
        }

        LogDiscardedCounters(entity.UserKinkId, document, onRead: true);

        // v2 com descarte não é regravado pela leitura: o salvo só muda quando o dono salvar.
        var keyedWithDiscards = document.SourceFormat.IsKeyed()
            && (document.DiscardedUnknownKeys > 0 || document.DiscardedUnknownOptions > 0);
        if (_formatOptions.PersistOnRead
            && !keyedWithDiscards
            && document.SourceFormat != ChecklistAnswersFormatType.Numeric
            && !document.HasUnmappedValues)
        {
            await TryPersistConvertedAnswersAsync(entity, document, activeShare, cancellationToken);
        }

        return document.ToJson();
    }

    /// <summary>
    /// Regrava as respostas convertidas para v3 sem alterar <c>Version</c>. Em conflito ou falha de gravação reverte a entidade em memória e não interrompe a leitura.
    /// </summary>
    private async Task TryPersistConvertedAnswersAsync(
        UserKinkCheclist entity,
        ChecklistAnswersDocument document,
        UserKinkChecklistShare? activeShare,
        CancellationToken cancellationToken)
    {
        var previousProtected = entity.AnswersJsonProtected;
        var previousPayloadFormat = entity.PayloadFormat;
        var previousKekVersion = entity.KekVersion;
        try
        {
            // CAS pelo concurrency token Version, que não é incrementado: um upsert concorrente faz este save falhar.
            _payloadProtector.ProtectAnswers(entity, document.ToJson());
            await _checklistRepository.UpdateConvertedAnswersAsync(entity, cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            entity.AnswersJsonProtected = previousProtected;
            entity.PayloadFormat = previousPayloadFormat;
            entity.KekVersion = previousKekVersion;
            _logger.LogWarning(
                "Checklist format conversion on read skipped by a concurrent write for UserKinkId {UserKinkId}.",
                entity.UserKinkId);
            return;
        }
        catch (DbUpdateException ex)
        {
            // A leitura nunca falha por causa da conversão: reverte e loga só o tipo da exceção (sem conteúdo).
            entity.AnswersJsonProtected = previousProtected;
            entity.PayloadFormat = previousPayloadFormat;
            entity.KekVersion = previousKekVersion;
            _logger.LogWarning(
                "Checklist format conversion on read failed to persist for UserKinkId {UserKinkId} ({ExceptionType}).",
                entity.UserKinkId,
                ex.GetType().Name);
            return;
        }

        if (activeShare is not null)
        {
            await InvalidateShareTokensAsync([activeShare.ShareToken]);
        }
    }

    /// <summary>
    /// Gera a visão pública das respostas para o link compartilhado; devolve <c>null</c> quando o conteúdo armazenado é ilegível.
    /// </summary>
    private string? TryBuildPublicAnswers(UserKinkCheclist entity, Guid shareToken)
    {
        try
        {
            var document = ParseStoredDocument(_payloadProtector.ReadAnswers(entity), entity.SchemaVersion, entity.VersionType);
            LogDiscardedCounters(entity.UserKinkId, document, onRead: true);
            return document.ToPublicJson();
        }
        catch (ChecklistAnswersFormatException ex)
        {
            // Sem fallback para o texto bruto: ele poderia expor origin/reviewStatus no link público.
            _logger.LogWarning(
                "Shared checklist answers could not be parsed for TokenPrefix {TokenPrefix} (Error {FormatError}).",
                shareToken.ToString("N")[..8],
                ex.Error);
            return null;
        }
    }

    /// <summary>
    /// Respostas iniciais do checklist novo: pré-preenchimento do perfil (D-08/D-14), sempre tentado, ou vazio.
    /// O armazenamento e a resposta são sempre v3.
    /// </summary>
    private async Task<string> BuildInitialAnswersAsync(
        long userKinkId,
        string schemaVersion,
        ChecklistVersionType versionType,
        CancellationToken cancellationToken)
    {
        var schema = _schemaCatalog.GetSchema(versionType, schemaVersion);
        if (schema is null)
        {
            return EmptyAnswersJson;
        }

        var prefill = await _prefillService.BuildAsync(userKinkId, schema, cancellationToken);
        if (prefill.Entries.Count == 0)
        {
            return EmptyAnswersJson;
        }

        try
        {
            return ChecklistAnswersDocument.FromEntries(schemaVersion, _schemaCatalog, prefill.Entries, versionType).ToJson();
        }
        catch (ChecklistAnswersFormatException ex)
        {
            _logger.LogWarning(
                "Profile prefill dropped for UserKinkId {UserKinkId} (Error {FormatError}).",
                userKinkId,
                ex.Error);
            return EmptyAnswersJson;
        }
    }

    /// <summary>
    /// Registra, sem conteúdo, quantas chaves e opções desconhecidas foram descartadas na leitura.
    /// </summary>
    private void LogDiscardedCounters(long userKinkId, ChecklistAnswersDocument document, bool onRead = false)
    {
        if (document.DiscardedUnknownKeys == 0 && document.DiscardedUnknownOptions == 0)
        {
            return;
        }

        // Na leitura o aviso se repete a cada acesso, por isso fica em Debug.
        const string message =
            "Checklist answers discarded unknown entries for UserKinkId {UserKinkId} (Keys {DiscardedKeys}, Options {DiscardedOptions}).";
        object[] args = [userKinkId, document.DiscardedUnknownKeys, document.DiscardedUnknownOptions];
        if (onRead)
        {
            _logger.LogDebug(message, args);
            return;
        }

        _logger.LogInfo(message, args);
    }

    /// <summary>
    /// Interpreta o JSON armazenado (v1 ou v2) normalizando-o para o documento atual.
    /// </summary>
    private ChecklistAnswersDocument ParseStoredDocument(string answersJson, string schemaVersion, ChecklistVersionType versionType) =>
        ChecklistAnswersDocument.Parse(answersJson, schemaVersion, _schemaCatalog, _answerKeyResolver, versionType);

    /// <summary>
    /// Converte a entidade em DTO usando respostas em texto plano já disponíveis (sem nova leitura do banco).
    /// </summary>
    private async Task<UserKinkChecklistDto> MapWithPlainAnswersAsync(
        UserKinkCheclist entity,
        string plainAnswersJson,
        UserKinkChecklistShare? activeShare,
        CancellationToken cancellationToken)
    {
        var canEdit = await _sharePlanLimitService.CanEditShareMetadataAsync(
            entity.UserKinkId,
            cancellationToken);
        return MapToDto(entity, plainAnswersJson, activeShare, canEdit);
    }

    /// <summary>
    /// Monta o <see cref="UserKinkChecklistDto"/> com os dados do checklist e o estado do link ativo.
    /// </summary>
    private static UserKinkChecklistDto MapToDto(
        UserKinkCheclist entity,
        string answersJson,
        UserKinkChecklistShare? activeShare,
        bool canEditShareMetadata)
    {
        var utcNow = DateTime.UtcNow;
        var shareStatus = ResolveShareStatus(activeShare, utcNow);
        var expiredAt = shareStatus == "expired" ? activeShare?.ExpiresAtUtc : null;

        return new UserKinkChecklistDto(
            entity.Id,
            entity.SchemaVersion,
            entity.Language,
            answersJson,
            entity.ClientUpdatedAtUtc,
            entity.Version,
            entity.Status,
            entity.Status == ChecklistCompletionStatusType.Completed,
            entity.CompletedAtUtc,
            activeShare is not null,
            activeShare?.ShareToken,
            activeShare?.CreatedAt,
            entity.CreatedAt,
            entity.UpdatedAt,
            entity.IsCurrent,
            activeShare?.Label,
            activeShare?.ExpiresAtUtc,
            canEditShareMetadata,
            activeShare?.IncludeProfile ?? false,
            shareStatus,
            expiredAt,
            utcNow,
            entity.VersionType,
            activeShare?.AllowPartnerExport ?? true);
    }

    /// <summary>
    /// Classifica o link como <c>none</c>, <c>revoked</c>, <c>expired</c>, <c>expiring</c> (menos de 24 h) ou <c>active</c>.
    /// </summary>
    private static string ResolveShareStatus(UserKinkChecklistShare? share, DateTime utcNow)
    {
        if (share is null)
        {
            return "none";
        }

        if (share.RevokedAtUtc.HasValue || !share.IsActive)
        {
            return "revoked";
        }

        if (share.ExpiresAtUtc is { } expiresAt)
        {
            if (expiresAt <= utcNow)
            {
                return "expired";
            }

            if (expiresAt - utcNow < TimeSpan.FromHours(24))
            {
                return "expiring";
            }
        }

        return "active";
    }

    /// <summary>
    /// Protege e grava no link o snapshot do perfil; sem snapshot, não altera nada.
    /// </summary>
    private void ApplyProtectedProfileSnapshot(UserKinkChecklistShare share, SharedProfileSnapshot? snapshot)
    {
        if (snapshot is null)
        {
            return;
        }

        if (share.PayloadId == Guid.Empty)
        {
            share.PayloadId = Guid.NewGuid();
        }

        share.ProfileSnapshotProtected = _profileProtector.ProtectSnapshot(
            snapshot,
            share.PayloadId,
            share.UserKinkId,
            out var kekVersion);
        share.ProfileSnapshotFormat = 1;
        share.ProfileSnapshotKekVersion = kekVersion;
    }

    /// <summary>
    /// Remove do link o snapshot protegido do perfil e seus metadados de formato e chave.
    /// </summary>
    private static void ClearProtectedProfileSnapshot(UserKinkChecklistShare share)
    {
        share.ProfileSnapshotProtected = null;
        share.ProfileSnapshotFormat = 0;
        share.ProfileSnapshotKekVersion = null;
    }

    /// <summary>
    /// Decifra o snapshot do perfil gravado no link; <c>null</c> quando não há snapshot.
    /// </summary>
    private SharedProfileSnapshot? ReadProfileSnapshot(UserKinkChecklistShare share)
    {
        if (share.ProfileSnapshotFormat == 1 && !string.IsNullOrEmpty(share.ProfileSnapshotProtected))
        {
            return _profileProtector.UnprotectSnapshot(
                share.ProfileSnapshotProtected,
                share.PayloadId,
                share.UserKinkId);
        }

        return null;
    }

    /// <summary>
    /// Monta o <see cref="ChecklistShareDto"/> de um link ativo.
    /// </summary>
    private static ChecklistShareDto MapShareDto(
        UserKinkChecklistShare share,
        ChecklistCompletionStatusType status,
        bool canEditMetadata) =>
        new(
            share.ShareToken,
            true,
            share.CreatedAt,
            status,
            share.Label,
            share.ExpiresAtUtc,
            canEditMetadata,
            share.IncludeProfile,
            share.AllowPartnerExport);

    /// <summary>
    /// Converte o preset de expiração em data UTC; <c>null</c> para sem expiração ou preset personalizado sem data.
    /// </summary>
    private static DateTime? ResolveExpiresAtUtc(string preset, DateTime? customExpiresAtUtc)
    {
        var now = DateTime.UtcNow;
        if (preset.Equals(ChecklistShareExpiresPresets.None, StringComparison.OrdinalIgnoreCase))
        {
            return null;
        }

        if (preset.Equals(ChecklistShareExpiresPresets.Days1, StringComparison.OrdinalIgnoreCase))
        {
            return now.AddDays(1);
        }

        if (preset.Equals(ChecklistShareExpiresPresets.Days7, StringComparison.OrdinalIgnoreCase))
        {
            return now.AddDays(7);
        }

        if (preset.Equals(ChecklistShareExpiresPresets.Days30, StringComparison.OrdinalIgnoreCase))
        {
            return now.AddDays(30);
        }

        if (preset.Equals(ChecklistShareExpiresPresets.Days60, StringComparison.OrdinalIgnoreCase))
        {
            return now.AddDays(60);
        }

        if (preset.Equals(ChecklistShareExpiresPresets.Days90, StringComparison.OrdinalIgnoreCase))
        {
            return now.AddDays(90);
        }

        if (preset.Equals(ChecklistShareExpiresPresets.Custom, StringComparison.OrdinalIgnoreCase)
            && customExpiresAtUtc is not null)
        {
            return NormalizeUtc(customExpiresAtUtc.Value);
        }

        return null;
    }

    /// <summary>
    /// Invalida o link ativo (se houver) de um checklist após mudança de status.
    /// </summary>
    private async Task InvalidateActiveShareOfChecklistAsync(long checklistId)
    {
        var activeShare = await _shareRepository.GetActiveByChecklistIdAsync(checklistId, CancellationToken.None);
        if (activeShare is not null && activeShare.ShareToken != Guid.Empty)
        {
            await InvalidateShareTokensAsync([activeShare.ShareToken]);
        }
    }

    /// <summary>
    /// Invalida no cache público cada token informado depois do commit, com <see cref="CancellationToken.None"/>
    /// e falha isolada por token (RN-03, RN-04, RN-27).
    /// </summary>
    private async Task InvalidateShareTokensAsync(IEnumerable<Guid> shareTokens)
    {
        foreach (var token in shareTokens.Where(t => t != Guid.Empty).Distinct())
        {
            try
            {
                await _sharedChecklistCache.InvalidateAsync(token, CancellationToken.None);
            }
            catch (Exception ex)
            {
                _logger.LogError(
                    "Cache operation failed (Operation={Operation}, Level={Level}, ExceptionType={ExceptionType}).",
                    "Remove",
                    "L1+L2",
                    ex.GetType().Name);
            }
        }
    }

    /// <summary>
    /// Converte a data para UTC (data sem <c>Kind</c> é tratada como UTC).
    /// </summary>
    private static DateTime NormalizeUtc(DateTime value) =>
        value.Kind switch
        {
            DateTimeKind.Utc => value,
            DateTimeKind.Local => value.ToUniversalTime(),
            _ => DateTime.SpecifyKind(value, DateTimeKind.Utc)
        };

    /// <summary>
    /// Mapeia falhas do FluentValidation para uma resposta de erro localizada com o status informado (400 por padrão).
    /// </summary>
    /// <typeparam name="T">Tipo do payload da resposta.</typeparam>
    private async Task<ServiceResponse<T>> BuildValidationErrorResponseAsync<T>(
        IEnumerable<FluentValidation.Results.ValidationFailure> failures,
        string? messageKey = null,
        string? fallbackMessage = null,
        int statusCode = 400,
        CancellationToken cancellationToken = default)
    {
        var errors = await FluentValidationErrorMappingHelper.MapAsync(
            failures,
            _errorLocalizationService,
            "Validation",
            cancellationToken);

        var key = messageKey ?? ValidationMessageKeys.Failed;
        var message = _validationMessages.GetMessage(key, fallbackMessage ?? "Validation failed.");
        var response = ServiceResponse<T>.Error(errors, message, key);
        response.StatusCode = statusCode;
        return response;
    }

    /// <summary>
    /// Monta uma resposta de falha com a mensagem localizada pela chave informada.
    /// </summary>
    /// <typeparam name="T">Tipo do payload da resposta.</typeparam>
    private ServiceResponse<T> BuildLocalizedFailResponse<T>(
        string messageKey,
        string fallbackMessage,
        int statusCode)
    {
        var localized = _validationMessages.GetMessage(messageKey, fallbackMessage);
        var response = ServiceResponse<T>.Fail(messageKey, statusCode);
        response.Message = localized;

        if (response.Errors.Count > 0)
        {
            response.Errors[0].Description = localized;
            response.Errors[0].DefaultMessage = localized;
        }

        return response;
    }

    /// <summary>
    /// Monta a resposta 500 genérica para falhas inesperadas, sem expor detalhes internos.
    /// </summary>
    /// <typeparam name="T">Tipo do payload da resposta.</typeparam>
    private ServiceResponse<T> BuildUnexpectedErrorResponse<T>() =>
        BuildLocalizedFailResponse<T>(
            ValidationMessageKeys.Failed,
            "An unexpected error occurred while processing the request.",
            500);
}
