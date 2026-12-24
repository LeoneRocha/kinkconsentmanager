using System.Text.Json;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Enums;

namespace KinkConsentManager.Core.Infrastructure.Schemas;

/// <summary>Resultado da leitura e validação de um catálogo bruto.</summary>
/// <param name="DeclaredVersion">Versão declarada no JSON.</param>
/// <param name="Supersedes">Versões substituídas, atendidas por visão de compatibilidade.</param>
/// <param name="Definition">Definição normalizada e ordenada.</param>
/// <param name="UnmappedValueCount">Quantidade de valores enumeráveis não mapeados e ignorados (nunca o conteúdo).</param>
internal sealed record ParsedChecklistCatalog(
    string DeclaredVersion,
    IReadOnlyList<string> Supersedes,
    ChecklistSchemaDefinition Definition,
    int UnmappedValueCount = 0);

/// <summary>
/// Leitor e validador do JSON bruto do catálogo. As mensagens de erro citam apenas posição e regra,
/// nunca o conteúdo do catálogo.
/// </summary>
internal static class ChecklistCatalogParser
{
    /// <summary>Prefixo esperado dos UIDs de grupo.</summary>
    private const string GroupPrefix = "group";
    /// <summary>Prefixo esperado dos UIDs de pergunta.</summary>
    private const string QuestionPrefix = "question";
    /// <summary>Prefixo esperado dos UIDs de opção.</summary>
    private const string OptionPrefix = "option";
    /// <summary>Nome da propriedade JSON da versão do checklist inteiro (só na raiz).</summary>
    private const string VersionTypeProperty = "versionType";
    /// <summary>Nome da propriedade JSON da origem.</summary>
    private const string OriginProperty = "origin";
    /// <summary>Nome da propriedade JSON do par de papéis.</summary>
    private const string RolePairProperty = "rolePairId";
    /// <summary>Nome da propriedade JSON do grupo de ordenação.</summary>
    private const string OrderGroupProperty = "orderGroup";
    /// <summary>Nome da propriedade JSON dos papéis de participante.</summary>
    private const string ParticipantRolesProperty = "participantRoles";
    /// <summary>Nome da propriedade JSON da chave de i18n.</summary>
    private const string LanguageStringKeyProperty = "languageStringKey";
    /// <summary>Nome da propriedade JSON do ID legado.</summary>
    private const string IdProperty = "id";

    /// <summary>Leitor tolerante de um enum do fio (string legada ou número), conforme <see cref="ChecklistEnumWire"/>.</summary>
    private delegate bool EnumReader<T>(JsonElement element, out T? value, out string? raw)
        where T : struct, Enum;

    /// <summary>Lê, valida, normaliza e ordena o catálogo; lança <see cref="InvalidOperationException"/> se inválido.</summary>
    /// <param name="json">JSON bruto do catálogo.</param>
    /// <exception cref="InvalidOperationException">Quando o conteúdo não é JSON ou viola alguma regra do catálogo; a mensagem não inclui o conteúdo.</exception>
    public static ParsedChecklistCatalog Parse(string json)
    {
        JsonDocument document;
        try
        {
            document = JsonDocument.Parse(json);
        }
        catch (JsonException)
        {
            throw new InvalidOperationException("Checklist catalog validation failed: content is not valid JSON.");
        }

        using (document)
        {
            return ParseRoot(document.RootElement);
        }
    }

    /// <summary>Lê a raiz do catálogo (versão, substituídas, escalas e grupos) e acumula todos os erros antes de falhar.</summary>
    private static ParsedChecklistCatalog ParseRoot(JsonElement root)
    {
        var context = new ParseContext();
        var version = ReadString(root, "schemaVersion");
        if (version is null)
        {
            context.Errors.Add("schemaVersion: missing");
        }

        var versionType = ParseVersionType(root, context);
        var supersedes = ParseSupersedes(root, version, context);
        var scales = ParseScales(root, context);
        var groups = ParseGroups(root, context);

        if (context.Errors.Count > 0 || version is null)
        {
            throw new InvalidOperationException(
                "Checklist catalog validation failed: " + string.Join("; ", context.Errors));
        }

        var orderedGroups = groups.OrderBy(g => g.Group.Order).ToList();
        var definition = new ChecklistSchemaDefinition(
            version,
            scales,
            orderedGroups.Select(g => g.Group).ToList().AsReadOnly(),
            orderedGroups.SelectMany(g => g.Items).ToList().AsReadOnly(),
            versionType);

        return new ParsedChecklistCatalog(version, supersedes, definition, context.UnmappedValueCount);
    }

