using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Models.Checklists;
using KinkConsentManager.Core.Domain.Security;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Infrastructure.Jobs;

/// <summary>Resultado agregado (apenas contagens e IDs técnicos) de uma execução do backfill.</summary>
/// <param name="Scanned">Checklists lidos.</param>
/// <param name="Converted">Checklists regravados em v3.</param>
/// <param name="WouldConvert">Checklists v1 ou v2 que seriam convertidos para v3 (somente <c>DryRun</c>).</param>
/// <param name="AlreadyCurrent">Checklists já em v3 ou com valor não mapeado (nunca regravados).</param>
/// <param name="Conflicts">Gravações ignoradas por conflito de concorrência (CAS).</param>
/// <param name="Unreadable">Checklists ilegíveis (JSON corrompido ou falha de leitura), apenas contados.</param>
/// <param name="LastId">Último <c>Id</c> processado (cursor para retomada).</param>
/// <param name="RemainingLegacy">Contagem de v1 e v2 restante (pendentes de v3) após a execução (verificação).</param>
public sealed record ChecklistAnswersBackfillResult(
    int Scanned,
    int Converted,
    int WouldConvert,
    int AlreadyCurrent,
    int Conflicts,
    int Unreadable,
    long LastId,
    int RemainingLegacy);

/// <summary>
/// Job em lote (CD-61) que converte checklists v1 e v2 em v3 numérico: idempotente, retomável por cursor e com <c>DryRun</c>.
/// Grava como a conversão ao abrir: CAS em <c>Version</c>, sem alterar <c>Version</c>/<c>UpdatedAt</c>.
/// Cada checklist roda em um escopo próprio, de modo que um conflito não contamina os demais.
/// Logs trazem somente contagens e IDs técnicos, nunca respostas.
/// </summary>
public sealed class ChecklistAnswersFormatBackfillJob
{
    /// <summary>
    /// Resultado do processamento de um checklist no backfill.
    /// </summary>
    private enum RowOutcomeType
    {
        /// <summary>Checklist não encontrado (removido durante a execução).</summary>
        Missing,
        /// <summary>Já está em v3 ou tem valor não mapeado: não é regravado.</summary>
        AlreadyCurrent,
        /// <summary>Está em v1 ou v2 e não foi convertido (<c>DryRun</c> ou verificação).</summary>
        Legacy,
        /// <summary>Convertido e regravado em v3.</summary>
        Converted,
        /// <summary>Gravação ignorada por concorrência ou falha de persistência.</summary>
        Conflict,
        /// <summary>Conteúdo ilegível, apenas contado.</summary>
        Unreadable,
    }

    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IOptionsMonitor<ChecklistAnswersBackfillOptions> _options;
    private readonly IChecklistSchemaCatalog _schemaCatalog;
    private readonly IChecklistAnswerKeyResolver _answerKeyResolver;
    private readonly IChecklistPayloadProtector _payloadProtector;
    private readonly IAppLogger _logger;

