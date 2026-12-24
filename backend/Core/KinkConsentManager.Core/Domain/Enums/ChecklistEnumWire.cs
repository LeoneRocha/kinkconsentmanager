using System.Collections.Frozen;
using System.Globalization;
using System.Text.Json;

namespace KinkConsentManager.Core.Domain.Enums;

/// <summary>
/// Mapas e leitores/escritores de fio (wire) dos enumeradores do checklist. O fio aceita a string legada (v1/v2) e o
/// número congelado (v3); valores fora do mapa nunca viram enum: o leitor devolve o bruto para que seja preservado.
/// Ausência é sempre <c>null</c>: o valor 0 é válido e nunca deve ser tratado como ausente.
/// </summary>
public static class ChecklistEnumWire
{
    /// <summary>Mapa do tipo de pergunta.</summary>
    private static readonly EnumMap<ChecklistQuestionType> QuestionTypes = new(
        (ChecklistQuestionType.SingleChoice, "single_choice"),
        (ChecklistQuestionType.MultipleChoice, "multiple_choice"),
        (ChecklistQuestionType.RestrictedText, "restricted_text"),
        (ChecklistQuestionType.ScaleMatrix, "scale_matrix"));

    /// <summary>Mapa da origem da pergunta.</summary>
    private static readonly EnumMap<ChecklistItemOriginType> Origins = new(
        (ChecklistItemOriginType.Base, "base"),
        (ChecklistItemOriginType.Custom, "custom"));

    /// <summary>Mapa do par de papéis.</summary>
    private static readonly EnumMap<ChecklistRolePairType> RolePairs = new(
        (ChecklistRolePairType.General, "general"),
        (ChecklistRolePairType.GivingReceiving, "giving_receiving"),
        (ChecklistRolePairType.DominantSubmissive, "dominant_submissive"),
        (ChecklistRolePairType.SelfPartner, "self_partner"));

    /// <summary>Mapa do papel de participante.</summary>
    private static readonly EnumMap<ChecklistParticipantRoleType> ParticipantRoles = new(
        (ChecklistParticipantRoleType.Top, "top"),
        (ChecklistParticipantRoleType.Bottom, "bottom"),
        (ChecklistParticipantRoleType.Switch, "switch"),
        (ChecklistParticipantRoleType.Dominant, "dominant"),
        (ChecklistParticipantRoleType.Submissive, "submissive"),
        (ChecklistParticipantRoleType.Sadist, "sadist"),
        (ChecklistParticipantRoleType.Masochist, "masochist"),
        (ChecklistParticipantRoleType.Fetishist, "fetishist"),
        (ChecklistParticipantRoleType.Rigger, "rigger"),
        (ChecklistParticipantRoleType.Bunny, "bunny"),
        (ChecklistParticipantRoleType.Other, "other"));

    /// <summary>Mapa do nível de escala.</summary>
    private static readonly EnumMap<ChecklistScaleLevelType> ScaleLevels = new(
        (ChecklistScaleLevelType.NotApplicable, "not_applicable"),
        (ChecklistScaleLevelType.HardLimit, "hard_limit"),
        (ChecklistScaleLevelType.SoftLimit, "soft_limit"),
        (ChecklistScaleLevelType.Curious, "curious"),
        (ChecklistScaleLevelType.Enjoy, "enjoy"),
        (ChecklistScaleLevelType.Favorite, "favorite"));

    /// <summary>Mapa do status de revisão.</summary>
    private static readonly EnumMap<ChecklistReviewStatusType> ReviewStatuses = new(
        (ChecklistReviewStatusType.Prefilled, "prefilled"),
        (ChecklistReviewStatusType.Reviewed, "reviewed"));

    /// <summary>Mapa da recusa de resposta.</summary>
    private static readonly EnumMap<ChecklistOptOutType> OptOuts = new(
        (ChecklistOptOutType.NotApplicable, "not_applicable"),
        (ChecklistOptOutType.PreferNotToAnswer, "prefer_not_to_answer"));

    /// <summary>IDs legados dos papéis de participante, em ordem numérica.</summary>
    public static IReadOnlyList<string> ParticipantRoleLegacyIds => ParticipantRoles.LegacyIds;