    /// <summary>
    /// Lê <c>versionType</c> da raiz do arquivo (do checklist inteiro, nunca por pergunta). Ausente ou nulo é Mínima;
    /// nos arquivos base só Mínima (0) e Completa (1) são aceitas.
    /// </summary>
    private static ChecklistVersionType ParseVersionType(JsonElement root, ParseContext context)
    {
        if (!root.TryGetProperty(VersionTypeProperty, out var element) || element.ValueKind == JsonValueKind.Null)
        {
            return ChecklistVersionType.Minimal;
        }

        if (element.ValueKind == JsonValueKind.Number
            && element.TryGetInt32(out var number)
            && number is (int)ChecklistVersionType.Minimal or (int)ChecklistVersionType.Complete)
        {
            return (ChecklistVersionType)number;
        }

        context.Errors.Add("versionType: must be 0 (Minimal) or 1 (Complete) in a base catalog");
        return ChecklistVersionType.Minimal;
    }

    /// <summary>Lê as versões substituídas, rejeitando entradas vazias ou iguais à versão declarada.</summary>
    private static List<string> ParseSupersedes(JsonElement root, string? declaredVersion, ParseContext context)
    {
        var result = new List<string>();
        if (!root.TryGetProperty("supersedes", out var element))
        {
            return result;
        }

        if (element.ValueKind != JsonValueKind.Array)
        {
            context.Errors.Add("supersedes: must be an array");
            return result;
        }

        foreach (var entry in element.EnumerateArray())
        {
            var value = entry.ValueKind == JsonValueKind.String ? entry.GetString() : null;
            if (string.IsNullOrWhiteSpace(value) || string.Equals(value, declaredVersion, StringComparison.Ordinal))
            {
                context.Errors.Add("supersedes: invalid entry");
                continue;
            }

            result.Add(value.Trim());
        }

        return result;
    }

    /// <summary>
    /// Lê o conjunto de escalas válidas (string legada ou número). <c>id</c> e <c>value</c> precisam ser o mesmo
    /// nível; escalas não mapeadas são ignoradas e apenas contadas. Ausência resulta em conjunto vazio.
    /// </summary>
    private static HashSet<ChecklistScaleLevelType> ParseScales(JsonElement root, ParseContext context)
    {
        var scales = new HashSet<ChecklistScaleLevelType>();
        if (!root.TryGetProperty("scales", out var scalesElement) || scalesElement.ValueKind != JsonValueKind.Array)
        {
            return scales;
        }

        var index = 0;
        foreach (var scale in scalesElement.EnumerateArray())
        {
            var path = $"scales[{index++}]";
            var value = ReadEnum<ChecklistScaleLevelType>(scale, "value", ChecklistEnumWire.TryReadScale, context);
            if (value is null)
            {
                continue;
            }

            // O id só é conferido quando a escala é mapeada (assim o não mapeado é contado uma única vez).
            if (scale.TryGetProperty(IdProperty, out var idElement)
                && !(ChecklistEnumWire.TryReadScale(idElement, out var id, out _) && id == value))
            {
                context.Errors.Add($"{path}: id and value must be the same scale level");
                continue;
            }

            scales.Add(value.Value);
        }

        return scales;
    }

    /// <summary>
    /// Lê um enum de uma propriedade. Ausente, <c>null</c> ou não mapeado devolve <c>null</c>;
    /// o não mapeado é apenas contado (o conteúdo nunca é registrado).
    /// </summary>
    private static T? ReadEnum<T>(JsonElement element, string propertyName, EnumReader<T> reader, ParseContext context)
        where T : struct, Enum
    {
        if (element.ValueKind != JsonValueKind.Object
            || !element.TryGetProperty(propertyName, out var property)
            || property.ValueKind == JsonValueKind.Null)
        {
            return null;
        }

        if (reader(property, out var value, out _))
        {
            return value;
        }

        context.UnmappedValueCount++;
        return null;
    }

