using System.Buffers;
using System.Text;
using System.Text.Json;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Services;

namespace KinkConsentManager.Core.Domain.Models.Checklists;

/// <summary>
/// Documento imutável de respostas do checklist, normalizado e chaveado por <c>questionUid</c>.
/// Lê v1 (mapa plano por ID legado, tolerante), v2 (<c>formatVersion = 2</c>, enumeradores em string, estrito) e v3
/// (<c>formatVersion = 3</c>, enumeradores numéricos, estrito) e emite JSON determinístico na ordem de
/// <see cref="ChecklistSchemaDefinition.Items"/>. Enumeradores fora do mapa são preservados como bruto e nunca logados.
/// Pergunta que não existe em nenhuma edição e opção que não existe mais na pergunta são descartadas e contadas em todos
/// os formatos; o catálogo pode ganhar e perder perguntas sem invalidar documentos gravados.
/// </summary>
public sealed class ChecklistAnswersDocument
{
    /// <summary>Sentinela canônico de "outro" (D-17); o legado <c>other</c> é normalizado para ele.</summary>
    public const string OtherOptionSentinel = "__other__";

    /// <summary>Versão numérica do formato v3 (enumeradores numéricos; é o formato persistido).</summary>
    public const int NumericFormatVersion = 3;

    /// <summary>Versão numérica do formato v2 (enumeradores em string).</summary>
    public const int StringsFormatVersion = 2;

    /// <summary>Valor legado de "outro" (v1), normalizado para <see cref="OtherOptionSentinel"/>.</summary>
    private const string LegacyOtherValue = "other";
    /// <summary>Nome da propriedade JSON da versão de formato.</summary>
    private const string FormatVersionProperty = "formatVersion";
    /// <summary>Nome da propriedade JSON do mapa de respostas (v2).</summary>
    private const string AnswersProperty = "answers";
    /// <summary>Nome da propriedade JSON do UID da pergunta.</summary>
    private const string QuestionUidProperty = "questionUid";
    /// <summary>Nome da propriedade JSON do ID legado da pergunta.</summary>
    private const string LegacyIdProperty = "legacyId";
    /// <summary>Nome da propriedade JSON da escala primária.</summary>
    private const string PrimaryScaleProperty = "primaryScale";
    /// <summary>Nome da propriedade JSON da escala secundária.</summary>
    private const string SecondaryScaleProperty = "secondaryScale";
    /// <summary>Nome da propriedade JSON do ID legado da opção escolhida.</summary>
    private const string SelectedOptionProperty = "selectedOption";
    /// <summary>Nome da propriedade JSON do UID da opção escolhida.</summary>
    private const string SelectedOptionUidProperty = "selectedOptionUid";
    /// <summary>Nome da propriedade JSON dos IDs legados das opções escolhidas.</summary>
    private const string SelectedOptionsProperty = "selectedOptions";
    /// <summary>Nome da propriedade JSON dos UIDs das opções escolhidas.</summary>
    private const string SelectedOptionUidsProperty = "selectedOptionUids";
    /// <summary>Nome da propriedade JSON do texto livre de "outro".</summary>
    private const string OtherTextProperty = "otherText";
    /// <summary>Nome da propriedade JSON do texto de perguntas <c>restricted_text</c>.</summary>
    private const string CustomTextProperty = "customText";
    /// <summary>Nome da propriedade JSON da recusa de resposta.</summary>
    private const string OptOutProperty = "optOut";
    /// <summary>Nome da propriedade JSON da origem da pergunta.</summary>
    private const string OriginProperty = "origin";
    /// <summary>Nome da propriedade JSON do status de revisão.</summary>
    private const string ReviewStatusProperty = "reviewStatus";
    /// <summary>Nome da propriedade JSON, na raiz, do modo de preenchimento.</summary>
    private const string ViewModeProperty = "viewMode";
    /// <summary>Nome da propriedade JSON, na raiz, do instante da escolha do modo.</summary>
    private const string ViewModeUpdatedAtProperty = "viewModeUpdatedAt";

    /// <summary>Indica se o valor é exatamente o sentinela canônico de "outro" (comparação ordinal).</summary>
    /// <param name="value">Valor da opção.</param>
    public static bool IsOtherSentinel(string? value)
        => string.Equals(value, OtherOptionSentinel, StringComparison.Ordinal);

    /// <summary>Indica se a coleção contém o sentinela canônico de "outro" (comparação ordinal).</summary>
    /// <param name="values">Valores das opções; <c>null</c> resulta em <c>false</c>.</param>
    public static bool ContainsOtherSentinel(IEnumerable<string>? values)
        => values?.Contains(OtherOptionSentinel, StringComparer.Ordinal) ?? false;

