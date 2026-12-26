using System.Collections;
using System.Globalization;
using System.Resources;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Service.Localization;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using SmartCoreHub.Core.SDK.Infrastructure.DependencyInjection;

namespace KinkConsentManager.Core.Tests.Service.Localization;

[TestFixture]
public sealed class ContactMessagesParityTests
{
    [Test]
    public void ContactMessagesResx_ShouldHaveExactKeyParityAcrossAllThreeCultures()
    {
        // Cenário: Comparação das chaves de ContactMessages entre invariante (en-US), pt-BR e es-ES.
        // Objetivo: Garantir paridade exata de chaves e ausência de valores vazios.
        var assembly = typeof(KinkConsentManagerDbContext).Assembly;
        var manager = new ResourceManager(
            "KinkConsentManager.Core.Infrastructure.Localization.Resources.ContactMessages",
            assembly);

        var invariantKeys = ReadKeys(manager, CultureInfo.InvariantCulture);
        var ptKeys = ReadKeys(manager, new CultureInfo("pt-BR"));
        var esKeys = ReadKeys(manager, new CultureInfo("es-ES"));

        invariantKeys.Should().NotBeEmpty();
        ptKeys.Should().BeEquivalentTo(invariantKeys);
        esKeys.Should().BeEquivalentTo(invariantKeys);
    }

    [Test]
    public void ValidationMessageService_ShouldResolveContactKeysInAllThreeCultures()
    {
        // Cenário: Resolução da chave Contact.Accepted via IValidationMessageService nas 3 culturas.
        // Objetivo: Confirmar que o prefixo "Contact." está registrado no ValidationMessageService.
        var services = new ServiceCollection();
        services.AddSmartCoreHubFunctionalMessages(
            options =>
            {
                options.DefaultCulture = new CultureInfo("en-US");
                options.SupportedCultures =
                [
                    new CultureInfo("en-US"),
                    new CultureInfo("pt-BR"),
                    new CultureInfo("es-ES")
                ];
            },
            typeof(KinkConsentManagerDbContext).Assembly,
            "KinkConsentManager.Core.Infrastructure.Localization.Resources");
        services.AddScoped<IValidationMessageService, ValidationMessageService>();

        using var sp = services.BuildServiceProvider();
        var messageService = sp.GetRequiredService<IValidationMessageService>();

        messageService.GetMessage(ContactMessageKeys.Accepted, "fallback", new CultureInfo("en-US"))
            .Should().Be("We received your message.");
        messageService.GetMessage(ContactMessageKeys.Accepted, "fallback", new CultureInfo("pt-BR"))
            .Should().Be("Recebemos sua mensagem.");
        messageService.GetMessage(ContactMessageKeys.Accepted, "fallback", new CultureInfo("es-ES"))
            .Should().Be("Recibimos tu mensaje.");
    }

    private static List<string> ReadKeys(ResourceManager manager, CultureInfo culture)
    {
        using var resourceSet = manager.GetResourceSet(culture, createIfNotExists: true, tryParents: false);
        resourceSet.Should().NotBeNull();

        var keys = new List<string>();
        foreach (DictionaryEntry entry in resourceSet!)
        {
            var key = entry.Key?.ToString();
            key.Should().NotBeNullOrWhiteSpace();
            entry.Value?.ToString().Should().NotBeNullOrWhiteSpace($"key {key} in culture '{culture.Name}' must have a value");
            keys.Add(key!);
        }

        return keys;
    }
}