    /// <summary>Lê uma lista de papéis de participante; entradas não mapeadas são ignoradas e contadas.</summary>
    private static List<ChecklistParticipantRoleType> ReadParticipantRoles(JsonElement element, ParseContext context)
    {
        var roles = new List<ChecklistParticipantRoleType>();
        if (element.ValueKind != JsonValueKind.Object
            || !element.TryGetProperty(ParticipantRolesProperty, out var property)
            || property.ValueKind != JsonValueKind.Array)
        {
            return roles;
        }

        foreach (var entry in property.EnumerateArray())
        {
            if (ChecklistEnumWire.TryReadParticipantRole(entry, out var role, out _))
            {
                roles.Add(role!.Value);
            }
            else
            {
                context.UnmappedValueCount++;
            }
        }

        return roles;
    }

    /// <summary>Lê os grupos do catálogo, cada um com seus itens.</summary>
    private static List<ParsedGroup> ParseGroups(JsonElement root, ParseContext context)
    {
        var result = new List<ParsedGroup>();
        if (!root.TryGetProperty("groups", out var groupsElement) || groupsElement.ValueKind != JsonValueKind.Array)
        {
            context.Errors.Add("groups: missing or not an array");
            return result;
        }

        var orders = new HashSet<int>();
        var index = 0;
        foreach (var groupElement in groupsElement.EnumerateArray())
        {
            var path = $"groups[{index++}]";
            var group = ParseGroup(groupElement, path, orders, context);
            if (group is not null)
            {
                result.Add(new ParsedGroup(group, ParseItems(groupElement, group, path, context)));
            }
        }

        return result;
    }

    /// <summary>Lê um grupo; retorna <c>null</c> quando a identidade ou a ordem são inválidas.</summary>
    private static ChecklistSchemaGroupDefinition? ParseGroup(
        JsonElement element,
        string path,
        HashSet<int> orders,
        ParseContext context)
    {
        var uid = ReadString(element, "groupUid");
        var legacyId = ReadString(element, IdProperty);
        var key = ReadString(element, LanguageStringKeyProperty);
        var order = ReadOrder(element, path, orders, context);
        var valid = ValidateIdentity(uid, GroupPrefix, legacyId, key, path, context);

        return valid && order is not null
            ? new ChecklistSchemaGroupDefinition(
                uid!,
                legacyId!,
                key!,
                order.Value,
                ReadEnum<ChecklistItemOriginType>(element, OriginProperty, ChecklistEnumWire.TryReadOrigin, context) ?? ChecklistItemOriginType.Base,
                ReadEnum<ChecklistRolePairType>(element, RolePairProperty, ChecklistEnumWire.TryReadRolePair, context),
                ReadParticipantRoles(element, context).AsReadOnly(),
                ReadEnum<ChecklistOrderGroupType>(element, OrderGroupProperty, TryReadOrderGroup, context))
            : null;
    }

    /// <summary>Lê o grupo de ordenação, que só existe como número; fora do mapa devolve <c>false</c>.</summary>
    private static bool TryReadOrderGroup(JsonElement element, out ChecklistOrderGroupType? value, out string? raw)
    {
        raw = null;
        value = element.ValueKind == JsonValueKind.Number
            && element.TryGetInt32(out var number)
            && number is (int)ChecklistOrderGroupType.MultipleChoice or (int)ChecklistOrderGroupType.ScaleChoice
                ? (ChecklistOrderGroupType)number
                : null;
        return value is not null;
    }

    /// <summary>Lê os itens de um grupo, ordenados por <c>order</c>.</summary>
    private static List<ChecklistSchemaItemDefinition> ParseItems(
        JsonElement groupElement,
        ChecklistSchemaGroupDefinition group,
        string groupPath,
        ParseContext context)
    {
        var result = new List<ChecklistSchemaItemDefinition>();
        if (!groupElement.TryGetProperty("items", out var itemsElement) || itemsElement.ValueKind != JsonValueKind.Array)
        {
            return result;
        }

        var orders = new HashSet<int>();
        var index = 0;
        foreach (var itemElement in itemsElement.EnumerateArray())
        {
            var item = ParseItem(itemElement, group, $"{groupPath}.items[{index++}]", orders, context);
            if (item is not null)
            {
                result.Add(item);
            }
        }

        return result.OrderBy(i => i.Order).ToList();
    }