    private readonly ChecklistSchemaDefinition _schema;
    private readonly IReadOnlyDictionary<string, ChecklistAnswerEntry> _answers;

    /// <summary>Inicializa uma nova instância de <see cref="ChecklistAnswersDocument"/>; use as fábricas estáticas.</summary>
    /// <param name="sourceFormat">Formato do JSON de origem.</param>
    /// <param name="schema">Definição do schema usada para ordenar a saída.</param>
    /// <param name="answers">Respostas normalizadas, chaveadas por <c>questionUid</c>.</param>
    /// <param name="discardedUnknownKeys">Quantidade de perguntas descartadas.</param>
    /// <param name="discardedUnknownOptions">Quantidade de opções descartadas.</param>
    /// <param name="viewMode">Modo de preenchimento, quando informado.</param>
    private ChecklistAnswersDocument(
        ChecklistAnswersFormatType sourceFormat,
        ChecklistSchemaDefinition schema,
        IReadOnlyDictionary<string, ChecklistAnswerEntry> answers,
        int discardedUnknownKeys,
        int discardedUnknownOptions,
        ChecklistViewModePreference? viewMode = null)
    {
        ViewMode = viewMode;
        SourceFormat = sourceFormat;
        _schema = schema;
        _answers = answers;
        DiscardedUnknownKeys = discardedUnknownKeys;
        DiscardedUnknownOptions = discardedUnknownOptions;
    }

    /// <summary>Formato do JSON de origem (v1, v2 ou v3).</summary>
    public ChecklistAnswersFormatType SourceFormat { get; }

    /// <summary>Versão do schema do documento.</summary>
    public string SchemaVersion => _schema.SchemaVersion;

    /// <summary>Respostas normalizadas, chaveadas por <c>questionUid</c>.</summary>
    public IReadOnlyDictionary<string, ChecklistAnswerEntry> Answers => _answers;

    /// <summary>Perguntas descartadas por não existirem (todos os formatos) ou, só em v1, por estarem malformadas ou em outra edição. Só o número deve ser logado.</summary>
    public int DiscardedUnknownKeys { get; }

    /// <summary>Opções descartadas por não existirem na pergunta. Só o número deve ser logado.</summary>
    public int DiscardedUnknownOptions { get; }

    /// <summary>Modo de preenchimento salvo com as respostas; <c>null</c> quando ausente ou inválido.</summary>
    public ChecklistViewModePreference? ViewMode { get; }

    /// <summary>Indica se alguma resposta traz enumerador fora do mapa, preservado como bruto (o documento não deve ser regravado em outro formato).</summary>
    public bool HasUnmappedValues => _answers.Values.Any(a => a.HasUnmappedValues);

    /// <summary>
    /// Lê um <c>AnswersJson</c> v1, v2 ou v3. Pergunta ou opção inexistente é descartada e contada. Pergunta de outra edição,
    /// opção de outra pergunta, opção em pergunta sem opções e item sem identificador geram erro tipado em v2 e v3; em v1
    /// são descartados e contados.
    /// Em divergência de par UID/ID legado, o UID prevalece e o <c>legacyId</c> é corrigido pelo catálogo (R-08).
    /// </summary>
    /// <param name="json">JSON em texto plano.</param>
    /// <param name="schemaVersion">Versão do schema do checklist.</param>
    /// <param name="catalog">Catálogo estrutural.</param>
    /// <param name="resolver">Resolvedor de chaves por UID ou ID legado.</param>
    /// <param name="versionType">Versão do checklist inteiro: escolhe o catálogo que lê e valida as respostas (padrão Mínima).</param>
    /// <exception cref="ChecklistAnswersFormatException">JSON inválido, <c>formatVersion</c> desconhecido ou estrutura/conteúdo incompatível em v2 e v3.</exception>
    public static ChecklistAnswersDocument Parse(
        string? json,
        string schemaVersion,
        IChecklistSchemaCatalog catalog,
        IChecklistAnswerKeyResolver resolver,
        ChecklistVersionType versionType = ChecklistVersionType.Minimal)
    {
        ArgumentNullException.ThrowIfNull(catalog);
        ArgumentNullException.ThrowIfNull(resolver);

        var schema = catalog.GetSchema(versionType, schemaVersion)
            ?? throw new ChecklistAnswersFormatException(ChecklistAnswersFormatErrorType.UnsupportedSchemaVersion);

        JsonDocument parsed;
        try
        {
            parsed = JsonDocument.Parse(json ?? string.Empty);
        }
        catch (JsonException)
        {
            // Não propaga a exceção original: a mensagem poderia carregar trechos do conteúdo.
            throw new ChecklistAnswersFormatException(ChecklistAnswersFormatErrorType.InvalidJson);
        }

        using (parsed)
        {
            var root = parsed.RootElement;
            if (root.ValueKind != JsonValueKind.Object)
            {
                throw new ChecklistAnswersFormatException(ChecklistAnswersFormatErrorType.InvalidJson);
            }

            var format = DetectFormat(root);
            var answersElement = root;
            if (format.IsKeyed()
                && (!root.TryGetProperty(AnswersProperty, out answersElement)
                    || answersElement.ValueKind != JsonValueKind.Object))
            {
                throw new ChecklistAnswersFormatException(ChecklistAnswersFormatErrorType.InvalidStructure);
            }

            var reader = new EntryReader(schemaVersion, resolver.ForVersion(versionType), strict: format.IsKeyed());
            var answers = reader.ReadAll(answersElement);
            var viewMode = format.IsKeyed() ? ReadViewMode(root) : null;
            return new ChecklistAnswersDocument(format, schema, answers, reader.DiscardedKeys, reader.DiscardedOptions, viewMode);
        }
    }

