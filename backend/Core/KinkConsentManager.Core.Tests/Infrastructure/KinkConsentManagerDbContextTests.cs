using System.Collections;
using System.Globalization;
using System.Reflection;
using System.Resources;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using NUnit.Framework;

namespace KinkConsentManager.Core.Tests.Infrastructure;

[TestFixture]
public sealed class KinkConsentManagerDbContextTests
{
    private static KinkConsentManagerDbContext CreateInMemoryContext()
    {
        var options = new DbContextOptionsBuilder<KinkConsentManagerDbContext>()
            .UseInMemoryDatabase($"DbContextModelTests_{Guid.NewGuid():N}")
            .Options;

        return new KinkConsentManagerDbContext(options);
    }

    [Test]
    public void Model_ShouldConfigureDefaultSchemaAsKinkConsent()
    {
        // Cenário: Construção do modelo EF Core do KinkConsentManagerDbContext em InMemory.
        // Objetivo: Validar que o schema padrão do modelo seja exatamente "kink_consent".
        using var context = CreateInMemoryContext();

        KinkConsentManagerDbContext.DefaultSchema.Should().Be("kink_consent");
        context.Model.GetDefaultSchema().Should().Be("kink_consent");
    }

    [TestCase(typeof(UserKink), "UserKinks")]
    [TestCase(typeof(UserKinkRefreshToken), "UserKinkRefreshTokens")]
    [TestCase(typeof(UserKinkCheclist), "UserKinkCheclists")]
    public void Model_ShouldMapAllEntitiesToKinkConsentSchema(Type entityClrType, string expectedTableName)
    {
        // Cenário: Inspeção dos metadados de tabela e schema para cada entidade do domínio.
        // Objetivo: Garantir que UserKink, UserKinkRefreshToken e UserKinkCheclist estejam no schema "kink_consent".
        using var context = CreateInMemoryContext();

        var entityType = context.Model.FindEntityType(entityClrType);

        entityType.Should().NotBeNull();
        entityType!.GetSchema().Should().Be("kink_consent");
        entityType.GetTableName().Should().Be(expectedTableName);
    }

    [Test]
    public void Model_ShouldConfigureAllRequiredUniqueIndexes()
    {
        // Cenário: Inspeção dos índices configurados nas entidades UserKink, UserKinkRefreshToken e UserKinkCheclist.
        // Objetivo: Garantir unicidade para EmailHash (LGPD), EmailHashPeppered, LoginBlindIndex, TokenHash e um current por UserKinkId.
        using var context = CreateInMemoryContext();

        var userKinkEntity = context.Model.FindEntityType(typeof(UserKink))!;
        var refreshTokenEntity = context.Model.FindEntityType(typeof(UserKinkRefreshToken))!;
        var checklistEntity = context.Model.FindEntityType(typeof(UserKinkCheclist))!;

        userKinkEntity.FindProperty("Email").Should().BeNull();
        userKinkEntity.FindProperty("Name").Should().BeNull();
        userKinkEntity.FindProperty("Login").Should().BeNull();
        userKinkEntity.FindProperty("NormalizedLogin").Should().BeNull();
        HasUniqueIndexOn(userKinkEntity, nameof(UserKink.EmailHash)).Should().BeTrue();
        HasUniqueIndexOn(userKinkEntity, nameof(UserKink.EmailHashPeppered)).Should().BeTrue();
        HasUniqueIndexOn(userKinkEntity, nameof(UserKink.LoginBlindIndex)).Should().BeTrue();
        HasUniqueIndexOn(refreshTokenEntity, nameof(UserKinkRefreshToken.TokenHash)).Should().BeTrue();
        HasUniqueIndexOn(checklistEntity, nameof(UserKinkCheclist.UserKinkId)).Should().BeTrue();
        checklistEntity.FindProperty(nameof(UserKinkCheclist.IsCurrent)).Should().NotBeNull();
        checklistEntity.FindProperty(nameof(UserKinkCheclist.AnswersJsonProtected)).Should().NotBeNull();
        checklistEntity.FindProperty("AnswersJson").Should().BeNull();
        var currentIndex = checklistEntity.GetIndexes()
            .Single(i => i.GetDatabaseName() == "IX_UserKinkCheclists_UserKinkId_Current");
        currentIndex.IsUnique.Should().BeTrue();
        currentIndex.GetFilter().Should().Contain("IsCurrent");
    }

    [Test]
    public void Model_ShouldUseProtectedColumnsAcrossWaves1To4()
    {
        using var context = CreateInMemoryContext();

        var extEntity = context.Model.FindEntityType(typeof(UserKinkExternalLogin))!;
        extEntity.FindProperty("ProviderSubject").Should().BeNull();
        HasUniqueIndexOn(extEntity, nameof(UserKinkExternalLogin.Provider), nameof(UserKinkExternalLogin.ProviderSubjectHash)).Should().BeTrue();

        var profileEntity = context.Model.FindEntityType(typeof(UserKinkProfile))!;
        profileEntity.FindProperty("DisplayName").Should().BeNull();
        profileEntity.FindProperty("Metadata").Should().BeNull();
        profileEntity.FindProperty(nameof(UserKinkProfile.MetadataProtected)).Should().NotBeNull();
    }