    /// <summary>Lê uma pergunta e suas opções; retorna <c>null</c> quando identidade, tipo, grupo pai ou ordem são inválidos.</summary>
    private static ChecklistSchemaItemDefinition? ParseItem(
        JsonElement element,
        ChecklistSchemaGroupDefinition group,
        string path,
        HashSet<int> orders,
        ParseContext context)
    {
        var uid = ReadString(element, "questionUid");
        var legacyId = ReadString(element, IdProperty);
        var key = ReadString(element, LanguageStringKeyProperty);
        var type = ReadType(element, path, context);
        var groupUid = ReadString(element, "groupUid");
        var order = ReadOrder(element, path, orders, context);

        var valid = ValidateIdentity(uid, QuestionPrefix, legacyId, key, path, context);

        if (type is null)
        {
            valid = false;
        }

        if (!string.Equals(groupUid, group.GroupUid, StringComparison.Ordinal))
        {
            context.Errors.Add($"{path}: groupUid does not match the parent group");
            valid = false;
        }

        if (!valid || order is null)
        {
            return null;
        }

        var options = ParseOptions(element, uid!, path, context);
        var profileEligible = element.TryGetProperty("profileEligible", out var eligible) && eligible.ValueKind == JsonValueKind.True;
        return new ChecklistSchemaItemDefinition(
            uid!,
            group.GroupUid,
            legacyId!,
            key!,
            type!.Value,
            order.Value,
            ReadEnum<ChecklistItemOriginType>(element, OriginProperty, ChecklistEnumWire.TryReadOrigin, context) ?? ChecklistItemOriginType.Base,
            profileEligible,
            options.AsReadOnly(),
            element.TryGetProperty("allowOtherOption", out var allowOther) && allowOther.ValueKind == JsonValueKind.True,
            ReadMaxLength(element),
            ReadEnum<ChecklistRolePairType>(element, RolePairProperty, ChecklistEnumWire.TryReadRolePair, context),
            ReadParticipantRoles(element, context).AsReadOnly());
    }

    /// <summary>Lê o tipo da pergunta (obrigatório); ausente ou não mapeado registra erro de carga e devolve <c>null</c>.</summary>
    private static ChecklistQuestionType? ReadType(JsonElement element, string path, ParseContext context)
    {
        if (!element.TryGetProperty("type", out var property) || property.ValueKind == JsonValueKind.Null)
        {
            context.Errors.Add($"{path}: type missing");
            return null;
        }

        if (ChecklistEnumWire.TryReadQuestionType(property, out var type, out _))
        {
            return type;
        }

        context.Errors.Add($"{path}: type is not a mapped question type");
        return null;
    }

    /// <summary>Lê o <c>maxLength</c> numérico da pergunta, quando declarado.</summary>
    private static int? ReadMaxLength(JsonElement element)
    {
        return element.TryGetProperty("maxLength", out var property)
            && property.ValueKind == JsonValueKind.Number
            && property.TryGetInt32(out var value)
                ? value
                : null;
    }

    /// <summary>Lê as opções de uma pergunta, validando o vínculo com a pergunta pai, ordenadas por <c>order</c>.</summary>
    private static List<ChecklistSchemaOptionDefinition> ParseOptions(
        JsonElement itemElement,
        string questionUid,
        string itemPath,
        ParseContext context)
    {
        var result = new List<ChecklistSchemaOptionDefinition>();
        if (!itemElement.TryGetProperty("options", out var optionsElement) || optionsElement.ValueKind != JsonValueKind.Array)
        {
            return result;
        }

        var orders = new HashSet<int>();
        var index = 0;
        foreach (var optionElement in optionsElement.EnumerateArray())
        {
            var path = $"{itemPath}.options[{index++}]";
            var uid = ReadString(optionElement, "optionUid");
            var legacyId = ReadString(optionElement, IdProperty);
            var key = ReadString(optionElement, LanguageStringKeyProperty);
            var parentUid = ReadString(optionElement, "questionUid");
            var order = ReadOrder(optionElement, path, orders, context);

            var valid = ValidateIdentity(uid, OptionPrefix, legacyId, key, path, context);

            if (!string.Equals(parentUid, questionUid, StringComparison.Ordinal))
            {
                context.Errors.Add($"{path}: questionUid does not match the parent question");
                valid = false;
            }

            if (valid && order is not null)
            {
                result.Add(new ChecklistSchemaOptionDefinition(uid!, questionUid, legacyId!, key!, order.Value));
            }
        }

        return result.OrderBy(o => o.Order).ToList();
    }