    /// <summary>Converte a string legada em tipo de pergunta.</summary>
    /// <param name="wire">String legada (comparação ordinal).</param>
    /// <param name="value">Valor mapeado.</param>
    public static bool TryParse(string? wire, out ChecklistQuestionType value) => QuestionTypes.TryParseLegacy(wire, out value);

    /// <summary>Converte a string legada em origem.</summary>
    /// <param name="wire">String legada (comparação ordinal).</param>
    /// <param name="value">Valor mapeado.</param>
    public static bool TryParse(string? wire, out ChecklistItemOriginType value) => Origins.TryParseLegacy(wire, out value);

    /// <summary>Converte a string legada em par de papéis.</summary>
    /// <param name="wire">String legada (comparação ordinal).</param>
    /// <param name="value">Valor mapeado.</param>
    public static bool TryParse(string? wire, out ChecklistRolePairType value) => RolePairs.TryParseLegacy(wire, out value);

    /// <summary>Converte a string legada em papel de participante.</summary>
    /// <param name="wire">String legada (comparação ordinal).</param>
    /// <param name="value">Valor mapeado.</param>
    public static bool TryParse(string? wire, out ChecklistParticipantRoleType value) => ParticipantRoles.TryParseLegacy(wire, out value);

    /// <summary>Converte a string legada em nível de escala.</summary>
    /// <param name="wire">String legada (comparação ordinal).</param>
    /// <param name="value">Valor mapeado.</param>
    public static bool TryParse(string? wire, out ChecklistScaleLevelType value) => ScaleLevels.TryParseLegacy(wire, out value);

    /// <summary>Converte a string legada em recusa.</summary>
    /// <param name="wire">String legada (comparação ordinal).</param>
    /// <param name="value">Valor mapeado.</param>
    public static bool TryParse(string? wire, out ChecklistOptOutType value) => OptOuts.TryParseLegacy(wire, out value);

    /// <summary>Converte a string legada em status de revisão.</summary>
    /// <param name="wire">String legada (comparação ordinal).</param>
    /// <param name="value">Valor mapeado.</param>
    public static bool TryParse(string? wire, out ChecklistReviewStatusType value) => ReviewStatuses.TryParseLegacy(wire, out value);

    /// <summary>Converte o número do fio em tipo de pergunta; falha fora do mapa.</summary>
    /// <param name="number">Número do fio.</param>
    /// <param name="value">Valor mapeado.</param>
    public static bool TryFromNumber(int number, out ChecklistQuestionType value) => QuestionTypes.TryMapNumber(number, out value);

    /// <summary>Converte o número do fio em origem; falha fora do mapa.</summary>
    /// <param name="number">Número do fio.</param>
    /// <param name="value">Valor mapeado.</param>
    public static bool TryFromNumber(int number, out ChecklistItemOriginType value) => Origins.TryMapNumber(number, out value);

    /// <summary>Converte o número do fio em par de papéis; falha fora do mapa.</summary>
    /// <param name="number">Número do fio.</param>
    /// <param name="value">Valor mapeado.</param>
    public static bool TryFromNumber(int number, out ChecklistRolePairType value) => RolePairs.TryMapNumber(number, out value);

    /// <summary>Converte o número do fio em papel de participante; falha fora do mapa.</summary>
    /// <param name="number">Número do fio.</param>
    /// <param name="value">Valor mapeado.</param>
    public static bool TryFromNumber(int number, out ChecklistParticipantRoleType value) => ParticipantRoles.TryMapNumber(number, out value);

    /// <summary>Converte o número do fio em nível de escala; falha fora do mapa.</summary>
    /// <param name="number">Número do fio.</param>
    /// <param name="value">Valor mapeado.</param>
    public static bool TryFromNumber(int number, out ChecklistScaleLevelType value) => ScaleLevels.TryMapNumber(number, out value);

    /// <summary>Converte o número do fio em recusa (0 é válido).</summary>
    /// <param name="number">Número do fio.</param>
    /// <param name="value">Valor mapeado.</param>
    public static bool TryFromNumber(int number, out ChecklistOptOutType value) => OptOuts.TryMapNumber(number, out value);

    /// <summary>Converte o número do fio em status de revisão; falha fora do mapa.</summary>
    /// <param name="number">Número do fio.</param>
    /// <param name="value">Valor mapeado.</param>
    public static bool TryFromNumber(int number, out ChecklistReviewStatusType value) => ReviewStatuses.TryMapNumber(number, out value);