    /// <summary>
    /// Monta um documento (serializado por padrão em v3) a partir de entradas já normalizadas (par UID/ID legado canônico). Entradas de perguntas
    /// fora do schema são ignoradas na serialização; em UID repetido vale a última.
    /// </summary>
    /// <param name="schemaVersion">Versão do schema do checklist.</param>
    /// <param name="catalog">Catálogo estrutural.</param>
    /// <param name="entries">Entradas normalizadas.</param>
    /// <param name="versionType">Versão do checklist inteiro: escolhe o catálogo que define as perguntas e a ordem (padrão Mínima).</param>
    /// <exception cref="ChecklistAnswersFormatException">Versão de schema não suportada.</exception>
    public static ChecklistAnswersDocument FromEntries(
        string schemaVersion,
        IChecklistSchemaCatalog catalog,
        IEnumerable<ChecklistAnswerEntry> entries,
        ChecklistVersionType versionType = ChecklistVersionType.Minimal)
    {
        ArgumentNullException.ThrowIfNull(catalog);
        ArgumentNullException.ThrowIfNull(entries);

        var schema = catalog.GetSchema(versionType, schemaVersion)
            ?? throw new ChecklistAnswersFormatException(ChecklistAnswersFormatErrorType.UnsupportedSchemaVersion);

        var answers = new Dictionary<string, ChecklistAnswerEntry>(StringComparer.Ordinal);
        foreach (var entry in entries)
        {
            answers[entry.QuestionUid] = entry;
        }

        return new ChecklistAnswersDocument(ChecklistAnswersFormatType.Numeric, schema, answers, 0, 0);
    }

    /// <summary>Devolve uma cópia do documento com o modo de preenchimento informado (ou sem modo).</summary>
    /// <param name="viewMode">Modo a gravar.</param>
    public ChecklistAnswersDocument WithViewMode(ChecklistViewModePreference? viewMode)
        => new(SourceFormat, _schema, _answers, DiscardedUnknownKeys, DiscardedUnknownOptions, viewMode);

    /// <summary>
    /// Lê só o modo de preenchimento de um <c>AnswersJson</c> v2 ou v3, sem validar as respostas. Nunca lança:
    /// JSON ilegível, v1 ou par inválido resultam em <c>null</c>.
    /// </summary>
    /// <param name="json">JSON em texto plano.</param>
    public static ChecklistViewModePreference? TryReadViewMode(string? json)
    {
        if (string.IsNullOrWhiteSpace(json))
        {
            return null;
        }

        try
        {
            using var parsed = JsonDocument.Parse(json);
            var root = parsed.RootElement;
            return root.ValueKind == JsonValueKind.Object && DetectFormat(root).IsKeyed()
                ? ReadViewMode(root)
                : null;
        }
        catch (Exception ex) when (ex is JsonException or ChecklistAnswersFormatException)
        {
            return null;
        }
    }

    /// <summary>Lê o par da raiz; modo desconhecido, tipo errado ou data ausente/ilegível descartam os dois.</summary>
    private static ChecklistViewModePreference? ReadViewMode(JsonElement root)
    {
        if (!root.TryGetProperty(ViewModeProperty, out var mode)
            || mode.ValueKind != JsonValueKind.Number
            || !mode.TryGetInt32(out var number)
            // Intervalo checado antes do cast para byte: 256 não pode virar 0.
            || number is < byte.MinValue or > byte.MaxValue
            || !Enum.IsDefined((ChecklistViewModeType)number)
            || !root.TryGetProperty(ViewModeUpdatedAtProperty, out var updatedAt)
            || updatedAt.ValueKind != JsonValueKind.String
            || !updatedAt.TryGetDateTime(out var date))
        {
            return null;
        }

        var utc = date.Kind == DateTimeKind.Unspecified
            ? DateTime.SpecifyKind(date, DateTimeKind.Utc)
            : date.ToUniversalTime();
        return new ChecklistViewModePreference((ChecklistViewModeType)number, utc);
    }

