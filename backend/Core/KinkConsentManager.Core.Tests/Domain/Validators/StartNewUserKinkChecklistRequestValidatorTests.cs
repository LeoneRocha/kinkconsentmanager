using System.Globalization;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Validators.Checklists;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Service.Localization;
using KinkConsentManager.Core.Tests.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Infrastructure.DependencyInjection;

namespace KinkConsentManager.Core.Tests.Domain.Validators;

[TestFixture]
public sealed class StartNewUserKinkChecklistRequestValidatorTests
{
    private ServiceProvider _serviceProvider = null!;
    private StartNewUserKinkChecklistRequestValidator _validator = null!;

    [SetUp]
    public void SetUp()
    {
        var services = new ServiceCollection();
        services.AddSmartCoreHubFunctionalMessages(
            options =>
            {
                options.DefaultCulture = new CultureInfo("en-US");
                options.SupportedCultures = new List<CultureInfo>
                {
                    new("en-US"),
                    new("pt-BR"),
                    new("es-ES")
                };
            },
            typeof(KinkConsentManagerDbContext).Assembly,
            "KinkConsentManager.Core.Infrastructure.Localization.Resources");
        services.AddScoped<IValidationMessageService, ValidationMessageService>();

        _serviceProvider = services.BuildServiceProvider();
        var messages = _serviceProvider.GetRequiredService<IValidationMessageService>();
        _validator = new StartNewUserKinkChecklistRequestValidator(messages, ChecklistCatalogTestFactory.Create());
    }

    [TearDown]
    public void TearDown()
    {
        _serviceProvider.Dispose();
    }

    [TestCase(null, null)]
    [TestCase("", "")]
    [TestCase("  ", "  ")]
    [TestCase("2.0", "pt-BR")]
    [TestCase("1.0.0", "en-US")]
    [TestCase("1.1.0", "es-ES")]
    public async Task ValidateAsync_WhenFieldsAreEmptyOrValid_ShouldSucceed(string? schemaVersion, string? language)
    {
        // Cenário: Request com campos opcionais nulos, vazios ou válidos.
        // Objetivo: Aceitar, pois o serviço aplica os padrões quando vazio.
        var result = await _validator.ValidateAsync(new StartNewUserKinkChecklistRequestDto(schemaVersion, language));

        result.IsValid.Should().BeTrue();
    }

    [Test]
    public async Task ValidateAsync_WhenVersionTypeIsExplicitMinimal_ShouldSucceed()
    {
        // Cenário: versionType 0 (Minimal) explícito, que tem catálogo registrado.
        // Objetivo: O 0 é um valor válido, nunca tratado como ausente.
        var result = await _validator.ValidateAsync(new StartNewUserKinkChecklistRequestDto(VersionType: ChecklistVersionType.Minimal));

        result.IsValid.Should().BeTrue();
    }

    [Test]
    public async Task ValidateAsync_WhenVersionTypeIsComplete_ShouldPass()
    {
        // Cenário: versionType 1 (Complete), que agora tem catálogo embutido.
        // Objetivo: Aceitar a edição Completa na validação do start-new.
        var result = await _validator.ValidateAsync(new StartNewUserKinkChecklistRequestDto(VersionType: ChecklistVersionType.Complete));

        result.IsValid.Should().BeTrue();
    }

    [TestCase(ChecklistVersionType.UserCustom)]
    [TestCase(ChecklistVersionType.TemplateCustom)]
    [TestCase((ChecklistVersionType)99)]
    public async Task ValidateAsync_WhenVersionTypeHasNoCatalog_ShouldFailWithInvalidKey(ChecklistVersionType versionType)
    {
        // Cenário: Edições sem catálogo embutido (UserCustom 2 e TemplateCustom 3) ou valor fora do enum (99).
        // Objetivo: Rejeitar com a chave Validation.Checklist.VersionType.Invalid.
        var result = await _validator.ValidateAsync(new StartNewUserKinkChecklistRequestDto(VersionType: versionType));

        result.IsValid.Should().BeFalse();
        result.Errors.Should().ContainSingle(e => e.PropertyName == "VersionType" && e.ErrorCode.EndsWith("VersionTypeInvalid"));
    }

    [TestCase("en-US", "Invalid checklist version.")]
    [TestCase("pt-BR", "Versão do checklist inválida.")]
    [TestCase("es-ES", "Versión del checklist no válida.")]
    public void GetMessage_WhenVersionTypeKeysAreResolved_ShouldBeTranslatedInAllCultures(string culture, string expectedInvalid)
    {
        // Cenário: Chaves Validation.Checklist.VersionType.Invalid e .Downgrade nas três culturas.
        // Objetivo: Garantir que as duas chaves existem e estão traduzidas nos três .resx.
        var messages = _serviceProvider.GetRequiredService<IValidationMessageService>();
        var previous = CultureInfo.CurrentUICulture;
        try
        {
            CultureInfo.CurrentUICulture = new CultureInfo(culture);

            var invalid = messages.GetMessage(ValidationMessageKeys.ChecklistVersionTypeInvalid, "fallback");
            var downgrade = messages.GetMessage(ValidationMessageKeys.ChecklistVersionTypeDowngrade, "fallback");

            using (Assert.EnterMultipleScope())
            {
                invalid.Should().Be(expectedInvalid);
                downgrade.Should().NotBe("fallback").And.NotBeEmpty();
            }
        }
        finally
        {
            CultureInfo.CurrentUICulture = previous;
        }
    }

    [Test]
    public async Task ValidateAsync_WhenSchemaVersionIsUnsupported_ShouldFail()
    {
        // Cenário: Versão com formato válido, porém ausente do catálogo.
        // Objetivo: Rejeitar com o erro de schema não suportado.
        var result = await _validator.ValidateAsync(new StartNewUserKinkChecklistRequestDto("9.9"));

        result.IsValid.Should().BeFalse();
        result.Errors.Should().ContainSingle(e => e.PropertyName == "SchemaVersion" && e.ErrorCode.EndsWith("SchemaVersionUnsupported"));
    }

    [Test]
    public async Task ValidateAsync_WhenSchemaVersionHasInvalidFormat_ShouldFail()
    {
        // Cenário: Versão fora do padrão major.minor[.patch].
        // Objetivo: Rejeitar por formato inválido.
        var result = await _validator.ValidateAsync(new StartNewUserKinkChecklistRequestDto("abc"));

        result.Errors.Should().ContainSingle(e => e.ErrorCode.EndsWith("SchemaVersionFormat"));
    }

    [Test]
    public async Task ValidateAsync_WhenSchemaVersionExceedsLimit_ShouldFailOnlyOnLength()
    {
        // Cenário: Versão com 21 caracteres.
        // Objetivo: Rejeitar pelo limite de 20 sem acumular erros de formato.
        var result = await _validator.ValidateAsync(new StartNewUserKinkChecklistRequestDto(new string('1', 21)));

        result.Errors.Should().ContainSingle(e => e.ErrorCode.EndsWith("SchemaVersionMax"));
    }

    [Test]
    public async Task ValidateAsync_WhenLanguageIsUnsupported_ShouldFail()
    {
        // Cenário: Idioma fora de pt-BR, en-US e es-ES.
        // Objetivo: Rejeitar com o erro de idioma.
        var result = await _validator.ValidateAsync(new StartNewUserKinkChecklistRequestDto(null, "fr-FR"));

        result.Errors.Should().ContainSingle(e => e.PropertyName == "Language" && e.ErrorCode.EndsWith("LanguageUnsupported"));
    }
}