    /// <summary>Devolve a string legada do tipo de pergunta.</summary>
    /// <param name="value">Valor do enum.</param>
    public static string ToLegacy(ChecklistQuestionType value) => QuestionTypes.GetLegacy(value);

    /// <summary>Devolve a string legada da origem.</summary>
    /// <param name="value">Valor do enum.</param>
    public static string ToLegacy(ChecklistItemOriginType value) => Origins.GetLegacy(value);

    /// <summary>Devolve a string legada do par de papéis.</summary>
    /// <param name="value">Valor do enum.</param>
    public static string ToLegacy(ChecklistRolePairType value) => RolePairs.GetLegacy(value);

    /// <summary>Devolve a string legada do papel de participante.</summary>
    /// <param name="value">Valor do enum.</param>
    public static string ToLegacy(ChecklistParticipantRoleType value) => ParticipantRoles.GetLegacy(value);

    /// <summary>Devolve a string legada do nível de escala (view v2 e chaves i18n).</summary>
    /// <param name="value">Valor do enum.</param>
    public static string ToLegacy(ChecklistScaleLevelType value) => ScaleLevels.GetLegacy(value);

    /// <summary>String legada da recusa.</summary>
    /// <param name="value">Valor do enum.</param>
    public static string ToLegacy(ChecklistOptOutType value) => OptOuts.GetLegacy(value);

    /// <summary>Devolve a string legada do status de revisão.</summary>
    /// <param name="value">Valor do enum.</param>
    public static string ToLegacy(ChecklistReviewStatusType value) => ReviewStatuses.GetLegacy(value);

    /// <summary>Lê o tipo de pergunta do JSON (string legada ou número); não mapeado devolve o bruto.</summary>
    /// <param name="element">Elemento JSON.</param>
    /// <param name="value">Valor mapeado ou <c>null</c>.</param>
    /// <param name="raw">Texto bruto quando não mapeado; senão <c>null</c>. Nunca deve ser logado.</param>
    public static bool TryReadQuestionType(JsonElement element, out ChecklistQuestionType? value, out string? raw)
        => QuestionTypes.TryRead(element, out value, out raw);

    /// <summary>Lê a origem do JSON (string legada ou número); não mapeado devolve o bruto.</summary>
    /// <param name="element">Elemento JSON.</param>
    /// <param name="value">Valor mapeado ou <c>null</c>.</param>
    /// <param name="raw">Texto bruto quando não mapeado; senão <c>null</c>. Nunca deve ser logado.</param>
    public static bool TryReadOrigin(JsonElement element, out ChecklistItemOriginType? value, out string? raw)
        => Origins.TryRead(element, out value, out raw);

    /// <summary>Lê o par de papéis do JSON (string legada ou número); não mapeado devolve o bruto.</summary>
    /// <param name="element">Elemento JSON.</param>
    /// <param name="value">Valor mapeado ou <c>null</c>.</param>
    /// <param name="raw">Texto bruto quando não mapeado; senão <c>null</c>. Nunca deve ser logado.</param>
    public static bool TryReadRolePair(JsonElement element, out ChecklistRolePairType? value, out string? raw)
        => RolePairs.TryRead(element, out value, out raw);

    /// <summary>Lê o papel de participante do JSON (string legada ou número); não mapeado devolve o bruto.</summary>
    /// <param name="element">Elemento JSON.</param>
    /// <param name="value">Valor mapeado ou <c>null</c>.</param>
    /// <param name="raw">Texto bruto quando não mapeado; senão <c>null</c>. Nunca deve ser logado.</param>
    public static bool TryReadParticipantRole(JsonElement element, out ChecklistParticipantRoleType? value, out string? raw)
        => ParticipantRoles.TryRead(element, out value, out raw);

    /// <summary>Lê o nível de escala do JSON (string legada ou número); não mapeado devolve o bruto.</summary>
    /// <param name="element">Elemento JSON.</param>
    /// <param name="value">Valor mapeado ou <c>null</c>.</param>
    /// <param name="raw">Texto bruto quando não mapeado; senão <c>null</c>. Nunca deve ser logado.</param>
    public static bool TryReadScale(JsonElement element, out ChecklistScaleLevelType? value, out string? raw)
        => ScaleLevels.TryRead(element, out value, out raw);