    /// <summary>Serializa em v3 (numérico) determinístico, na ordem dos itens do catálogo, com o par UID/ID legado normalizado. É o formato persistido.</summary>
    public string ToJson()
    {
        return Write(includeInternalFields: true);
    }

    /// <summary>
    /// Visão pública (D-21): v3 numérico determinístico, sem <c>origin</c>, <c>reviewStatus</c> e modo de preenchimento.
    /// Resposta pré-preenchida pelo perfil e ainda não confirmada fica de fora e aparece como não respondida.
    /// </summary>
    public string ToPublicJson()
    {
        return Write(includeInternalFields: false);
    }

    /// <summary>Detecta o formato pelo <c>formatVersion</c>: ausente é v1, <c>2</c> é v2, <c>3</c> é v3 e qualquer outro valor lança <see cref="ChecklistAnswersFormatException"/>.</summary>
    private static ChecklistAnswersFormatType DetectFormat(JsonElement root)
    {
        if (!root.TryGetProperty(FormatVersionProperty, out var version))
        {
            return ChecklistAnswersFormatType.Legacy;
        }

        if (version.ValueKind == JsonValueKind.Number && version.TryGetInt32(out var number))
        {
            if (number == StringsFormatVersion)
            {
                return ChecklistAnswersFormatType.Current;
            }

            if (number == NumericFormatVersion)
            {
                return ChecklistAnswersFormatType.Numeric;
            }
        }

        throw new ChecklistAnswersFormatException(ChecklistAnswersFormatErrorType.UnknownFormatVersion);
    }

    /// <summary>Serializa as respostas em v3 (numérico) determinístico, na ordem do schema; <c>origin</c>, <c>reviewStatus</c> e as pré-preenchidas não confirmadas só saem quando solicitados.</summary>
    private string Write(bool includeInternalFields)
    {
        var buffer = new ArrayBufferWriter<byte>();
        using (var writer = new Utf8JsonWriter(buffer))
        {
            writer.WriteStartObject();
            writer.WriteNumber(FormatVersionProperty, NumericFormatVersion);
            writer.WriteStartObject(AnswersProperty);

            foreach (var item in _schema.Items)
            {
                if (!_answers.TryGetValue(item.QuestionUid, out var entry)
                    || (!includeInternalFields && entry.ReviewStatus == ChecklistReviewStatusType.Prefilled))
                {
                    continue;
                }

                writer.WriteStartObject(entry.QuestionUid);
                WriteEntry(writer, entry, includeInternalFields);
                writer.WriteEndObject();
            }

            writer.WriteEndObject();
            if (includeInternalFields && ViewMode is not null)
            {
                writer.WriteNumber(ViewModeProperty, (byte)ViewMode.Mode);
                writer.WriteString(ViewModeUpdatedAtProperty, ViewMode.UpdatedAtUtc);
            }

            writer.WriteEndObject();
        }

        return Encoding.UTF8.GetString(buffer.WrittenSpan);
    }

    /// <summary>Escreve os campos de uma resposta, omitindo os opcionais ausentes; enumeradores saem como número (v3).</summary>
    private static void WriteEntry(Utf8JsonWriter writer, ChecklistAnswerEntry entry, bool includeInternalFields)
    {
        writer.WriteString(QuestionUidProperty, entry.QuestionUid);
        writer.WriteString(LegacyIdProperty, entry.LegacyId);

        WriteScale(writer, PrimaryScaleProperty, entry.PrimaryScale, entry.RawPrimaryScale);
        WriteScale(writer, SecondaryScaleProperty, entry.SecondaryScale, entry.RawSecondaryScale);
        WriteOptionalString(writer, SelectedOptionProperty, entry.SelectedOption);
        WriteOptionalString(writer, SelectedOptionUidProperty, entry.SelectedOptionUid);

        WriteOptionalList(writer, SelectedOptionsProperty, entry.SelectedOptions);
        WriteOptionalList(writer, SelectedOptionUidsProperty, entry.SelectedOptionUids);

        WriteOptionalString(writer, OtherTextProperty, entry.OtherText);
        WriteOptionalString(writer, CustomTextProperty, entry.CustomText);
        WriteOptOut(writer, entry);

        if (includeInternalFields)
        {
            if (entry.RawOrigin is not null)
            {
                writer.WritePropertyName(OriginProperty);
                writer.WriteRawValue(entry.RawOrigin);
            }
            else
            {
                ChecklistEnumWire.WriteOrigin(writer, OriginProperty, entry.Origin, numeric: true);
            }

            if (entry.RawReviewStatus is not null)
            {
                writer.WritePropertyName(ReviewStatusProperty);
                writer.WriteRawValue(entry.RawReviewStatus);
            }
            else if (entry.ReviewStatus.HasValue)
            {
                ChecklistEnumWire.WriteReviewStatus(writer, ReviewStatusProperty, entry.ReviewStatus.Value, numeric: true);
            }
        }
    }

