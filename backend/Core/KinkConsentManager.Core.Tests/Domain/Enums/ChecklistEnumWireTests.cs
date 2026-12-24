using System.Globalization;
using System.Text.Json;
using KinkConsentManager.Core.Domain.Enums;
using NUnit.Framework;

namespace KinkConsentManager.Core.Tests.Domain.Enums;

[TestFixture]
public sealed class ChecklistEnumWireTests
{
    /// <summary>Um caso por enumerador, com os valores congelados escritos à mão (não derivados do enum).</summary>
    private static IEnumerable<TestCaseData> Cases()
    {
        yield return Case(new WireCase<ChecklistQuestionType>(
            "QuestionType",
            [(0, "single_choice"), (1, "multiple_choice"), (2, "restricted_text"), (3, "scale_matrix")],
            ChecklistEnumWire.TryParse,
            ChecklistEnumWire.TryFromNumber,
            ChecklistEnumWire.ToLegacy,
            ChecklistEnumWire.TryReadQuestionType,
            ChecklistEnumWire.WriteQuestionType));
        yield return Case(new WireCase<ChecklistItemOriginType>(
            "ItemOrigin",
            [(0, "base"), (1, "custom")],
            ChecklistEnumWire.TryParse,
            ChecklistEnumWire.TryFromNumber,
            ChecklistEnumWire.ToLegacy,
            ChecklistEnumWire.TryReadOrigin,
            ChecklistEnumWire.WriteOrigin));
        yield return Case(new WireCase<ChecklistRolePairType>(
            "RolePair",
            [(0, "general"), (1, "giving_receiving"), (2, "dominant_submissive"), (3, "self_partner")],
            ChecklistEnumWire.TryParse,
            ChecklistEnumWire.TryFromNumber,
            ChecklistEnumWire.ToLegacy,
            ChecklistEnumWire.TryReadRolePair,
            ChecklistEnumWire.WriteRolePair));
        yield return Case(new WireCase<ChecklistParticipantRoleType>(
            "ParticipantRole",
            [
                (0, "top"), (1, "bottom"), (2, "switch"), (3, "dominant"), (4, "submissive"), (5, "sadist"),
                (6, "masochist"), (7, "fetishist"), (8, "rigger"), (9, "bunny"), (10, "other")
            ],
            ChecklistEnumWire.TryParse,
            ChecklistEnumWire.TryFromNumber,
            ChecklistEnumWire.ToLegacy,
            ChecklistEnumWire.TryReadParticipantRole,
            ChecklistEnumWire.WriteParticipantRole));
        yield return Case(new WireCase<ChecklistScaleLevelType>(
            "ScaleLevel",
            [(0, "not_applicable"), (1, "hard_limit"), (2, "soft_limit"), (3, "curious"), (4, "enjoy"), (5, "favorite")],
            ChecklistEnumWire.TryParse,
            ChecklistEnumWire.TryFromNumber,
            ChecklistEnumWire.ToLegacy,
            ChecklistEnumWire.TryReadScale,
            ChecklistEnumWire.WriteScale));
        yield return Case(new WireCase<ChecklistReviewStatusType>(
            "ReviewStatus",
            [(0, "prefilled"), (1, "reviewed")],
            ChecklistEnumWire.TryParse,
            ChecklistEnumWire.TryFromNumber,
            ChecklistEnumWire.ToLegacy,
            ChecklistEnumWire.TryReadReviewStatus,
            ChecklistEnumWire.WriteReviewStatus));
        yield return Case(new WireCase<ChecklistOptOutType>(
            "OptOut",
            [(0, "not_applicable"), (1, "prefer_not_to_answer")],
            ChecklistEnumWire.TryParse,
            ChecklistEnumWire.TryFromNumber,
            ChecklistEnumWire.ToLegacy,
            ChecklistEnumWire.TryReadOptOut,
            ChecklistEnumWire.WriteOptOut));
    }

    [TestCaseSource(nameof(Cases))]
    public void AllMembers_ShouldRoundTripBetweenLegacyStringAndNumber(IWireCase wire)
    {
        // Cenário: Todos os membros de cada enum, com valores congelados escritos à mão.
        // Objetivo: Garantir ida e volta string legada, número e enum, incluindo o valor 0.
        foreach (var (number, legacy) in wire.Members)
        {
            using (Assert.EnterMultipleScope())
            {
                wire.TryParse(legacy, out var parsed).Should().BeTrue($"{wire.Name} {legacy}");
                parsed.Should().Be(number);
                wire.TryFromNumber(number, out var fromNumber).Should().BeTrue($"{wire.Name} {number}");
                fromNumber.Should().Be(number);
                wire.ToLegacy(number).Should().Be(legacy);
            }
        }
    }