    /// <summary>Lê a recusa do JSON (string legada ou número); não mapeado devolve o bruto.</summary>
    /// <param name="element">Elemento JSON.</param>
    /// <param name="value">Valor mapeado ou <c>null</c>.</param>
    /// <param name="raw">Texto bruto quando não mapeado; senão <c>null</c>. Nunca deve ser logado.</param>
    public static bool TryReadOptOut(JsonElement element, out ChecklistOptOutType? value, out string? raw)
        => OptOuts.TryRead(element, out value, out raw);

    /// <summary>Lê o status de revisão do JSON (string legada ou número); não mapeado devolve o bruto.</summary>
    /// <param name="element">Elemento JSON.</param>
    /// <param name="value">Valor mapeado ou <c>null</c>.</param>
    /// <param name="raw">Texto bruto quando não mapeado; senão <c>null</c>. Nunca deve ser logado.</param>
    public static bool TryReadReviewStatus(JsonElement element, out ChecklistReviewStatusType? value, out string? raw)
        => ReviewStatuses.TryRead(element, out value, out raw);

    /// <summary>Escreve o tipo de pergunta como número (v3) ou string legada (v2).</summary>
    /// <param name="writer">Escritor JSON.</param>
    /// <param name="name">Nome da propriedade.</param>
    /// <param name="value">Valor do enum.</param>
    /// <param name="numeric"><c>true</c> para número.</param>
    public static void WriteQuestionType(Utf8JsonWriter writer, string name, ChecklistQuestionType value, bool numeric)
        => QuestionTypes.Write(writer, name, value, numeric);

    /// <summary>Escreve a origem como número (v3) ou string legada (v2).</summary>
    /// <param name="writer">Escritor JSON.</param>
    /// <param name="name">Nome da propriedade.</param>
    /// <param name="value">Valor do enum.</param>
    /// <param name="numeric"><c>true</c> para número.</param>
    public static void WriteOrigin(Utf8JsonWriter writer, string name, ChecklistItemOriginType value, bool numeric)
        => Origins.Write(writer, name, value, numeric);

    /// <summary>Escreve o par de papéis como número (v3) ou string legada (v2).</summary>
    /// <param name="writer">Escritor JSON.</param>
    /// <param name="name">Nome da propriedade.</param>
    /// <param name="value">Valor do enum.</param>
    /// <param name="numeric"><c>true</c> para número.</param>
    public static void WriteRolePair(Utf8JsonWriter writer, string name, ChecklistRolePairType value, bool numeric)
        => RolePairs.Write(writer, name, value, numeric);

    /// <summary>Escreve o papel de participante como número (v3) ou string legada (v2).</summary>
    /// <param name="writer">Escritor JSON.</param>
    /// <param name="name">Nome da propriedade.</param>
    /// <param name="value">Valor do enum.</param>
    /// <param name="numeric"><c>true</c> para número.</param>
    public static void WriteParticipantRole(Utf8JsonWriter writer, string name, ChecklistParticipantRoleType value, bool numeric)
        => ParticipantRoles.Write(writer, name, value, numeric);

    /// <summary>Escreve o nível de escala como número (v3) ou string legada (v2).</summary>
    /// <param name="writer">Escritor JSON.</param>
    /// <param name="name">Nome da propriedade.</param>
    /// <param name="value">Valor do enum.</param>
    /// <param name="numeric"><c>true</c> para número.</param>
    public static void WriteScale(Utf8JsonWriter writer, string name, ChecklistScaleLevelType value, bool numeric)
        => ScaleLevels.Write(writer, name, value, numeric);

    /// <summary>Escreve a recusa como número (v3) ou string legada (v2).</summary>
    /// <param name="writer">Escritor JSON.</param>
    /// <param name="name">Nome da propriedade.</param>
    /// <param name="value">Valor do enum.</param>
    /// <param name="numeric"><c>true</c> para número.</param>
    public static void WriteOptOut(Utf8JsonWriter writer, string name, ChecklistOptOutType value, bool numeric)
        => OptOuts.Write(writer, name, value, numeric);