    /// <summary>Escreve a escala mapeada (número, v3) ou, se não mapeada, o bruto preservado; ausente não é escrita (0 é valor válido).</summary>
    private static void WriteScale(Utf8JsonWriter writer, string name, ChecklistScaleLevelType? value, string? raw)
    {
        if (raw is not null)
        {
            writer.WritePropertyName(name);
            writer.WriteRawValue(raw);
        }
        else if (value.HasValue)
        {
            ChecklistEnumWire.WriteScale(writer, name, value.Value, numeric: true);
        }
    }

    /// <summary>Escreve a recusa mapeada (número, v3) ou o bruto preservado; ausente não é escrita (0 é valor válido).</summary>
    private static void WriteOptOut(Utf8JsonWriter writer, ChecklistAnswerEntry entry)
    {
        if (entry.RawOptOut is not null)
        {
            writer.WritePropertyName(OptOutProperty);
            writer.WriteRawValue(entry.RawOptOut);
        }
        else if (entry.OptOut.HasValue)
        {
            ChecklistEnumWire.WriteOptOut(writer, OptOutProperty, entry.OptOut.Value, numeric: true);
        }
    }

    /// <summary>Escreve a propriedade somente quando o valor não é <c>null</c>.</summary>
    private static void WriteOptionalString(Utf8JsonWriter writer, string name, string? value)
    {
        if (value is not null)
        {
            writer.WriteString(name, value);
        }
    }

    /// <summary>Escreve a lista como array JSON somente quando ela não é <c>null</c>.</summary>
    private static void WriteOptionalList(Utf8JsonWriter writer, string name, IReadOnlyList<string>? values)
    {
        if (values is null)
        {
            return;
        }

        writer.WriteStartArray(name);
        foreach (var value in values)
        {
            writer.WriteStringValue(value);
        }

        writer.WriteEndArray();
    }

    /// <summary>Leitor de entradas que aplica a política estrita (v2) ou tolerante (v1) e normaliza os pares.</summary>
    private sealed class EntryReader
    {
        private readonly string _schemaVersion;
        private readonly IChecklistAnswerKeyResolver _resolver;
        private readonly bool _strict;

        /// <summary>Inicializa uma nova instância de <see cref="EntryReader"/>.</summary>
        /// <param name="schemaVersion">Versão do schema usada na resolução do catálogo.</param>
        /// <param name="resolver">Resolvedor de perguntas e opções do catálogo.</param>
        /// <param name="strict"><c>true</c> para v2 (falha em desconhecidos); <c>false</c> para v1 (descarta e conta).</param>
        public EntryReader(string schemaVersion, IChecklistAnswerKeyResolver resolver, bool strict)
        {
            _schemaVersion = schemaVersion;
            _resolver = resolver;
            _strict = strict;
        }

        /// <summary>Quantidade de chaves ou entradas de pergunta descartadas na leitura tolerante.</summary>
        public int DiscardedKeys { get; private set; }

        /// <summary>Quantidade de opções descartadas na leitura tolerante.</summary>
        public int DiscardedOptions { get; private set; }

        /// <summary>Lê todas as entradas do mapa de respostas, resolvendo cada chave no catálogo.</summary>
        /// <param name="answersElement">Objeto JSON com as respostas.</param>
        /// <exception cref="ChecklistAnswersFormatException">Em modo estrito, quando a estrutura, a pergunta ou a opção são inválidas.</exception>
        public Dictionary<string, ChecklistAnswerEntry> ReadAll(JsonElement answersElement)
        {
            var result = new Dictionary<string, ChecklistAnswerEntry>(StringComparer.Ordinal);
            var retired = new List<(string TargetId, JsonElement Element)>();
            foreach (var property in answersElement.EnumerateObject())
            {
                if (property.Value.ValueKind != JsonValueKind.Object)
                {
                    Discard(ChecklistAnswersFormatErrorType.InvalidStructure, isOption: false);
                    continue;
                }

                var merged = FindMergedQuestion(property.Name, property.Value);
                if (merged is not null)
                {
                    retired.Add((merged.TargetId, property.Value));
                    continue;
                }

                var question = ResolveEntryQuestion(property.Name, GetString(property.Value, QuestionUidProperty));
                var entry = question is null ? null : ReadEntry(property.Value, question);
                if (entry is not null)
                {
                    result[entry.QuestionUid] = entry;
                }
            }

            ApplyRetiredEntries(result, retired);
            return result;
        }