    /// <summary>Inicializa uma nova instância de <see cref="ChecklistAnswersFormatBackfillJob"/>.</summary>
    public ChecklistAnswersFormatBackfillJob(
        IServiceScopeFactory scopeFactory,
        IOptionsMonitor<ChecklistAnswersBackfillOptions> options,
        IChecklistSchemaCatalog schemaCatalog,
        IChecklistAnswerKeyResolver answerKeyResolver,
        IChecklistPayloadProtector payloadProtector,
        IAppLogger logger)
    {
        _scopeFactory = scopeFactory ?? throw new ArgumentNullException(nameof(scopeFactory));
        _options = options ?? throw new ArgumentNullException(nameof(options));
        _schemaCatalog = schemaCatalog ?? throw new ArgumentNullException(nameof(schemaCatalog));
        _answerKeyResolver = answerKeyResolver ?? throw new ArgumentNullException(nameof(answerKeyResolver));
        _payloadProtector = payloadProtector ?? throw new ArgumentNullException(nameof(payloadProtector));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <summary>Executa o backfill completo a partir do cursor configurado e verifica o v1 restante.</summary>
    public async Task<ChecklistAnswersBackfillResult> RunAsync(CancellationToken cancellationToken = default)
    {
        var options = _options.CurrentValue ?? new ChecklistAnswersBackfillOptions();
        var batchSize = options.EffectiveBatchSize;
        var cursor = options.EffectiveStartAfterId;
        var dryRun = options.DryRun;

        var counters = new Counters();

        _logger.LogInfo(
            "Checklist answers backfill started (DryRun {DryRun}, BatchSize {BatchSize}, StartAfterId {StartAfterId}).",
            dryRun,
            batchSize,
            cursor);

        while (!cancellationToken.IsCancellationRequested)
        {
            var ids = await ListIdsAsync(cursor, batchSize, cancellationToken);
            if (ids.Count == 0)
            {
                break;
            }

            foreach (var id in ids)
            {
                cancellationToken.ThrowIfCancellationRequested();
                var outcome = await ProcessRowAsync(id, convert: !dryRun, cancellationToken);
                cursor = id;
                if (outcome == RowOutcomeType.Missing)
                {
                    continue;
                }

                counters.Record(outcome);
            }

            _logger.LogInfo(
                "Checklist answers backfill batch done (LastId {LastId}, Scanned {Scanned}, Converted {Converted}, Conflicts {Conflicts}, Unreadable {Unreadable}).",
                cursor,
                counters.Scanned,
                counters.Converted,
                counters.Conflicts,
                counters.Unreadable);
        }

        var remaining = await CountRemainingLegacyAsync(options.EffectiveStartAfterId, batchSize, cancellationToken);
        _logger.LogInfo(
            "Checklist answers backfill finished (DryRun {DryRun}, Scanned {Scanned}, Converted {Converted}, WouldConvert {WouldConvert}, AlreadyCurrent {AlreadyCurrent}, Conflicts {Conflicts}, Unreadable {Unreadable}, LastId {LastId}, RemainingLegacy {RemainingLegacy}).",
            dryRun,
            counters.Scanned,
            counters.Converted,
            counters.WouldConvert,
            counters.AlreadyCurrent,
            counters.Conflicts,
            counters.Unreadable,
            cursor,
            remaining);

        return counters.ToResult(cursor, remaining);
    }

    /// <summary>
    /// Acumula as contagens por resultado durante a execução.
    /// </summary>
    private sealed class Counters
    {
        /// <summary>Checklists lidos.</summary>
        public int Scanned { get; private set; }

        /// <summary>Checklists regravados em v3.</summary>
        public int Converted { get; private set; }

        /// <summary>Checklists v1 ou v2 que seriam convertidos.</summary>
        public int WouldConvert { get; private set; }

        /// <summary>Checklists já em v3 ou com valor não mapeado (nunca regravados).</summary>
        public int AlreadyCurrent { get; private set; }

        /// <summary>Gravações ignoradas por conflito.</summary>
        public int Conflicts { get; private set; }

        /// <summary>Checklists ilegíveis.</summary>
        public int Unreadable { get; private set; }

        /// <summary>
        /// Contabiliza o resultado de um checklist lido.
        /// </summary>
        public void Record(RowOutcomeType outcome)
        {
            Scanned++;
            switch (outcome)
            {
                case RowOutcomeType.Converted:
                    Converted++;
                    break;
                case RowOutcomeType.Legacy:
                    WouldConvert++;
                    break;
                case RowOutcomeType.AlreadyCurrent:
                    AlreadyCurrent++;
                    break;
                case RowOutcomeType.Conflict:
                    Conflicts++;
                    break;
                case RowOutcomeType.Unreadable:
                    Unreadable++;
                    break;
            }
        }

        /// <summary>
        /// Converte as contagens no resultado final do job.
        /// </summary>
        public ChecklistAnswersBackfillResult ToResult(long lastId, int remainingLegacy) =>
            new(Scanned, Converted, WouldConvert, AlreadyCurrent, Conflicts, Unreadable, lastId, remainingLegacy);
    }

    /// <summary>
    /// Lista, em um escopo próprio, os próximos IDs de checklist após o cursor.
    /// </summary>
    private async Task<IReadOnlyList<long>> ListIdsAsync(long cursor, int batchSize, CancellationToken cancellationToken)
    {
        using var scope = _scopeFactory.CreateScope();
        var repository = scope.ServiceProvider.GetRequiredService<IUserKinkChecklistRepository>();
        return await repository.ListIdsAfterAsync(cursor, batchSize, cancellationToken);
    }

    /// <summary>Verificação final somente leitura: conta quantos checklists ainda estão em v1 ou v2.</summary>
    private async Task<int> CountRemainingLegacyAsync(long startAfterId, int batchSize, CancellationToken cancellationToken)
    {
        var remaining = 0;
        var cursor = startAfterId;
        while (!cancellationToken.IsCancellationRequested)
        {
            var ids = await ListIdsAsync(cursor, batchSize, cancellationToken);
            if (ids.Count == 0)
            {
                break;
            }

            foreach (var id in ids)
            {
                cursor = id;
                if (await ProcessRowAsync(id, convert: false, cancellationToken) == RowOutcomeType.Legacy)
                {
                    remaining++;
                }
            }
        }

        return remaining;
    }

    /// <summary>
    /// Processa um checklist em escopo próprio: lê, classifica o formato e, quando <paramref name="convert"/> é verdadeiro, converte para v3.
    /// </summary>
    private async Task<RowOutcomeType> ProcessRowAsync(long id, bool convert, CancellationToken cancellationToken)
    {
        using var scope = _scopeFactory.CreateScope();
        var repository = scope.ServiceProvider.GetRequiredService<IUserKinkChecklistRepository>();
        var entity = await repository.GetByIdAsync(id, cancellationToken);
        if (entity is null)
        {
            return RowOutcomeType.Missing;
        }

        ChecklistAnswersDocument document;
        try
        {
            var plain = _payloadProtector.ReadAnswers(entity);
            document = ChecklistAnswersDocument.Parse(plain, entity.SchemaVersion, _schemaCatalog, _answerKeyResolver, entity.VersionType);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            // Só tipo da falha e ID técnico: nenhuma resposta nem mensagem de exceção entra no log.
            _logger.LogWarning(
                "Checklist answers backfill skipped unreadable payload for ChecklistId {ChecklistId} (Error {ErrorType}).",
                id,
                ex is ChecklistAnswersFormatException formatEx ? formatEx.Error.ToString() : ex.GetType().Name);
            return RowOutcomeType.Unreadable;
        }

        if (document.SourceFormat == ChecklistAnswersFormatType.Numeric || document.HasUnmappedValues)
        {
            return RowOutcomeType.AlreadyCurrent;
        }

        // v2 com descarte não é regravado: só o salvamento do dono apaga a resposta. Conta como linha pulada.
        var hasDiscards = document.DiscardedUnknownKeys > 0 || document.DiscardedUnknownOptions > 0;
        if (hasDiscards && document.SourceFormat.IsKeyed())
        {
            _logger.LogWarning(
                "Checklist answers backfill skipped entries unknown to the catalog for ChecklistId {ChecklistId} (Keys {DiscardedKeys}, Options {DiscardedOptions}).",
                id,
                document.DiscardedUnknownKeys,
                document.DiscardedUnknownOptions);
            return RowOutcomeType.Unreadable;
        }

        if (!convert)
        {
            return RowOutcomeType.Legacy;
        }

        if (hasDiscards)
        {
            _logger.LogInfo(
                "Checklist answers backfill discarded unknown entries for UserKinkId {UserKinkId} (Keys {DiscardedKeys}, Options {DiscardedOptions}).",
                entity.UserKinkId,
                document.DiscardedUnknownKeys,
                document.DiscardedUnknownOptions);
        }

        return await TryPersistAsync(scope.ServiceProvider, repository, entity, document, cancellationToken);
    }

    /// <summary>
    /// Regrava o checklist em v3 com controle de concorrência e invalida o cache do link ativo. Falhas de gravação viram <see cref="RowOutcomeType.Conflict"/> sem derrubar o job.
    /// </summary>
    private async Task<RowOutcomeType> TryPersistAsync(
        IServiceProvider services,
        IUserKinkChecklistRepository repository,
        UserKinkCheclist entity,
        ChecklistAnswersDocument document,
        CancellationToken cancellationToken)
    {
        try
        {
            _payloadProtector.ProtectAnswers(entity, document.ToJson());

            // CAS pelo concurrency token Version, que não é incrementado (igual à conversão ao abrir).
            await repository.UpdateConvertedAnswersAsync(entity, cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            _logger.LogWarning(
                "Checklist answers backfill skipped by a concurrent write for ChecklistId {ChecklistId}.",
                entity.Id);
            return RowOutcomeType.Conflict;
        }
        catch (DbUpdateException ex)
        {
            // Falha de gravação não derruba o job: a linha fica pendente para a próxima rodada; loga só o tipo.
            _logger.LogWarning(
                "Checklist answers backfill failed to persist ChecklistId {ChecklistId} ({ExceptionType}).",
                entity.Id,
                ex.GetType().Name);
            return RowOutcomeType.Conflict;
        }

        var shareRepository = services.GetRequiredService<IUserKinkChecklistShareRepository>();
        var activeShare = await shareRepository.GetActiveByChecklistIdAsync(entity.Id, cancellationToken);
        if (activeShare is not null && activeShare.ShareToken != Guid.Empty)
        {
            try
            {
                var cache = services.GetRequiredService<ISharedChecklistCacheService>();
                await cache.InvalidateAsync(activeShare.ShareToken, CancellationToken.None);
            }
            catch (Exception ex)
            {
                _logger.LogError(
                    "Checklist answers backfill failed to invalidate share cache for ChecklistId {ChecklistId} ({ExceptionType}).",
                    entity.Id,
                    ex.GetType().Name);
            }
        }

        return RowOutcomeType.Converted;
    }
}