    /// <summary>Lê o <c>order</c> (inteiro maior ou igual a 1, sem repetição dentro do pai); registra erro e retorna <c>null</c> se inválido.</summary>
    private static int? ReadOrder(JsonElement element, string path, HashSet<int> orders, ParseContext context)
    {
        if (!element.TryGetProperty("order", out var property)
            || property.ValueKind != JsonValueKind.Number
            || !property.TryGetInt32(out var order)
            || order < 1)
        {
            context.Errors.Add($"{path}: order must be an integer >= 1");
            return null;
        }

        if (!orders.Add(order))
        {
            context.Errors.Add($"{path}: duplicated order within the parent");
            return null;
        }

        return order;
    }

    /// <summary>Valida UID, ID legado e chave de i18n, executando todas as regras para reportar todas as falhas.</summary>
    private static bool ValidateIdentity(
        string? uid,
        string expectedPrefix,
        string? legacyId,
        string? key,
        string path,
        ParseContext context)
    {
        // Todas as regras rodam sempre, para reportar todas as falhas de uma vez.
        var uidOk = ValidateUid(uid, expectedPrefix, path, context);
        var legacyOk = ValidateLegacyId(legacyId, path, context);
        var keyOk = ValidateKey(key, path, context);
        return uidOk && legacyOk && keyOk;
    }

    /// <summary>Valida o formato <c>prefixo_guid</c> do UID e sua unicidade no catálogo.</summary>
    private static bool ValidateUid(string? uid, string expectedPrefix, string path, ParseContext context)
    {
        if (!IsValidUid(uid, expectedPrefix))
        {
            context.Errors.Add($"{path}: uid must be '{expectedPrefix}_<lowercase guid>'");
            return false;
        }

        if (!context.Uids.Add(uid!))
        {
            context.Errors.Add($"{path}: duplicated uid");
            return false;
        }

        return true;
    }

    /// <summary>Indica se o UID tem o prefixo esperado seguido de um GUID em minúsculas.</summary>
    private static bool IsValidUid(string? uid, string expectedPrefix)
    {
        var prefix = expectedPrefix + "_";
        if (uid is null || !uid.StartsWith(prefix, StringComparison.Ordinal))
        {
            return false;
        }

        var guidPart = uid[prefix.Length..];
        return Guid.TryParseExact(guidPart, "D", out _)
            && string.Equals(guidPart, guidPart.ToLowerInvariant(), StringComparison.Ordinal);
    }

    /// <summary>Valida a presença e a unicidade do ID legado no catálogo.</summary>
    private static bool ValidateLegacyId(string? legacyId, string path, ParseContext context)
    {
        if (legacyId is null)
        {
            context.Errors.Add($"{path}: id missing");
            return false;
        }

        if (!context.LegacyIds.Add(legacyId))
        {
            context.Errors.Add($"{path}: duplicated id");
            return false;
        }

        return true;
    }

    /// <summary>Valida a presença da chave de i18n.</summary>
    private static bool ValidateKey(string? key, string path, ParseContext context)
    {
        if (key is not null)
        {
            return true;
        }

        context.Errors.Add($"{path}: {LanguageStringKeyProperty} missing");
        return false;
    }

    /// <summary>Lê a propriedade string; retorna <c>null</c> quando ausente, de outro tipo ou em branco.</summary>
    private static string? ReadString(JsonElement element, string propertyName)
    {
        if (element.ValueKind != JsonValueKind.Object
            || !element.TryGetProperty(propertyName, out var property)
            || property.ValueKind != JsonValueKind.String)
        {
            return null;
        }

        var value = property.GetString();
        return string.IsNullOrWhiteSpace(value) ? null : value;
    }

    /// <summary>Grupo lido junto com seus itens.</summary>
    private sealed record ParsedGroup(
        ChecklistSchemaGroupDefinition Group,
        IReadOnlyList<ChecklistSchemaItemDefinition> Items);

    /// <summary>Estado da leitura: erros acumulados e conjuntos de UIDs e IDs legados já vistos.</summary>
    private sealed class ParseContext
    {
        /// <summary>Quantidade de valores enumeráveis não mapeados e ignorados.</summary>
        public int UnmappedValueCount { get; set; }

        /// <summary>Erros de validação acumulados, sem conteúdo do catálogo.</summary>
        public List<string> Errors { get; } = [];

        /// <summary>UIDs já vistos, para detectar duplicidade.</summary>
        public HashSet<string> Uids { get; } = new(StringComparer.Ordinal);

        /// <summary>IDs legados já vistos, para detectar duplicidade.</summary>
        public HashSet<string> LegacyIds { get; } = new(StringComparer.Ordinal);
    }
}