        /// <summary>
        /// Lê as entradas de perguntas aposentadas como se fossem da que permanece, só quando esta não tem escala em
        /// nenhum papel. A entrada vale inteira (papéis das duas nunca são misturados) e a ignorada não conta como descarte.
        /// </summary>
        private void ApplyRetiredEntries(
            Dictionary<string, ChecklistAnswerEntry> result,
            List<(string TargetId, JsonElement Element)> retired)
        {
            foreach (var (targetId, element) in retired)
            {
                var question = ResolveEntryQuestion(targetId, innerUid: null);
                if (question is null
                    || (result.TryGetValue(question.QuestionUid, out var current) && HasScale(current)))
                {
                    continue;
                }

                var entry = ReadEntry(element, question);
                if (entry is not null)
                {
                    result[entry.QuestionUid] = entry;
                }
            }
        }

        /// <summary>
        /// Reconhece a entrada de uma pergunta aposentada pelo <c>questionUid</c> interno, pelo <c>legacyId</c> e pela
        /// chave, nesta ordem; o primeiro que ainda existe no catálogo encerra a busca.
        /// </summary>
        private ChecklistMergedQuestion? FindMergedQuestion(string key, JsonElement element)
        {
            string?[] candidates = [GetString(element, QuestionUidProperty), GetString(element, LegacyIdProperty), key];
            foreach (var candidate in candidates)
            {
                if (string.IsNullOrWhiteSpace(candidate))
                {
                    continue;
                }

                var merged = ChecklistMergedQuestions.FindByRetiredKey(candidate);
                if (merged is not null || _resolver.TryResolveQuestion(_schemaVersion, candidate, out _))
                {
                    return merged;
                }
            }

            return null;
        }

        /// <summary>Indica se há escala em algum papel, mapeada ou preservada como bruto (0 é valor válido).</summary>
        private static bool HasScale(ChecklistAnswerEntry entry) =>
            entry.PrimaryScale.HasValue
            || entry.SecondaryScale.HasValue
            || entry.RawPrimaryScale is not null
            || entry.RawSecondaryScale is not null;

        /// <summary>
        /// Escolhe a pergunta da resposta; o <c>questionUid</c> interno prevalece sobre a chave e sobre o legacyId (R-08).
        /// Retorna <c>null</c> quando a entrada é descartada.
        /// </summary>
        private ChecklistSchemaItemDefinition? ResolveEntryQuestion(string key, string? innerUid)
        {
            var keyResolved = _resolver.TryResolveQuestion(_schemaVersion, key, out var byKey);
            if (!keyResolved && _resolver.ExistsInAnyEdition(_schemaVersion, key))
            {
                Discard(ChecklistAnswersFormatErrorType.UnknownQuestionKey, isOption: false);
                return null;
            }

            if (string.IsNullOrWhiteSpace(innerUid))
            {
                if (!keyResolved)
                {
                    DiscardedKeys++;
                }

                return byKey;
            }

            if (_resolver.TryResolveQuestion(_schemaVersion, innerUid, out var byUid))
            {
                return byUid;
            }

            if (_resolver.ExistsInAnyEdition(_schemaVersion, innerUid))
            {
                Discard(ChecklistAnswersFormatErrorType.UnknownQuestionKey, isOption: false);
            }
            else
            {
                DiscardedKeys++;
            }

            return null;
        }

        /// <summary>Lê uma resposta. Retorna <c>null</c> quando só tinha opções que não existem mais.</summary>
        private ChecklistAnswerEntry? ReadEntry(JsonElement element, ChecklistSchemaItemDefinition question)
        {
            var discardedOptionsBefore = DiscardedOptions;

            // A recusa é lida primeiro: quando vale, as opções serão descartadas e não são resolvidas no catálogo.
            var (optOut, rawOptOut) = ReadOptOut(element);
            var skipOptions = optOut.HasValue && question.Type != ChecklistQuestionType.ScaleMatrix;
            var (selectedUid, selectedLegacy) = skipOptions ? default : ReadSingleOption(element, question);
            var (listUids, listLegacy) = skipOptions ? default : ReadOptionList(element, question);
            var (primary, rawPrimary) = ReadScale(element, PrimaryScaleProperty);
            var (secondary, rawSecondary) = ReadScale(element, SecondaryScaleProperty);
            var (origin, rawOrigin) = ReadOrigin(element);
            var (reviewStatus, rawReviewStatus) = ReadReviewStatus(element);

            var entry = new ChecklistAnswerEntry(
                question.QuestionUid,
                question.LegacyId,
                primary,
                secondary,
                selectedUid,
                selectedLegacy,
                listUids,
                listLegacy,
                GetString(element, OtherTextProperty),
                GetString(element, CustomTextProperty),
                origin,
                reviewStatus,
                rawPrimary,
                rawSecondary,
                rawOrigin,
                rawReviewStatus,
                optOut,
                rawOptOut);
            return DiscardedOptions > discardedOptionsBefore && !HasContent(entry)
                ? null
                : ApplyOptOutExclusivity(entry, question);
        }