    [TestCaseSource(nameof(Cases))]
    public void TryRead_WhenStringOrNumberMapped_ShouldReturnValueWithoutRaw(IWireCase wire)
    {
        // Cenário: Cada membro lido como string legada (v2) e como número (v3).
        // Objetivo: Garantir o mesmo enum nos dois formatos, sem bruto, e o valor 0 mapeado (não nulo).
        foreach (var (number, legacy) in wire.Members)
        {
            using var asString = JsonDocument.Parse($"\"{legacy}\"");
            using var asNumber = JsonDocument.Parse(number.ToString(CultureInfo.InvariantCulture));

            var okString = wire.TryRead(asString.RootElement, out var fromString, out var rawString);
            var okNumber = wire.TryRead(asNumber.RootElement, out var fromNumber, out var rawNumber);

            using (Assert.EnterMultipleScope())
            {
                okString.Should().BeTrue();
                okNumber.Should().BeTrue();
                fromString.Should().Be(number);
                fromNumber.Should().Be(number);
                rawString.Should().BeNull();
                rawNumber.Should().BeNull();
            }
        }
    }

    [TestCaseSource(nameof(Cases))]
    public void Write_ShouldEmitNumberOrLegacyStringPerFormat(IWireCase wire)
    {
        // Cenário: Cada membro escrito em modo numérico (v3) e em modo string (v2).
        // Objetivo: Garantir o JSON esperado, inclusive o número 0.
        foreach (var (number, legacy) in wire.Members)
        {
            using (Assert.EnterMultipleScope())
            {
                wire.WriteJson(number, numeric: true).Should().Be($"{{\"v\":{number}}}");
                wire.WriteJson(number, numeric: false).Should().Be($"{{\"v\":\"{legacy}\"}}");
            }
        }
    }

    [TestCaseSource(nameof(Cases))]
    public void TryRead_WhenNumberIsOutOfMap_ShouldReturnUnmappedWithRaw(IWireCase wire)
    {
        // Cenário: Números 99, -1 e 1.5 (fora do mapa ou fracionário).
        // Objetivo: Garantir não mapeado, valor nulo e bruto igual ao texto original.
        foreach (var text in new[] { "99", "-1", "1.5" })
        {
            using var document = JsonDocument.Parse(text);

            var mapped = wire.TryRead(document.RootElement, out var value, out var raw);

            using (Assert.EnterMultipleScope())
            {
                mapped.Should().BeFalse($"{wire.Name} {text}");
                value.Should().BeNull();
                raw.Should().Be(text);
            }
        }
    }

    [TestCaseSource(nameof(Cases))]
    public void TryRead_WhenStringIsUnknownOrDifferentCase_ShouldReturnUnmappedWithRaw(IWireCase wire)
    {
        // Cenário: String desconhecida e string legada com caixa diferente.
        // Objetivo: Garantir comparação ordinal e bruto preservado com as aspas.
        var legacy = wire.Members[0].Legacy;
        foreach (var text in new[] { "\"bogus\"", $"\"{legacy.ToUpperInvariant()}\"", "\"\"" })
        {
            using var document = JsonDocument.Parse(text);

            var mapped = wire.TryRead(document.RootElement, out var value, out var raw);

            using (Assert.EnterMultipleScope())
            {
                mapped.Should().BeFalse(text);
                value.Should().BeNull();
                raw.Should().Be(text);
            }
        }
    }

    [TestCaseSource(nameof(Cases))]
    public void TryRead_WhenUnexpectedJsonType_ShouldReturnUnmappedWithRaw(IWireCase wire)
    {
        // Cenário: true, objeto, array e null JSON.
        // Objetivo: Garantir não mapeado com o bruto preservado.
        foreach (var text in new[] { "true", "{\"a\":1}", "[1]", "null" })
        {
            using var document = JsonDocument.Parse(text);

            var mapped = wire.TryRead(document.RootElement, out var value, out var raw);

            using (Assert.EnterMultipleScope())
            {
                mapped.Should().BeFalse(text);
                value.Should().BeNull();
                raw.Should().Be(text);
            }
        }
    }