    [Test]
    public void LocalizationResources_ValidationMessages_ShouldHaveFullParityWithValidationMessageKeys()
    {
        // Cenário: Comparação entre ValidationMessageKeys (chaves do produto sem prefixo do SDK) e os recursos ValidationMessages.resx / ValidationMessages.pt-BR.resx.
        // Objetivo: Garantir paridade de 100% entre os dois arquivos .resx e cobertura total das chaves de produto.
        var manager = new ResourceManager(
            "KinkConsentManager.Core.Infrastructure.Localization.Resources.ValidationMessages",
            typeof(KinkConsentManagerDbContext).Assembly);

        var enKeys = ReadResourceDictionary(manager, CultureInfo.InvariantCulture, tryParents: false);

        var expectedProductKeys = GetPublicConstantValues(typeof(ValidationMessageKeys))
            .Where(k => !k.StartsWith("SmartCoreHub.Core.SDK.", StringComparison.Ordinal))
            .ToArray();

        enKeys.Keys.Should().BeEquivalentTo(expectedProductKeys);
        enKeys.Values.Should().OnlyContain(v => !string.IsNullOrWhiteSpace(v));
        AssertSatelliteResourceParity(manager, enKeys.Keys);
    }

    [Test]
    public void LocalizationResources_AuthMessages_ShouldHaveFullParityWithAuthenticationMessageKeys()
    {
        // Cenário: Comparação entre AuthenticationMessageKeys e os recursos AuthMessages.resx / AuthMessages.pt-BR.resx.
        // Objetivo: Garantir paridade de 100% entre os dois arquivos .resx e cobertura total de todas as chaves de autenticação.
        var manager = new ResourceManager(
            "KinkConsentManager.Core.Infrastructure.Localization.Resources.AuthMessages",
            typeof(KinkConsentManagerDbContext).Assembly);

        var enKeys = ReadResourceDictionary(manager, CultureInfo.InvariantCulture, tryParents: false);

        var expectedAuthKeys = GetPublicConstantValues(typeof(AuthenticationMessageKeys));

        enKeys.Keys.Should().BeEquivalentTo(expectedAuthKeys);
        enKeys.Values.Should().OnlyContain(v => !string.IsNullOrWhiteSpace(v));
        AssertSatelliteResourceParity(manager, enKeys.Keys);
    }

    [Test]
    public void LocalizationResources_ChecklistMessages_ShouldHaveFullParityWithChecklistMessageKeys()
    {
        // Cenário: Comparação entre ChecklistMessageKeys e os recursos ChecklistMessages.resx / ChecklistMessages.pt-BR.resx.
        // Objetivo: Garantir paridade de 100% entre os dois arquivos .resx e cobertura total de todas as chaves do checklist on-line.
        var manager = new ResourceManager(
            "KinkConsentManager.Core.Infrastructure.Localization.Resources.ChecklistMessages",
            typeof(KinkConsentManagerDbContext).Assembly);

        var enKeys = ReadResourceDictionary(manager, CultureInfo.InvariantCulture, tryParents: false);

        var expectedChecklistKeys = GetPublicConstantValues(typeof(ChecklistMessageKeys));

        enKeys.Keys.Should().BeEquivalentTo(expectedChecklistKeys);
        enKeys.Values.Should().OnlyContain(v => !string.IsNullOrWhiteSpace(v));
        AssertSatelliteResourceParity(manager, enKeys.Keys);
    }

    private static readonly string[] SatelliteCultures =
    [
        "pt-BR",
        "es-ES"
    ];

    private static void AssertSatelliteResourceParity(ResourceManager manager, IEnumerable<string> expectedKeys)
    {
        foreach (var cultureName in SatelliteCultures)
        {
            var keys = ReadResourceDictionary(manager, CultureInfo.GetCultureInfo(cultureName), tryParents: false);
            keys.Keys.Should().BeEquivalentTo(expectedKeys, $"culture '{cultureName}' must match the invariant resource keys");
            keys.Values.Should().OnlyContain(v => !string.IsNullOrWhiteSpace(v));
        }
    }

    private static bool HasUniqueIndexOn(Microsoft.EntityFrameworkCore.Metadata.IEntityType entityType, params string[] propertyNames)
    {
        return entityType.GetIndexes()
            .Any(i => i.IsUnique
                      && i.Properties.Count == propertyNames.Length
                      && i.Properties.Select(p => p.Name).SequenceEqual(propertyNames));
    }

    private static string[] GetPublicConstantValues(Type type)
    {
        return type.GetFields(BindingFlags.Public | BindingFlags.Static | BindingFlags.FlattenHierarchy)
            .Where(f => f.IsLiteral && !f.IsInitOnly && f.FieldType == typeof(string))
            .Select(f => (string)f.GetRawConstantValue()!)
            .ToArray();
    }

    private static Dictionary<string, string> ReadResourceDictionary(
        ResourceManager manager,
        CultureInfo culture,
        bool tryParents)
    {
        using var resourceSet = manager.GetResourceSet(culture, createIfNotExists: true, tryParents: tryParents);
        resourceSet.Should().NotBeNull($"resource set for culture '{culture.Name}' should exist");

        var entries = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (DictionaryEntry entry in resourceSet!)
        {
            entries[(string)entry.Key] = entry.Value?.ToString() ?? string.Empty;
        }

        return entries;
    }
}
