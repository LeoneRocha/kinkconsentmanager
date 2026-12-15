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
    /// <summary>Nome da propriedade JSON da origem da pergunta.</summary>
    private const string OriginProperty = "origin";
    /// <summary>Nome da propriedade JSON do status de revisão.</summary>
    private const string ReviewStatusProperty = "reviewStatus";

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
    /// <param name="discardedUnknownKeys">Quantidade de chaves v1 descartadas.</param>
    /// <param name="discardedUnknownOptions">Quantidade de opções v1 descartadas.</param>
    private ChecklistAnswersDocument(
        ChecklistAnswersFormat sourceFormat,
        ChecklistSchemaDefinition schema,
        IReadOnlyDictionary<string, ChecklistAnswerEntry> answers,
        int discardedUnknownKeys,
        int discardedUnknownOptions)
    {
        SourceFormat = sourceFormat;
        _schema = schema;
        _answers = answers;
        DiscardedUnknownKeys = discardedUnknownKeys;
        DiscardedUnknownOptions = discardedUnknownOptions;
    }

    /// <summary>Formato do JSON de origem (v1, v2 ou v3).</summary>
    public ChecklistAnswersFormat SourceFormat { get; }

    /// <summary>Versão do schema do documento.</summary>
    public string SchemaVersion => _schema.SchemaVersion;

    /// <summary>Respostas normalizadas, chaveadas por <c>questionUid</c>.</summary>
    public IReadOnlyDictionary<string, ChecklistAnswerEntry> Answers => _answers;

    /// <summary>Chaves/entradas v1 descartadas (desconhecidas ou malformadas); sempre zero em v2. Só o número deve ser logado.</summary>
    public int DiscardedUnknownKeys { get; }

    /// <summary>Opções v1 descartadas por serem desconhecidas; sempre zero em v2 e v3. Só o número deve ser logado.</summary>
    public int DiscardedUnknownOptions { get; }

    /// <summary>Indica se alguma resposta traz enumerador fora do mapa, preservado como bruto (o documento não deve ser regravado em outro formato).</summary>
    public bool HasUnmappedValues => _answers.Values.Any(a => a.HasUnmappedValues);

    /// <summary>
    /// Lê um <c>AnswersJson</c> v1, v2 ou v3. Em v2 e v3 chave, UID ou opção desconhecidos geram erro tipado; em v1 são descartados e contados.
    /// Em divergência de par UID/ID legado, o UID prevalece e o <c>legacyId</c> é corrigido pelo catálogo (R-08).
    /// </summary>
    /// <param name="json">JSON em texto plano.</param>
    /// <param name="schemaVersion">Versão do schema do checklist.</param>
    /// <param name="catalog">Catálogo estrutural.</param>
    /// <param name="resolver">Resolvedor de chaves por UID ou ID legado.</param>
    /// <exception cref="ChecklistAnswersFormatException">JSON inválido, <c>formatVersion</c> desconhecido ou chave v2 desconhecida.</exception>
    public static ChecklistAnswersDocument Parse(
        string? json,
        string schemaVersion,
        IChecklistSchemaCatalog catalog,
        IChecklistAnswerKeyResolver resolver)
    {
        ArgumentNullException.ThrowIfNull(catalog);
        ArgumentNullException.ThrowIfNull(resolver);

        var schema = catalog.GetSchema(schemaVersion)
            ?? throw new ChecklistAnswersFormatException(ChecklistAnswersFormatError.UnsupportedSchemaVersion);

        JsonDocument parsed;
        try
        {
            parsed = JsonDocument.Parse(json ?? string.Empty);
        }
        catch (JsonException)
        {
            // Não propaga a exceção original: a mensagem poderia carregar trechos do conteúdo.
            throw new ChecklistAnswersFormatException(ChecklistAnswersFormatError.InvalidJson);
        }

        using (parsed)
        {
            var root = parsed.RootElement;
            if (root.ValueKind != JsonValueKind.Object)
            {
                throw new ChecklistAnswersFormatException(ChecklistAnswersFormatError.InvalidJson);
            }

            var format = DetectFormat(root);
            var answersElement = root;
            if (format.IsKeyed())
            {
                if (!root.TryGetProperty(AnswersProperty, out answersElement)
                    || answersElement.ValueKind != JsonValueKind.Object)
                {
                    throw new ChecklistAnswersFormatException(ChecklistAnswersFormatError.InvalidStructure);
                }
            }

            var reader = new EntryReader(schemaVersion, resolver, strict: format.IsKeyed());
            var answers = reader.ReadAll(answersElement);
            return new ChecklistAnswersDocument(format, schema, answers, reader.DiscardedKeys, reader.DiscardedOptions);
        }
    }

    /// <summary>
    /// Monta um documento (serializado por padrão em v3) a partir de entradas já normalizadas (par UID/ID legado canônico). Entradas de perguntas
    /// fora do schema são ignoradas na serialização; em UID repetido vale a última.
    /// </summary>
    /// <param name="schemaVersion">Versão do schema do checklist.</param>
    /// <param name="catalog">Catálogo estrutural.</param>
    /// <param name="entries">Entradas normalizadas.</param>
    /// <exception cref="ChecklistAnswersFormatException">Versão de schema não suportada.</exception>
    public static ChecklistAnswersDocument FromEntries(
        string schemaVersion,
        IChecklistSchemaCatalog catalog,
        IEnumerable<ChecklistAnswerEntry> entries)
    {
        ArgumentNullException.ThrowIfNull(catalog);
        ArgumentNullException.ThrowIfNull(entries);

        var schema = catalog.GetSchema(schemaVersion)
            ?? throw new ChecklistAnswersFormatException(ChecklistAnswersFormatError.UnsupportedSchemaVersion);

        var answers = new Dictionary<string, ChecklistAnswerEntry>(StringComparer.Ordinal);
        foreach (var entry in entries)
        {
            answers[entry.QuestionUid] = entry;
        }

        return new ChecklistAnswersDocument(ChecklistAnswersFormat.Numeric, schema, answers, 0, 0);
    }

    /// <summary>Serializa em v3 (numérico) determinístico, na ordem dos itens do catálogo, com o par UID/ID legado normalizado. É o formato persistido.</summary>
    public string ToJson()
    {
        return Write(ChecklistAnswersFormat.Numeric, includeInternalFields: true);
    }

    /// <summary>Serializa em v2 (enumeradores em string), com <c>origin</c> e <c>reviewStatus</c>, para clientes que ainda não falam v3.</summary>
    public string ToStringsView()
    {
        return Write(ChecklistAnswersFormat.Current, includeInternalFields: true);
    }

    /// <summary>
    /// Mapa v1 chaveado por ID legado, sem UIDs, <c>origin</c> e <c>reviewStatus</c>, com o mesmo conteúdo de resposta.
    /// </summary>
    public string ToLegacyView()
    {
        return Write(ChecklistAnswersFormat.Legacy, includeInternalFields: false);
    }

    /// <summary>Visão pública (D-21): sem <c>origin</c> e <c>reviewStatus</c>, no formato pedido.</summary>
    /// <param name="format">v1 (<see cref="ChecklistAnswersFormat.Legacy"/>), v2 (<see cref="ChecklistAnswersFormat.Current"/>) ou v3 (<see cref="ChecklistAnswersFormat.Numeric"/>).</param>
    public string ToPublicView(ChecklistAnswersFormat format)
    {
        return Write(format, includeInternalFields: false);
    }

    /// <summary>Visão completa (com <c>origin</c> e <c>reviewStatus</c> nos formatos chaveados) no formato pedido.</summary>
    /// <param name="format">v1 (sem campos internos), v2 (strings) ou v3 (números).</param>
    public string ToView(ChecklistAnswersFormat format)
    {
        return Write(format, includeInternalFields: format.IsKeyed());
    }

    /// <summary>Detecta o formato pelo <c>formatVersion</c>: ausente é v1, <c>2</c> é v2, <c>3</c> é v3 e qualquer outro valor lança <see cref="ChecklistAnswersFormatException"/>.</summary>
    private static ChecklistAnswersFormat DetectFormat(JsonElement root)
    {
        if (!root.TryGetProperty(FormatVersionProperty, out var version))
        {
            return ChecklistAnswersFormat.Legacy;
        }

        if (version.ValueKind == JsonValueKind.Number && version.TryGetInt32(out var number))
        {
            if (number == StringsFormatVersion)
            {
                return ChecklistAnswersFormat.Current;
            }

            if (number == NumericFormatVersion)
            {
                return ChecklistAnswersFormat.Numeric;
            }
        }

        throw new ChecklistAnswersFormatException(ChecklistAnswersFormatError.UnknownFormatVersion);
    }

    /// <summary>Serializa as respostas em JSON determinístico, na ordem do schema, no formato pedido; os campos internos só saem em v2 e v3 quando solicitados.</summary>
    private string Write(ChecklistAnswersFormat format, bool includeInternalFields)
    {
        var buffer = new ArrayBufferWriter<byte>();
        using (var writer = new Utf8JsonWriter(buffer))
        {
            var isCurrent = format.IsKeyed();
            var numeric = format == ChecklistAnswersFormat.Numeric;
            writer.WriteStartObject();
            if (isCurrent)
            {
                writer.WriteNumber(FormatVersionProperty, numeric ? NumericFormatVersion : StringsFormatVersion);
                writer.WriteStartObject(AnswersProperty);
            }

            foreach (var item in _schema.Items)
            {
                if (!_answers.TryGetValue(item.QuestionUid, out var entry))
                {
                    continue;
                }

                writer.WriteStartObject(isCurrent ? entry.QuestionUid : entry.LegacyId);
                WriteEntry(writer, entry, isCurrent, numeric, includeInternalFields);
                writer.WriteEndObject();
            }

            if (isCurrent)
            {
                writer.WriteEndObject();
            }

            writer.WriteEndObject();
        }

        return Encoding.UTF8.GetString(buffer.WrittenSpan);
    }

    /// <summary>Escreve os campos de uma resposta, omitindo os opcionais ausentes e os exclusivos de v2/v3 quando o formato é v1; enumeradores saem como número em v3 e string nos demais.</summary>
    private static void WriteEntry(Utf8JsonWriter writer, ChecklistAnswerEntry entry, bool isCurrent, bool numeric, bool includeInternalFields)
    {
        if (isCurrent)
        {
            writer.WriteString(QuestionUidProperty, entry.QuestionUid);
            writer.WriteString(LegacyIdProperty, entry.LegacyId);
        }

        WriteScale(writer, PrimaryScaleProperty, entry.PrimaryScale, entry.RawPrimaryScale, numeric);
        WriteScale(writer, SecondaryScaleProperty, entry.SecondaryScale, entry.RawSecondaryScale, numeric);
        WriteOptionalString(writer, SelectedOptionProperty, entry.SelectedOption);
        if (isCurrent)
        {
            WriteOptionalString(writer, SelectedOptionUidProperty, entry.SelectedOptionUid);
        }

        WriteOptionalList(writer, SelectedOptionsProperty, entry.SelectedOptions);
        if (isCurrent)
        {
            WriteOptionalList(writer, SelectedOptionUidsProperty, entry.SelectedOptionUids);
        }

        WriteOptionalString(writer, OtherTextProperty, entry.OtherText);
        WriteOptionalString(writer, CustomTextProperty, entry.CustomText);

        if (isCurrent && includeInternalFields)
        {
            if (entry.RawOrigin is not null)
            {
                writer.WritePropertyName(OriginProperty);
                writer.WriteRawValue(entry.RawOrigin);
            }
            else
            {
                ChecklistEnumWire.WriteOrigin(writer, OriginProperty, entry.Origin, numeric);
            }

            if (entry.RawReviewStatus is not null)
            {
                writer.WritePropertyName(ReviewStatusProperty);
                writer.WriteRawValue(entry.RawReviewStatus);
            }
            else if (entry.ReviewStatus.HasValue)
            {
                ChecklistEnumWire.WriteReviewStatus(writer, ReviewStatusProperty, entry.ReviewStatus.Value, numeric);
            }
        }
    }

    /// <summary>Escreve a escala mapeada (número ou string conforme o formato) ou, se não mapeada, o bruto preservado; ausente não é escrita (0 é valor válido).</summary>
    private static void WriteScale(Utf8JsonWriter writer, string name, ChecklistScaleLevel? value, string? raw, bool numeric)
    {
        if (raw is not null)
        {
            writer.WritePropertyName(name);
            writer.WriteRawValue(raw);
        }
        else if (value.HasValue)
        {
            ChecklistEnumWire.WriteScale(writer, name, value.Value, numeric);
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
            foreach (var property in answersElement.EnumerateObject())
            {
                if (!_resolver.TryResolveQuestion(_schemaVersion, property.Name, out var question))
                {
                    Discard(ChecklistAnswersFormatError.UnknownQuestionKey, isOption: false);
                    continue;
                }

                if (property.Value.ValueKind != JsonValueKind.Object)
                {
                    Discard(ChecklistAnswersFormatError.InvalidStructure, isOption: false);
                    continue;
                }

                var entry = ReadEntry(property.Value, question);
                if (entry is not null)
                {
                    result[entry.QuestionUid] = entry;
                }
            }

            return result;
        }

        /// <summary>Lê uma resposta; o <c>questionUid</c> interno prevalece sobre a chave. Retorna <c>null</c> quando a entrada é descartada.</summary>
        private ChecklistAnswerEntry? ReadEntry(JsonElement element, ChecklistSchemaItemDefinition keyQuestion)
        {
            // O UID informado dentro da resposta prevalece sobre a chave e sobre o legacyId (R-08).
            var question = keyQuestion;
            var innerUid = GetString(element, QuestionUidProperty);
            if (!string.IsNullOrWhiteSpace(innerUid))
            {
                if (_resolver.TryResolveQuestion(_schemaVersion, innerUid, out var byUid))
                {
                    question = byUid;
                }
                else
                {
                    Discard(ChecklistAnswersFormatError.UnknownQuestionKey, isOption: false);
                    if (!_strict)
                    {
                        return null;
                    }
                }
            }

            var (selectedUid, selectedLegacy) = ReadSingleOption(element, question);
            var (listUids, listLegacy) = ReadOptionList(element, question);
            var (primary, rawPrimary) = ReadScale(element, PrimaryScaleProperty);
            var (secondary, rawSecondary) = ReadScale(element, SecondaryScaleProperty);
            var (origin, rawOrigin) = ReadOrigin(element);
            var (reviewStatus, rawReviewStatus) = ReadReviewStatus(element);

            return new ChecklistAnswerEntry(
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
                rawReviewStatus);
        }

        /// <summary>Lê uma escala; ausente ou <c>null</c> JSON é <c>null</c> (0 é válido) e o valor fora do mapa fica no bruto.</summary>
        private static (ChecklistScaleLevel? Value, string? Raw) ReadScale(JsonElement element, string name)
        {
            if (!TryGetPresent(element, name, out var property))
            {
                return (null, null);
            }

            ChecklistEnumWire.TryReadScale(property, out var value, out var raw);
            return (value, raw);
        }

        /// <summary>Lê a origem; ausente, <c>null</c> ou texto vazio é <see cref="ChecklistItemOrigin.Base"/> e o valor fora do mapa fica no bruto.</summary>
        private static (ChecklistItemOrigin Value, string? Raw) ReadOrigin(JsonElement element)
        {
            if (!TryGetPresent(element, OriginProperty, out var property)
                || (property.ValueKind == JsonValueKind.String && string.IsNullOrWhiteSpace(property.GetString())))
            {
                return (ChecklistItemOrigin.Base, null);
            }

            ChecklistEnumWire.TryReadOrigin(property, out var value, out var raw);
            return (value ?? ChecklistItemOrigin.Base, raw);
        }

        /// <summary>Lê o status de revisão; ausente ou <c>null</c> JSON é <c>null</c> (0 é <see cref="ChecklistReviewStatus.Prefilled"/>) e o valor fora do mapa fica no bruto.</summary>
        private static (ChecklistReviewStatus? Value, string? Raw) ReadReviewStatus(JsonElement element)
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

            Discard(ChecklistAnswersFormatError.UnknownOption, isOption: true);
            resolved = default;
            return false;
        }

        /// <summary>Registra o descarte contando-o no modo tolerante ou lançando <see cref="ChecklistAnswersFormatException"/> no modo estrito.</summary>
        private void Discard(ChecklistAnswersFormatError error, bool isOption)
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
