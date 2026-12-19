using System.Globalization;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Service.Localization;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using SmartCoreHub.Core.SDK.Infrastructure.DependencyInjection;

namespace KinkConsentManager.Core.Tests.Service;

[TestFixture]
public sealed class ValidationMessageServiceTests
{
    private ServiceProvider _serviceProvider = null!;
    private IValidationMessageService _messageService = null!;
    private IErrorGetLocalizationService _errorLocalizationService = null!;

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
        services.AddScoped<IErrorGetLocalizationService>(sp =>
            (ValidationMessageService)sp.GetRequiredService<IValidationMessageService>());

        _serviceProvider = services.BuildServiceProvider();
        _messageService = _serviceProvider.GetRequiredService<IValidationMessageService>();
        _errorLocalizationService = _serviceProvider.GetRequiredService<IErrorGetLocalizationService>();
    }

    [TearDown]
    public void TearDown()
    {
        _serviceProvider.Dispose();
    }

    [Test]
    public void GetMessage_WhenUsingSdkValidationKeyInEnglishAndPortuguese_ShouldResolveAndInterpolatePlaceholders()
    {
        // Cenário: Resolução das chaves nativas SmartCoreHub.Core.SDK.Validation.* com placeholders {PropertyName}, {MinLength} e {MaxLength} em en-US e pt-BR.
        // Objetivo: Garantir integração real com IFunctionalMessageProvider e formatação distinta entre idiomas.
        var enCulture = new CultureInfo("en-US");
        var ptCulture = new CultureInfo("pt-BR");

        var requiredEn = _messageService.GetMessage(
            ValidationMessageKeys.RequiredField,
            "{PropertyName} is required.",
            enCulture,
            "Password");
        var requiredPt = _messageService.GetMessage(
            ValidationMessageKeys.RequiredField,
            "{PropertyName} is required.",
            ptCulture,
            "Password");

        var minEn = _messageService.GetMessage(
            ValidationMessageKeys.MinimumLength,
            "{PropertyName} must be at least {MinLength} characters.",
            enCulture,
            "Password",
            8);
        var minPt = _messageService.GetMessage(
            ValidationMessageKeys.MinimumLength,
            "{PropertyName} must be at least {MinLength} characters.",
            ptCulture,
            "Password",
            8);

        var maxEn = _messageService.GetMessage(
            ValidationMessageKeys.MaximumLength,
            "{PropertyName} must not exceed {MaxLength} characters.",
            enCulture,
            "Email",
            191);
        var maxPt = _messageService.GetMessage(
            ValidationMessageKeys.MaximumLength,
            "{PropertyName} must not exceed {MaxLength} characters.",
            ptCulture,
            "Email",
            191);

        requiredEn.Should().Contain("Password").And.NotBe(requiredPt);
        requiredPt.Should().Contain("Password");
        minEn.Should().Contain("Password").And.Contain("8").And.NotBe(minPt);
        minPt.Should().Contain("Password").And.Contain("8");
        maxEn.Should().Contain("Email").And.Contain("191").And.NotBe(maxPt);
        maxPt.Should().Contain("Email").And.Contain("191");
    }

    [TestCase(ValidationMessageKeys.PasswordNoWhitespace, "Password cannot contain whitespace.", "A senha não pode conter espaços em branco.")]
    [TestCase(ValidationMessageKeys.PasswordUppercaseRequired, "Password must contain at least one uppercase letter.", "A senha deve conter pelo menos uma letra maiúscula.")]
    [TestCase(ValidationMessageKeys.PasswordLowercaseRequired, "Password must contain at least one lowercase letter.", "A senha deve conter pelo menos uma letra minúscula.")]
    [TestCase(ValidationMessageKeys.PasswordDigitRequired, "Password must contain at least one number.", "A senha deve conter pelo menos um número.")]
    [TestCase(ValidationMessageKeys.PasswordSpecialCharRequired, "The password needs at least one symbol, such as ! @ # $ % & * or ?.", "A senha precisa de pelo menos um símbolo, como ! @ # $ % & * ou ?.")]
    [TestCase(ValidationMessageKeys.PasswordForbiddenSymbols, "The password cannot contain periods (.) or underscores (_).", "A senha não pode ter ponto (.) nem sublinhado (_).")]
    [TestCase(AuthenticationMessageKeys.InvalidCredentials, "Your username, email, or password is incorrect. Check them and try again.", "O login, o e-mail ou a senha estão incorretos. Confira e tente de novo.")]
    [TestCase(AuthenticationMessageKeys.RefreshTokenReused, "Refresh token reuse detected. All active sessions have been revoked.", "Reutilização de refresh token detectada. Todas as sessões ativas foram revogadas.")]
    [TestCase(ChecklistMessageKeys.ChecklistRetrieved, "Checklist retrieved successfully.", "Checklist recuperado com sucesso.")]
    [TestCase(ChecklistMessageKeys.ChecklistSaved, "Checklist saved online successfully.", "Checklist salvo on-line com sucesso.")]
    [TestCase(ChecklistMessageKeys.ChecklistDeleted, "Saved checklist removed successfully.", "Preenchimento salvo removido com sucesso.")]
    [TestCase(ChecklistMessageKeys.ChecklistNotFound, "No saved online checklist was found for this user.", "Nenhum checklist salvo on-line foi encontrado para esta conta.")]
    [TestCase(ChecklistMessageKeys.ChecklistVersionConflict, "A newer version of this checklist already exists online. Reload before saving.", "Já existe uma versão mais recente deste checklist salva on-line. Recarregue antes de salvar.")]
    [TestCase(ValidationMessageKeys.ChecklistInvalidJson, "AnswersJson must be a valid JSON object.", "As respostas devem estar em um objeto JSON válido.")]
    [TestCase(ValidationMessageKeys.ChecklistInvalidLanguage, "Supported languages are en-US, pt-BR, and es-ES.", "Os idiomas suportados são en-US, pt-BR e es-ES.")]
    [TestCase(ValidationMessageKeys.ChecklistPayloadTooLarge, "Checklist payload exceeds the maximum allowed size.", "O tamanho das respostas do checklist excede o limite permitido.")]
    public void GetMessage_WhenUsingProductKeys_ShouldResolveExactResxMessagesForBothCultures(
        string key,
        string expectedEn,
        string expectedPt)
    {
        // Cenário: Consulta de chaves de validação e autenticação específicas do produto em en-US e pt-BR.
        // Objetivo: Verificar leitura correta de ValidationMessages.resx e AuthMessages.resx em ambos os idiomas.
        var actualEn = _messageService.GetMessage(key, "fallback", new CultureInfo("en-US"));
        var actualPt = _messageService.GetMessage(key, "fallback", new CultureInfo("pt-BR"));

        actualEn.Should().Be(expectedEn);
        actualPt.Should().Be(expectedPt);
    }

    [Test]
    public void GetMessage_WhenKeyDoesNotExist_ShouldReturnFormattedFallbackSafely()
    {
        // Cenário: Chave inexistente solicitada com fallback contendo placeholders {PropertyName} e {MinLength}.
        // Objetivo: Garantir que o serviço nunca lance exceção e retorne o fallback devidamente interpolado.
        var result = _messageService.GetMessage(
            "Validation.Unknown.NonExistentKey",
            "{PropertyName} must be at least {MinLength} characters.",
            new CultureInfo("pt-BR"),
            "Login",
            3);

        result.Should().Be("Login must be at least 3 characters.");
    }

    [Test]
    public void GetMessage_WhenSdkKeyDoesNotExistInProvider_ShouldFallbackWithoutThrowing()
    {
        // Cenário: Chave iniciada com prefixo do SDK inexistente no IFunctionalMessageProvider.
        // Objetivo: Garantir captura controlada de FunctionalMessageMissingException com retorno do fallback.
        var result = _messageService.GetMessage(
            "SmartCoreHub.Core.SDK.Validation.DoesNotExist",
            "Fallback English message.",
            new CultureInfo("en-US"));

        result.Should().Be("Fallback English message.");
    }

    [Test]
    public async Task GetLocalizationAsync_ShouldResolveErrorCodeOrReturnFallbackWhenEmpty()
    {
        // Cenário: Uso de ValidationMessageService via IErrorGetLocalizationService para integração com FluentValidationErrorMappingHelper.
        // Objetivo: Validar retorno localizado para código válido e retorno do fallback quando errorCode for vazio.
        var originalCulture = CultureInfo.CurrentUICulture;
        try
        {
            CultureInfo.CurrentUICulture = new CultureInfo("pt-BR");

            var localized = await _errorLocalizationService.GetLocalizationAsync(
                ValidationMessageKeys.PasswordDigitRequired,
                "Default fallback");
            var emptyFallback = await _errorLocalizationService.GetLocalizationAsync(
                null,
                "Default fallback");

            localized.Should().Be("A senha deve conter pelo menos um número.");
            emptyFallback.Should().Be("Default fallback");
        }
        finally
        {
            CultureInfo.CurrentUICulture = originalCulture;
        }
    }

    [TestCase(AuthenticationMessageKeys.UserRegistered, "Cuenta registrada correctamente.")]
    [TestCase(AccountMessageKeys.PasswordChanged, "Contraseña cambiada. Tendrás que iniciar sesión de nuevo en todos los dispositivos, incluido este.")]
    [TestCase(AccountMessageKeys.Deleted, "Tu cuenta, tu perfil, tus checklists y tus enlaces se han eliminado. El registro de tu aceptación de los Términos se conserva como prueba.")]
    [TestCase(ChecklistMessageKeys.ChecklistNotFound, "No se encontró ningún checklist guardado en línea para esta cuenta.")]
    [TestCase(ValidationMessageKeys.PasswordDigitRequired, "La contraseña debe contener al menos un número.")]
    [TestCase(ValidationMessageKeys.ChecklistInvalidLanguage, "Los idiomas soportados son en-US, pt-BR y es-ES.")]
    public void GetMessage_WhenUsingSpanishCulture_ShouldResolveExactEsEsResxMessages(
        string key,
        string expectedEs)
    {
        var actualEs = _messageService.GetMessage(key, "fallback", new CultureInfo("es-ES"));
        actualEs.Should().Be(expectedEs);
    }

    [TestCase(AccountMessageKeys.PasswordChanged, "Password changed. You will need to sign in again on all devices, including this one.", "Senha alterada. Você precisará entrar de novo em todos os aparelhos, inclusive neste.")]
    [TestCase(AccountMessageKeys.CurrentPasswordInvalid, "The current password is incorrect.", "A senha atual está incorreta.")]
    [TestCase(AccountMessageKeys.Deleted, "Your account, profile, checklists, and links have been deleted. The record of your acceptance of the Terms is kept as proof.", "Sua conta, seu perfil, seus checklists e seus links foram apagados. O registro do seu aceite dos Termos continua guardado, como prova.")]
    [TestCase(AccountMessageKeys.DeleteConfirmationInvalid, "Type DELETE to confirm permanent account deletion.", "Digite DELETE para confirmar a exclusão definitiva da conta.")]
    public void GetMessage_WhenUsingAccountKeys_ShouldResolveEnglishAndPortuguese(
        string key,
        string expectedEn,
        string expectedPt)
    {
        _messageService.GetMessage(key, "fallback", new CultureInfo("en-US")).Should().Be(expectedEn);
        _messageService.GetMessage(key, "fallback", new CultureInfo("pt-BR")).Should().Be(expectedPt);
    }
}