        /// <summary>Indica se sobrou alguma resposta: escala, opção, texto próprio ou recusa (0 é valor válido).</summary>
        private static bool HasContent(ChecklistAnswerEntry entry) =>
            entry.PrimaryScale.HasValue
            || entry.SecondaryScale.HasValue
            || entry.RawPrimaryScale is not null
            || entry.RawSecondaryScale is not null
            || entry.SelectedOptionUid is not null
            || entry.SelectedOptionUids is { Count: > 0 }
            || entry.CustomText is not null
            || entry.OptOut.HasValue
            || entry.RawOptOut is not null;

        /// <summary>A recusa é exclusiva: em pergunta sem escala descarta opções e textos (minimização de dados), sem gerar erro.</summary>
        private static ChecklistAnswerEntry ApplyOptOutExclusivity(ChecklistAnswerEntry entry, ChecklistSchemaItemDefinition question)
            => !entry.OptOut.HasValue || question.Type == ChecklistQuestionType.ScaleMatrix
                ? entry
                : entry with
                {
                    SelectedOptionUid = null,
                    SelectedOption = null,
                    SelectedOptionUids = null,
                    SelectedOptions = null,
                    OtherText = null,
                    CustomText = null
                };

        /// <summary>Lê a recusa; ausente ou <c>null</c> JSON é <c>null</c> (0 é <see cref="ChecklistOptOutType.NotApplicable"/>) e o valor fora do mapa fica no bruto.</summary>
        private static (ChecklistOptOutType? Value, string? Raw) ReadOptOut(JsonElement element)
        {
            if (!TryGetPresent(element, OptOutProperty, out var property))
            {
                return (null, null);
            }

            ChecklistEnumWire.TryReadOptOut(property, out var value, out var raw);
            return (value, raw);
        }

        /// <summary>Lê uma escala; ausente ou <c>null</c> JSON é <c>null</c> (0 é válido) e o valor fora do mapa fica no bruto.</summary>
        private static (ChecklistScaleLevelType? Value, string? Raw) ReadScale(JsonElement element, string name)
        {
            if (!TryGetPresent(element, name, out var property))
            {
                return (null, null);
            }

            ChecklistEnumWire.TryReadScale(property, out var value, out var raw);
            return (value, raw);
        }

        /// <summary>Lê a origem; ausente, <c>null</c> ou texto vazio é <see cref="ChecklistItemOriginType.Base"/> e o valor fora do mapa fica no bruto.</summary>
        private static (ChecklistItemOriginType Value, string? Raw) ReadOrigin(JsonElement element)
        {
            if (!TryGetPresent(element, OriginProperty, out var property)
                || (property.ValueKind == JsonValueKind.String && string.IsNullOrWhiteSpace(property.GetString())))
            {
                return (ChecklistItemOriginType.Base, null);
            }

            ChecklistEnumWire.TryReadOrigin(property, out var value, out var raw);
            return (value ?? ChecklistItemOriginType.Base, raw);
        }

        /// <summary>Lê o status de revisão; ausente ou <c>null</c> JSON é <c>null</c> (0 é <see cref="ChecklistReviewStatusType.Prefilled"/>) e o valor fora do mapa fica no bruto.</summary>
        private static (ChecklistReviewStatusType? Value, string? Raw) ReadReviewStatus(JsonElement element)
        {
            if (!TryGetPresent(element, ReviewStatusProperty, out var property))
            {
                return (null, null);
            }

            ChecklistEnumWire.TryReadReviewStatus(property, out var value, out var raw);
            return (value, raw);
        }

        /// <summary>Obtém a propriedade quando presente e diferente de <c>null</c> JSON.</summary>
        private static bool TryGetPresent(JsonElement element, string name, out JsonElement property)
        {
            return element.TryGetProperty(name, out property) && property.ValueKind != JsonValueKind.Null;
        }

        /// <summary>Lê e normaliza a opção única escolhida; retorna par nulo quando ausente ou descartada.</summary>
        private (string? Uid, string? Legacy) ReadSingleOption(JsonElement element, ChecklistSchemaItemDefinition question)
        {
            var uid = GetString(element, SelectedOptionUidProperty);
            var legacy = GetString(element, SelectedOptionProperty);
            if (string.IsNullOrWhiteSpace(uid) && string.IsNullOrWhiteSpace(legacy))
            {
                return (null, null);
            }

            return TryResolveOption(question, uid, legacy, out var resolved) ? resolved : (null, null);
        }