    [TestCaseSource(nameof(Cases))]
    public void TryParseAndTryFromNumber_WhenOutOfMap_ShouldFail(IWireCase wire)
    {
        // Cenário: null, vazio, string desconhecida e números fora do mapa.
        // Objetivo: Garantir falha sem lançar exceção.
        using (Assert.EnterMultipleScope())
        {
            wire.TryParse(null, out _).Should().BeFalse();
            wire.TryParse(string.Empty, out _).Should().BeFalse();
            wire.TryParse("bogus", out _).Should().BeFalse();
            wire.TryFromNumber(99, out _).Should().BeFalse();
            wire.TryFromNumber(-1, out _).Should().BeFalse();
        }
    }

    [Test]
    public void ParticipantRoleLegacyIds_ShouldListAllRolesInNumericOrder()
    {
        // Cenário: Lista pública dos IDs legados de papéis.
        // Objetivo: Garantir os 11 papéis na ordem numérica congelada.
        ChecklistEnumWire.ParticipantRoleLegacyIds.Should().Equal(
            "top", "bottom", "switch", "dominant", "submissive", "sadist", "masochist", "fetishist", "rigger", "bunny", "other");
    }

    private static TestCaseData Case(IWireCase wire) => new TestCaseData(wire).SetArgDisplayNames(wire.Name);

    /// <summary>Abstração não genérica de um enumerador do fio para os testes parametrizados.</summary>
    public interface IWireCase
    {
        string Name { get; }

        IReadOnlyList<(int Number, string Legacy)> Members { get; }

        bool TryParse(string? wire, out int number);

        bool TryFromNumber(int number, out int result);

        string ToLegacy(int number);

        bool TryRead(JsonElement element, out int? number, out string? raw);

        string WriteJson(int number, bool numeric);
    }

    private delegate bool TryParseFn<T>(string? wire, out T value);

    private delegate bool TryFromNumberFn<T>(int number, out T value);

    private delegate bool TryReadFn<T>(JsonElement element, out T? value, out string? raw)
        where T : struct;

    private delegate void WriteFn<T>(Utf8JsonWriter writer, string name, T value, bool numeric);

    private sealed class WireCase<T> : IWireCase
        where T : struct, Enum
    {
        private readonly TryParseFn<T> _tryParse;
        private readonly TryFromNumberFn<T> _tryFromNumber;
        private readonly Func<T, string> _toLegacy;
        private readonly TryReadFn<T> _tryRead;
        private readonly WriteFn<T> _write;

        public WireCase(
            string name,
            (int Number, string Legacy)[] members,
            TryParseFn<T> tryParse,
            TryFromNumberFn<T> tryFromNumber,
            Func<T, string> toLegacy,
            TryReadFn<T> tryRead,
            WriteFn<T> write)
        {
            Name = name;
            Members = members;
            _tryParse = tryParse;
            _tryFromNumber = tryFromNumber;
            _toLegacy = toLegacy;
            _tryRead = tryRead;
            _write = write;
        }

        public string Name { get; }

        public IReadOnlyList<(int Number, string Legacy)> Members { get; }

        public bool TryParse(string? wire, out int number)
        {
            var ok = _tryParse(wire, out var value);
            number = ok ? ToInt(value) : -1;
            return ok;
        }

        public bool TryFromNumber(int number, out int result)
        {
            var ok = _tryFromNumber(number, out var value);
            result = ok ? ToInt(value) : -1;
            return ok;
        }

        public string ToLegacy(int number) => _toLegacy(ToEnum(number));

        public bool TryRead(JsonElement element, out int? number, out string? raw)
        {
            var ok = _tryRead(element, out var value, out raw);
            number = value.HasValue ? ToInt(value.Value) : null;
            return ok;
        }

        public string WriteJson(int number, bool numeric)
        {
            using var stream = new MemoryStream();
            using (var writer = new Utf8JsonWriter(stream))
            {
                writer.WriteStartObject();
                _write(writer, "v", ToEnum(number), numeric);
                writer.WriteEndObject();
            }

            return System.Text.Encoding.UTF8.GetString(stream.ToArray());
        }

        private static int ToInt(T value) => Convert.ToInt32(value, CultureInfo.InvariantCulture);

        private static T ToEnum(int number) => (T)Enum.ToObject(typeof(T), number);
    }
}
