using System.Collections.Concurrent;
using System.Diagnostics.CodeAnalysis;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Infrastructure.Schemas.Providers;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Infrastructure.Schemas;

/// <summary>
/// Orquestrador singleton do catálogo do checklist: escolhe o provider por <c>Source</c>, valida, ordena,
/// mantém cache por versão, expõe a visão de compatibilidade das versões substituídas (mapeada por <c>id</c>)
/// e faz fallback ao catálogo embutido quando uma origem alternativa falha.
/// </summary>
public sealed class ChecklistSchemaCatalog : IChecklistSchemaCatalog
{
    /// <summary>Versão corrente do schema, usada nos pedidos de carga aos providers.</summary>
    private const string CurrentSchemaVersion = "3.1";

    private readonly IReadOnlyList<IChecklistCatalogProvider> _providers;
    private readonly IOptions<ChecklistCatalogOptions> _options;
    private readonly IAppLogger _logger;
    private readonly ConcurrentDictionary<(string Source, ChecklistVersionType VersionType), CatalogSet> _cache = new();
    private readonly Lock _loadGate = new();

    /// <summary>
    /// Inicializa uma nova instância de <see cref="ChecklistSchemaCatalog"/>.
    /// </summary>
    /// <param name="providers">Providers disponíveis; o embutido serve de fallback.</param>
    /// <param name="options">Opções que definem a origem padrão do catálogo.</param>
    /// <param name="logger">Logger de aplicação.</param>
    public ChecklistSchemaCatalog(
        IEnumerable<IChecklistCatalogProvider> providers,
        IOptions<ChecklistCatalogOptions> options,
        IAppLogger logger)
    {
        ArgumentNullException.ThrowIfNull(providers);
        _providers = providers.ToList().AsReadOnly();
        _options = options ?? throw new ArgumentNullException(nameof(options));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    public ChecklistSchemaDefinition? GetSchema(string schemaVersion)
    {
        return FindEntry(schemaVersion)?.Definition;
    }

    /// <summary>
    /// Obtém a definição de uma versão a partir de um pedido que pode escolher a origem.
    /// </summary>
    /// <param name="request">Versão e origem desejadas (origem nula usa a configuração).</param>
    /// <returns>Definição cacheada ou <c>null</c> quando a versão não for suportada.</returns>
    public ChecklistSchemaDefinition? GetSchema(ChecklistCatalogRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return HasCatalog(request.VersionType)
            ? FindEntry(request.SchemaVersion, request.Source, request.VersionType)?.Definition
            : null;
    }

    /// <inheritdoc />
    public ChecklistSchemaDefinition? GetSchema(ChecklistVersionType versionType, string schemaVersion)
    {
        return HasCatalog(versionType) ? FindEntry(schemaVersion, null, versionType)?.Definition : null;
    }

    /// <inheritdoc />
    public bool HasCatalog(ChecklistVersionType versionType)
    {
        return FindProvider(ResolveSource(null), versionType) is not null;
    }

    /// <inheritdoc />
    public bool IsSupportedVersion(string schemaVersion)
    {
        return FindEntry(schemaVersion) is not null;
    }

    /// <inheritdoc />
    public bool TryResolveItem(string schemaVersion, string uidOrLegacyId, [NotNullWhen(true)] out ChecklistSchemaItemDefinition? item)
    {
        return TryResolveItem(ChecklistVersionType.Minimal, schemaVersion, uidOrLegacyId, out item);
    }

    /// <inheritdoc />
    public bool TryResolveItem(
        ChecklistVersionType versionType,
        string schemaVersion,
        string uidOrLegacyId,
        [NotNullWhen(true)] out ChecklistSchemaItemDefinition? item)
    {
        item = null;
        var entry = HasCatalog(versionType) ? FindEntry(schemaVersion, null, versionType) : null;
        return entry is not null
            && !string.IsNullOrWhiteSpace(uidOrLegacyId)
            && entry.ItemsByKey.TryGetValue(uidOrLegacyId, out item);
    }

    /// <inheritdoc />
    public bool TryResolveOption(
        string schemaVersion,
        string questionUidOrLegacyId,
        string optionUidOrLegacyId,
        [NotNullWhen(true)] out ChecklistSchemaOptionDefinition? option)
    {
        return TryResolveOption(ChecklistVersionType.Minimal, schemaVersion, questionUidOrLegacyId, optionUidOrLegacyId, out option);
    }

    /// <inheritdoc />
    public bool TryResolveOption(
        ChecklistVersionType versionType,
        string schemaVersion,
        string questionUidOrLegacyId,
        string optionUidOrLegacyId,
        [NotNullWhen(true)] out ChecklistSchemaOptionDefinition? option)
    {
        option = null;
        var entry = HasCatalog(versionType) ? FindEntry(schemaVersion, null, versionType) : null;
        return entry is not null
            && !string.IsNullOrWhiteSpace(questionUidOrLegacyId)
            && !string.IsNullOrWhiteSpace(optionUidOrLegacyId)
            && entry.ItemsByKey.TryGetValue(questionUidOrLegacyId, out var item)
            && entry.OptionsByQuestion.TryGetValue(item.QuestionUid, out var options)
            && options.TryGetValue(optionUidOrLegacyId, out option);
    }

    /// <inheritdoc />
    public string? ToUid(string schemaVersion, string legacyId)
    {
        var entry = FindEntry(schemaVersion);
        return entry is not null && !string.IsNullOrWhiteSpace(legacyId) && entry.UidByLegacyId.TryGetValue(legacyId, out var uid)
            ? uid
            : null;
    }

    /// <inheritdoc />
    public string? ToLegacyId(string schemaVersion, string uid)
    {
        var entry = FindEntry(schemaVersion);
        return entry is not null && !string.IsNullOrWhiteSpace(uid) && entry.LegacyIdByUid.TryGetValue(uid, out var legacyId)
            ? legacyId
            : null;
    }

    /// <summary>Localiza a entrada da versão na origem resolvida, carregando-a se preciso; versão de duas partes equivale a patch zero.</summary>
    private CatalogEntry? FindEntry(
        string schemaVersion,
        string? requestedSource = null,
        ChecklistVersionType versionType = ChecklistVersionType.Minimal)
    {
        if (string.IsNullOrWhiteSpace(schemaVersion))
        {
            return null;
        }

        var source = ResolveSource(requestedSource);
        var set = _cache.TryGetValue((source, versionType), out var cached) ? cached : LoadSet(source, versionType);
        var version = schemaVersion.Trim();
        if (set.Entries.TryGetValue(version, out var entry))
        {
            return entry;
        }

        // "1.0" equivale a "1.0.0": versões de duas partes caem na forma com patch zero.
        return version.Count(c => c == '.') == 1
            ? set.Entries.GetValueOrDefault($"{version}.0")
            : null;
    }

    /// <summary>Resolve a origem do pedido, da configuração ou do padrão, normalizada em minúsculas.</summary>
    private string ResolveSource(string? requestedSource)
    {
        var source = string.IsNullOrWhiteSpace(requestedSource) ? _options.Value.Source : requestedSource;
        return string.IsNullOrWhiteSpace(source)
            ? ChecklistCatalogOptions.DefaultSource
            : source.Trim().ToLowerInvariant();
    }

    /// <summary>Carrega e coloca em cache o conjunto da origem, uma única vez e de forma thread-safe.</summary>
    private CatalogSet LoadSet(string source, ChecklistVersionType versionType)
    {
        lock (_loadGate)
        {
            if (_cache.TryGetValue((source, versionType), out var cached))
            {
                return cached;
            }

            var provider = FindProvider(source, versionType)
                ?? throw new InvalidOperationException($"No checklist catalog provider supports the source '{source}' and version type '{versionType}'.");

            var set = LoadWithFallback(provider, source, versionType);
            _cache[(source, versionType)] = set;
            return set;
        }
    }

    /// <summary>Localiza o primeiro provider que atende à origem.</summary>
    private IChecklistCatalogProvider? FindProvider(string source, ChecklistVersionType versionType = ChecklistVersionType.Minimal)
    {
        var request = new ChecklistCatalogRequest(CurrentSchemaVersion, source, versionType);
        return _providers.FirstOrDefault(p => p.Supports(request));
    }

    /// <summary>Carrega a origem e, se uma origem não embutida falhar, registra o aviso e usa o catálogo embutido.</summary>
    private CatalogSet LoadWithFallback(IChecklistCatalogProvider provider, string source, ChecklistVersionType versionType)
    {
        try
        {
            return BuildSet(provider, source, versionType, _logger);
        }
        catch (Exception ex) when (!IsEmbedded(provider) && ex is not OperationCanceledException)
        {
            // Não loga o conteúdo do catálogo nem a mensagem de validação; só a origem e o tipo da falha.
            _logger.LogWarning(
                "Checklist catalog source '{Source}' failed ({ExceptionType}); falling back to the embedded catalog.",
                source,
                ex.GetType().Name);

            var embedded = FindProvider(EmbeddedChecklistCatalogProvider.ProviderKind, versionType)
                ?? throw new InvalidOperationException("The embedded checklist catalog provider is not registered.", ex);
            return BuildSet(embedded, EmbeddedChecklistCatalogProvider.ProviderKind, versionType, _logger);
        }
    }

    /// <summary>Indica se o provider é o do catálogo embutido.</summary>
    private static bool IsEmbedded(IChecklistCatalogProvider provider)
    {
        return string.Equals(provider.Kind, EmbeddedChecklistCatalogProvider.ProviderKind, StringComparison.OrdinalIgnoreCase);
    }

    /// <summary>Carrega, valida e indexa o catálogo (registrando só a contagem de valores não mapeados), incluindo a visão de compatibilidade das versões substituídas.</summary>
    private static CatalogSet BuildSet(IChecklistCatalogProvider provider, string source, ChecklistVersionType versionType, IAppLogger logger)
    {
        var request = new ChecklistCatalogRequest(CurrentSchemaVersion, source, versionType);

        // O catálogo é carregado uma única vez por origem e fica em cache; a espera síncrona não se repete.
        var raw = provider.LoadAsync(request, CancellationToken.None).GetAwaiter().GetResult();
        var parsed = ChecklistCatalogParser.Parse(raw.Content);
        var definition = versionType == ChecklistVersionType.Simplified
            ? SimplifiedCatalogProjection.Apply(parsed.Definition)
            : parsed.Definition;

        if (definition.VersionType != versionType)
        {
            throw new InvalidOperationException(
                "Checklist catalog validation failed: the declared versionType does not match the requested checklist version.");
        }

        if (parsed.UnmappedValueCount > 0)
        {
            // Só a contagem: o conteúdo ignorado nunca é registrado.
            logger.LogWarning(
                "Checklist catalog source '{Source}' has {UnmappedCount} unmapped enum value(s) that were ignored.",
                source,
                parsed.UnmappedValueCount);
        }

        var index = CatalogIndex.Build(definition);
        var entries = new Dictionary<string, CatalogEntry>(StringComparer.Ordinal)
        {
            [parsed.DeclaredVersion] = new CatalogEntry(definition, index),
        };

        // Visão de compatibilidade: mesmas perguntas, mapeadas por id, sob a versão antiga.
        foreach (var superseded in parsed.Supersedes)
        {
            entries[superseded] = new CatalogEntry(definition with { SchemaVersion = superseded }, index);
        }

        return new CatalogSet(entries);
    }

    /// <summary>Entradas do catálogo de uma origem, por versão de schema.</summary>
    private sealed record CatalogSet(IReadOnlyDictionary<string, CatalogEntry> Entries);

    /// <summary>Definição de uma versão com seus índices de consulta.</summary>
    private sealed class CatalogEntry
    {
        private readonly CatalogIndex _index;

        /// <summary>Inicializa uma nova instância de <see cref="CatalogEntry"/>.</summary>
        public CatalogEntry(ChecklistSchemaDefinition definition, CatalogIndex index)
        {
            Definition = definition;
            _index = index;
        }

        /// <summary>Definição estrutural da versão.</summary>
        public ChecklistSchemaDefinition Definition { get; }

        /// <summary>Perguntas indexadas por UID e por ID legado.</summary>
        public Dictionary<string, ChecklistSchemaItemDefinition> ItemsByKey => _index.ItemsByKey;

        /// <summary>Opções de cada pergunta (por UID), indexadas por UID e por ID legado.</summary>
        public Dictionary<string, Dictionary<string, ChecklistSchemaOptionDefinition>> OptionsByQuestion => _index.OptionsByQuestion;

        /// <summary>UID correspondente a cada ID legado.</summary>
        public Dictionary<string, string> UidByLegacyId => _index.UidByLegacyId;

        /// <summary>ID legado correspondente a cada UID.</summary>
        public Dictionary<string, string> LegacyIdByUid => _index.LegacyIdByUid;
    }

    /// <summary>Índices de consulta construídos uma vez a partir da definição.</summary>
    private sealed class CatalogIndex
    {
        /// <summary>Perguntas indexadas por UID e por ID legado.</summary>
        public Dictionary<string, ChecklistSchemaItemDefinition> ItemsByKey { get; } = new(StringComparer.Ordinal);

        /// <summary>Opções de cada pergunta (por UID), indexadas por UID e por ID legado.</summary>
        public Dictionary<string, Dictionary<string, ChecklistSchemaOptionDefinition>> OptionsByQuestion { get; } = new(StringComparer.Ordinal);

        /// <summary>UID correspondente a cada ID legado.</summary>
        public Dictionary<string, string> UidByLegacyId { get; } = new(StringComparer.Ordinal);

        /// <summary>ID legado correspondente a cada UID.</summary>
        public Dictionary<string, string> LegacyIdByUid { get; } = new(StringComparer.Ordinal);

        /// <summary>Constrói os índices de grupos, perguntas e opções da definição.</summary>
        public static CatalogIndex Build(ChecklistSchemaDefinition definition)
        {
            var index = new CatalogIndex();
            foreach (var group in definition.Groups)
            {
                index.Pair(group.GroupUid, group.LegacyId);
            }

            foreach (var item in definition.Items)
            {
                index.Pair(item.QuestionUid, item.LegacyId);
                index.ItemsByKey[item.QuestionUid] = item;
                index.ItemsByKey[item.LegacyId] = item;

                var options = new Dictionary<string, ChecklistSchemaOptionDefinition>(StringComparer.Ordinal);
                foreach (var option in item.Options)
                {
                    index.Pair(option.OptionUid, option.LegacyId);
                    options[option.OptionUid] = option;
                    options[option.LegacyId] = option;
                }

                index.OptionsByQuestion[item.QuestionUid] = options;
            }

            return index;
        }

        /// <summary>Registra o par UID e ID legado nos dois sentidos.</summary>
        private void Pair(string uid, string legacyId)
        {
            UidByLegacyId[legacyId] = uid;
            LegacyIdByUid[uid] = legacyId;
        }
    }
}