        /// <summary>Lê e normaliza as listas paralelas de opções, descartando os itens desconhecidos.</summary>
        private (IReadOnlyList<string>? Uids, IReadOnlyList<string>? Legacy) ReadOptionList(
            JsonElement element,
            ChecklistSchemaItemDefinition question)
        {
            var uids = GetList(element, SelectedOptionUidsProperty);
            var legacies = GetList(element, SelectedOptionsProperty);
            if (uids is null && legacies is null)
            {
                return (null, null);
            }

            // Em listas paralelas o UID prevalece: o tamanho vem da lista de UIDs quando ela existe.
            var count = uids?.Count ?? legacies!.Count;
            var resolvedUids = new List<string>(count);
            var resolvedLegacies = new List<string>(count);
            for (var i = 0; i < count; i++)
            {
                var uid = uids is not null && i < uids.Count ? uids[i] : null;
                var legacy = legacies is not null && i < legacies.Count ? legacies[i] : null;
                if (TryResolveOption(question, uid, legacy, out var resolved))
                {
                    resolvedUids.Add(resolved.Uid);
                    resolvedLegacies.Add(resolved.Legacy);
                }
            }

            return (resolvedUids, resolvedLegacies);
        }

        /// <summary>Resolve o par UID/ID legado de uma opção, tratando "outro" como sentinela; registra descarte quando desconhecida.</summary>
        private bool TryResolveOption(
            ChecklistSchemaItemDefinition question,
            string? uid,
            string? legacy,
            out (string Uid, string Legacy) resolved)
        {
            var hasUid = !string.IsNullOrWhiteSpace(uid);

            // Item sem identificador (vazio ou não textual) é conteúdo inválido, não opção removida.
            if (!hasUid && string.IsNullOrWhiteSpace(legacy))
            {
                Discard(ChecklistAnswersFormatErrorType.UnknownOption, isOption: true);
                resolved = default;
                return false;
            }

            if (IsOther(hasUid ? uid : legacy))
            {
                resolved = (OtherOptionSentinel, OtherOptionSentinel);
                return true;
            }

            if (_resolver.TryNormalizeOptionPair(_schemaVersion, question.QuestionUid, hasUid ? uid : null, legacy, out var option))
            {
                resolved = (option.OptionUid, option.LegacyId);
                return true;
            }

            // Pergunta sem opções (tipo incompatível) e opção de outra pergunta são recusadas; só a opção que não existe
            // em nenhuma pergunta é descartada.
            if (question.Options.Count == 0 || _resolver.OptionExistsInAnyQuestion(_schemaVersion, hasUid ? uid : legacy))
            {
                Discard(ChecklistAnswersFormatErrorType.UnknownOption, isOption: true);
            }
            else
            {
                DiscardedOptions++;
            }

            resolved = default;
            return false;
        }

        /// <summary>Registra o descarte contando-o no modo tolerante ou lançando <see cref="ChecklistAnswersFormatException"/> no modo estrito.</summary>
        private void Discard(ChecklistAnswersFormatErrorType error, bool isOption)
        {
            if (_strict)
            {
                throw new ChecklistAnswersFormatException(error);
            }

            if (isOption)
            {
                DiscardedOptions++;
            }
            else
            {
                DiscardedKeys++;
            }
        }

        /// <summary>Indica se o valor é o sentinela canônico ou o valor legado de "outro".</summary>
        private static bool IsOther(string? value)
        {
            return string.Equals(value, OtherOptionSentinel, StringComparison.Ordinal)
                || string.Equals(value, LegacyOtherValue, StringComparison.Ordinal);
        }

        /// <summary>Obtém a propriedade como string; retorna <c>null</c> quando ausente ou de outro tipo.</summary>
        private static string? GetString(JsonElement element, string name)
        {
            return element.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String
                ? value.GetString()
                : null;
        }

        /// <summary>Lê uma lista de strings; <c>null</c> JSON vira o sentinela de "outro" (formato do rascunho do FE).</summary>
        private static List<string>? GetList(JsonElement element, string name)
        {
            if (!element.TryGetProperty(name, out var value) || value.ValueKind != JsonValueKind.Array)
            {
                return null;
            }

            var list = new List<string>(value.GetArrayLength());
            foreach (var item in value.EnumerateArray())
            {
                list.Add(item.ValueKind switch
                {
                    JsonValueKind.Null => OtherOptionSentinel,
                    JsonValueKind.String => item.GetString() ?? string.Empty,
                    _ => string.Empty
                });
            }

            return list;
        }
    }
}