    /// <summary>Escreve o status de revisão como número (v3) ou string legada (v2).</summary>
    /// <param name="writer">Escritor JSON.</param>
    /// <param name="name">Nome da propriedade.</param>
    /// <param name="value">Valor do enum.</param>
    /// <param name="numeric"><c>true</c> para número.</param>
    public static void WriteReviewStatus(Utf8JsonWriter writer, string name, ChecklistReviewStatusType value, bool numeric)
        => ReviewStatuses.Write(writer, name, value, numeric);

    /// <summary>Mapa bidirecional string legada, número e valor de um enum <c>byte</c>.</summary>
    /// <typeparam name="T">Tipo do enum.</typeparam>
    private sealed class EnumMap<T>
        where T : struct, Enum
    {
        /// <summary>Valor por string legada (ordinal).</summary>
        private readonly FrozenDictionary<string, T> _byLegacy;

        /// <summary>String legada por valor.</summary>
        private readonly FrozenDictionary<T, string> _toLegacy;

        /// <summary>Valor por número do fio.</summary>
        private readonly FrozenDictionary<int, T> _byNumber;

        /// <summary>Inicializa o mapa a partir dos pares valor/string legada.</summary>
        /// <param name="pairs">Pares do enum.</param>
        public EnumMap(params (T Value, string Legacy)[] pairs)
        {
            _byLegacy = pairs.ToFrozenDictionary(p => p.Legacy, p => p.Value, StringComparer.Ordinal);
            _toLegacy = pairs.ToFrozenDictionary(p => p.Value, p => p.Legacy);
            _byNumber = pairs.ToFrozenDictionary(p => ToNumber(p.Value), p => p.Value);
            LegacyIds = pairs.OrderBy(p => ToNumber(p.Value)).Select(p => p.Legacy).ToArray();
        }

        /// <summary>IDs legados em ordem numérica.</summary>
        public IReadOnlyList<string> LegacyIds { get; }

        /// <summary>Converte a string legada (ordinal) em valor.</summary>
        /// <param name="wire">String legada.</param>
        /// <param name="value">Valor mapeado.</param>
        public bool TryParseLegacy(string? wire, out T value)
        {
            if (wire is not null && _byLegacy.TryGetValue(wire, out value))
            {
                return true;
            }

            value = default;
            return false;
        }

        /// <summary>Converte o número do fio em valor, só se estiver no mapa.</summary>
        /// <param name="number">Número do fio.</param>
        /// <param name="value">Valor mapeado.</param>
        public bool TryMapNumber(int number, out T value)
        {
            if (_byNumber.TryGetValue(number, out value))
            {
                return true;
            }

            value = default;
            return false;
        }

        /// <summary>Devolve a string legada do valor.</summary>
        /// <param name="value">Valor do enum.</param>
        public string GetLegacy(T value) => _toLegacy[value];

        /// <summary>Leitor tolerante por <see cref="JsonValueKind"/>; não mapeado preserva o texto bruto.</summary>
        /// <param name="element">Elemento JSON.</param>
        /// <param name="value">Valor mapeado ou <c>null</c>.</param>
        /// <param name="raw">Texto bruto quando não mapeado.</param>
        public bool TryRead(JsonElement element, out T? value, out string? raw)
        {
            var mapped = false;
            T parsed = default;
            switch (element.ValueKind)
            {
                case JsonValueKind.String:
                    mapped = TryParseLegacy(element.GetString(), out parsed);
                    break;
                case JsonValueKind.Number:
                    mapped = element.TryGetInt32(out var number) && TryMapNumber(number, out parsed);
                    break;
                default:
                    break;
            }

            value = mapped ? parsed : null;
            raw = mapped ? null : element.GetRawText();
            return mapped;
        }

        /// <summary>Escreve o valor como número ou string legada.</summary>
        /// <param name="writer">Escritor JSON.</param>
        /// <param name="name">Nome da propriedade.</param>
        /// <param name="value">Valor do enum.</param>
        /// <param name="numeric"><c>true</c> para número.</param>
        public void Write(Utf8JsonWriter writer, string name, T value, bool numeric)
        {
            if (numeric)
            {
                writer.WriteNumber(name, ToNumber(value));
            }
            else
            {
                writer.WriteString(name, _toLegacy[value]);
            }
        }

        /// <summary>Número do fio de um valor do enum.</summary>
        /// <param name="value">Valor do enum.</param>
        private static int ToNumber(T value) => Convert.ToInt32(value, CultureInfo.InvariantCulture);
    }
}
