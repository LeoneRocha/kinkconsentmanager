using System.Globalization;
using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Domain.Options;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using KinkConsentManager.Core.Domain.Validators.Account;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Service.Localization;
using KinkConsentManager.Core.Service.Mappings;
using KinkConsentManager.Core.Service.Services;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Infrastructure.DependencyInjection;
using SmartCoreHub.Core.SDK.Infrastructure.Helpers.Security;

namespace KinkConsentManager.Core.Tests.Service;

[TestFixture]
public sealed class AccountServiceTests
{
    private ServiceProvider _serviceProvider = null!;
    private Mock<IUserKinkRepository> _userRepositoryMock = null!;
    private Mock<IUserKinkAcceptedTermRepository> _acceptedTermRepositoryMock = null!;
    private Mock<IUserKinkRefreshTokenRepository> _refreshTokenRepositoryMock = null!;
    private Mock<ISharedChecklistCacheService> _shareCacheMock = null!;
    private Mock<IAppLogger> _loggerMock = null!;
    private Mock<ITermsDocumentService> _termsDocumentsMock = null!;
    private Mock<IExternalIdentityService> _externalIdentityMock = null!;
    private Mock<IUserKinkExternalLoginRepository> _externalLoginRepositoryMock = null!;
    private Mock<IUserIdentityProtectionService> _identityProtectionMock = null!;
    private AccountService _sut = null!;

    [SetUp]
    public void SetUp()
    {
        _userRepositoryMock = new Mock<IUserKinkRepository>();
        _acceptedTermRepositoryMock = new Mock<IUserKinkAcceptedTermRepository>();
        _refreshTokenRepositoryMock = new Mock<IUserKinkRefreshTokenRepository>();
        _shareCacheMock = new Mock<ISharedChecklistCacheService>();
        _loggerMock = new Mock<IAppLogger>();
        _termsDocumentsMock = new Mock<ITermsDocumentService>();

        var services = new ServiceCollection();
        services.AddLogging();
        services.AddKinkConsentManagerMapper();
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
        services.AddScoped<IErrorGetLocalizationService>(sp =>
            (ValidationMessageService)sp.GetRequiredService<IValidationMessageService>());
        services.AddValidatorsFromAssemblyContaining<ChangePasswordRequestValidator>();

        _serviceProvider = services.BuildServiceProvider();

        var persistence = new AccountPersistenceDependencies(
            _userRepositoryMock.Object,
            _refreshTokenRepositoryMock.Object,
            _shareCacheMock.Object,
            _acceptedTermRepositoryMock.Object,
            _serviceProvider.GetRequiredService<ISmartCoreHubMapper>(),
            Options.Create(new TermsOfUseOptions()),
            _termsDocumentsMock.Object);
        var validation = new AccountValidationDependencies(
            _serviceProvider.GetRequiredService<IValidator<ChangePasswordRequestDto>>(),
            _serviceProvider.GetRequiredService<IValidator<DeleteAccountRequestDto>>(),
            _serviceProvider.GetRequiredService<IValidationMessageService>(),
            _serviceProvider.GetRequiredService<IErrorGetLocalizationService>(),
            _serviceProvider.GetRequiredService<IValidator<AcceptTermsRequestDto>>());

        _externalIdentityMock = new Mock<IExternalIdentityService>();
        _externalLoginRepositoryMock = new Mock<IUserKinkExternalLoginRepository>();
        _identityProtectionMock = new Mock<IUserIdentityProtectionService>();
        _identityProtectionMock
            .Setup(s => s.ExternalSubjectMatches(It.IsAny<UserKinkExternalLogin>(), It.IsAny<string>()))
            .Returns((UserKinkExternalLogin link, string sub) =>
                string.Equals(link.ProviderSubjectHash, sub, StringComparison.Ordinal));
        var externalIdentity = new AccountExternalIdentityDependencies(
            _externalIdentityMock.Object,
            _externalLoginRepositoryMock.Object,
            _identityProtectionMock.Object);

        _sut = new AccountService(persistence, validation, externalIdentity, _loggerMock.Object);
    }

    [TearDown]
    public void TearDown() => _serviceProvider.Dispose();

    [Test]
    public async Task ChangePasswordAsync_WhenCurrentPasswordMatches_ShouldUpdateHashClearTempAndRevokeTokens()
    {
        // Cenário: Troca de senha autenticada com senha atual válida e senha temporária residual presente.
        // Objetivo: Verificar RN-AC-02/03 (novo hash, limpeza de temp password e revogação de refresh tokens).
        var originalHash = PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt).HashPassword("OldStr0ng!1");
        var user = new UserKink
        {
            Id = 15,
            IsActive = true,
            PasswordHash = originalHash,
            TemporaryPasswordHash = "temp-hash",
            TemporaryPasswordExpiresAtUtc = DateTime.UtcNow.AddMinutes(15)
        };
        user.SetLogin("alice");

        _userRepositoryMock
            .Setup(r => r.GetByIdAsync(15, It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        _userRepositoryMock
            .Setup(r => r.UpdateAsync(user, It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);

        var response = await _sut.ChangePasswordAsync(
            15,
            new ChangePasswordRequestDto("OldStr0ng!1", "NewStr0ng!2", "NewStr0ng!2"));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.StatusCode.Should().Be(200);
            response.MessageKey.Should().Be(AccountMessageKeys.PasswordChanged);
            user.PasswordHash.Should().NotBe(originalHash);
            PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt)
                .VerifyPassword("NewStr0ng!2", user.PasswordHash).Should().BeTrue();
            user.TemporaryPasswordHash.Should().BeNull();
            user.TemporaryPasswordExpiresAtUtc.Should().BeNull();
        }

        _userRepositoryMock.Verify(r => r.UpdateAsync(user, It.IsAny<CancellationToken>()), Times.Once);
        _refreshTokenRepositoryMock.Verify(
            r => r.RevokeAllActiveByUserKinkIdAsync(15, It.IsAny<DateTime>(), It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Test]
    public async Task ChangePasswordAsync_WhenCurrentPasswordInvalid_ShouldReturn401WithoutUpdatingHash()
    {
        var originalHash = PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt).HashPassword("OldStr0ng!1");
        var user = new UserKink
        {
            Id = 15,
            IsActive = true,
            PasswordHash = originalHash
        };

        _userRepositoryMock
            .Setup(r => r.GetByIdAsync(15, It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);

        var response = await _sut.ChangePasswordAsync(
            15,
            new ChangePasswordRequestDto("WrongStr0ng!1", "NewStr0ng!2", "NewStr0ng!2"));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeFalse();
            response.StatusCode.Should().Be(401);
            response.MessageKey.Should().Be(AccountMessageKeys.CurrentPasswordInvalid);
            user.PasswordHash.Should().Be(originalHash);
        }

        _userRepositoryMock.Verify(r => r.UpdateAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
        _refreshTokenRepositoryMock.Verify(
            r => r.RevokeAllActiveByUserKinkIdAsync(It.IsAny<long>(), It.IsAny<DateTime>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task DeleteAccountAsync_WhenCurrentPasswordInvalid_ShouldReturn401WithoutDeleting()
    {
        var hash = PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt).HashPassword("Str0ng!Password1");
        var user = new UserKink
        {
            Id = 22,
            IsActive = true,
            PasswordHash = hash
        };

        _userRepositoryMock
            .Setup(r => r.GetByIdAsync(22, It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);

        var response = await _sut.DeleteAccountAsync(
            22,
            new DeleteAccountRequestDto("WrongPassword!1", "DELETE"));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeFalse();
            response.StatusCode.Should().Be(401);
            response.MessageKey.Should().Be(AccountMessageKeys.CurrentPasswordInvalid);
        }

        _userRepositoryMock.Verify(
            r => r.HardDeleteWithCascadeAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()),
            Times.Never);
        _shareCacheMock.Verify(
            c => c.InvalidateAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task DeleteAccountAsync_WhenValid_ShouldHardDeleteAndInvalidateShareCacheTokens()
    {
        var hash = PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt).HashPassword("Str0ng!Password1");
        var user = new UserKink
        {
            Id = 22,
            IsActive = true,
            PasswordHash = hash
        };
        var token1 = Guid.NewGuid();
        var token2 = Guid.NewGuid();

        _userRepositoryMock
            .Setup(r => r.GetByIdAsync(22, It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        _userRepositoryMock
            .Setup(r => r.HardDeleteWithCascadeAsync(22, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new[] { token1, token2 });

        var response = await _sut.DeleteAccountAsync(
            22,
            new DeleteAccountRequestDto("Str0ng!Password1", "DELETE"));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.StatusCode.Should().Be(200);
            response.MessageKey.Should().Be(AccountMessageKeys.Deleted);
        }

        _userRepositoryMock.Verify(r => r.HardDeleteWithCascadeAsync(22, It.IsAny<CancellationToken>()), Times.Once);
        _shareCacheMock.Verify(c => c.InvalidateAsync(token1, It.IsAny<CancellationToken>()), Times.Once);
        _shareCacheMock.Verify(c => c.InvalidateAsync(token2, It.IsAny<CancellationToken>()), Times.Once);
    }

    [Test]
    public async Task ChangePasswordAsync_WhenAccountHasNoPassword_ShouldReturn422PasswordNotSet()
    {
        // Cenário: Conta criada por identidade externa (sem senha) tenta alterar a senha.
        // Objetivo: RN-EX-09 — 422 Account.PasswordNotSet, sem atualização nem revogação.
        var user = new UserKink { Id = 30, IsActive = true, PasswordHash = null };
        _userRepositoryMock.Setup(r => r.GetByIdAsync(30, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var response = await _sut.ChangePasswordAsync(
            30,
            new ChangePasswordRequestDto("Whatever!1a", "NewStr0ng!2", "NewStr0ng!2"));

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(422);
            response.MessageKey.Should().Be(AccountMessageKeys.PasswordNotSet);
        }

        _userRepositoryMock.Verify(r => r.UpdateAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task DeleteAccountAsync_WhenPasswordAccountUsesExternalMode_ShouldReturn422()
    {
        // Cenário: Conta com senha tenta excluir usando reautenticação externa.
        // Objetivo: RN-EX-10 — contas com senha exigem a senha atual.
        var hash = PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt).HashPassword("Str0ng!Password1");
        var user = new UserKink { Id = 23, IsActive = true, PasswordHash = hash };
        _userRepositoryMock.Setup(r => r.GetByIdAsync(23, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var response = await _sut.DeleteAccountAsync(
            23,
            new DeleteAccountRequestDto(null, "DELETE", ExternalIdentityProvider.Google, "token"));

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(422);
            response.MessageKey.Should().Be(AccountMessageKeys.DeleteRequiresCredential);
        }

        _externalIdentityMock.VerifyNoOtherCalls();
        _userRepositoryMock.Verify(r => r.HardDeleteWithCascadeAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task DeleteAccountAsync_WhenExternalAccountReauthenticatesRecently_ShouldHardDelete()
    {
        // Cenário: Conta sem senha confirma a exclusão com ID token recente da identidade vinculada.
        // Objetivo: RN-EX-10 — exclusão concluída.
        ArrangeExternalAccount(40, "sub-40", DateTimeOffset.UtcNow.AddMinutes(-1), "sub-40");
        _userRepositoryMock
            .Setup(r => r.HardDeleteWithCascadeAsync(40, It.IsAny<CancellationToken>()))
            .ReturnsAsync(Array.Empty<Guid>());

        var response = await _sut.DeleteAccountAsync(
            40,
            new DeleteAccountRequestDto(null, "DELETE", ExternalIdentityProvider.Google, "id-token"));

        response.StatusCode.Should().Be(200);
        _userRepositoryMock.Verify(r => r.HardDeleteWithCascadeAsync(40, It.IsAny<CancellationToken>()), Times.Once);
    }

    [Test]
    public async Task DeleteAccountAsync_WhenExternalSubjectDiffers_ShouldReturn401Mismatch()
    {
        // Cenário: ID token válido, porém de outra identidade do mesmo provedor.
        // Objetivo: RN-EX-10 — 401 Auth.ExternalReauthMismatch, sem exclusão.
        ArrangeExternalAccount(41, "sub-41", DateTimeOffset.UtcNow, "another-sub");

        var response = await _sut.DeleteAccountAsync(
            41,
            new DeleteAccountRequestDto(null, "DELETE", ExternalIdentityProvider.Google, "id-token"));

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(401);
            response.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalReauthMismatch);
        }

        _userRepositoryMock.Verify(r => r.HardDeleteWithCascadeAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task DeleteAccountAsync_WhenExternalTokenIsOlderThanFiveMinutes_ShouldReturn401Expired()
    {
        // Cenário: ID token da identidade correta emitido há 10 minutos.
        // Objetivo: RN-EX-10 — 401 Auth.ExternalReauthExpired.
        ArrangeExternalAccount(42, "sub-42", DateTimeOffset.UtcNow.AddMinutes(-10), "sub-42");

        var response = await _sut.DeleteAccountAsync(
            42,
            new DeleteAccountRequestDto(null, "DELETE", ExternalIdentityProvider.Google, "id-token"));

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(401);
            response.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalReauthExpired);
        }
    }

    [Test]
    public async Task DeleteAccountAsync_WhenExternalTokenIssuedInFutureBeyondSkew_ShouldReturn401Expired()
    {
        ArrangeExternalAccount(45, "sub-45", DateTimeOffset.UtcNow.AddMinutes(5), "sub-45");

        var response = await _sut.DeleteAccountAsync(
            45,
            new DeleteAccountRequestDto(null, "DELETE", ExternalIdentityProvider.Google, "id-token"));

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(401);
            response.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalReauthExpired);
        }
    }

    [Test]
    public async Task DeleteAccountAsync_WhenExternalTokenInvalid_ShouldReturn401TokenInvalid()
    {
        // Cenário: Facade rejeita o ID token.
        // Objetivo: falha mapeada para 401 Auth.ExternalTokenInvalid.
        var user = new UserKink { Id = 43, IsActive = true };
        _userRepositoryMock.Setup(r => r.GetByIdAsync(43, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _externalIdentityMock
            .Setup(s => s.ValidateAsync(ExternalIdentityProvider.Google, "bad", It.IsAny<CancellationToken>()))
            .ReturnsAsync(ExternalIdentityValidationResult.Failure(ExternalIdentityFailureReason.InvalidToken));

        var response = await _sut.DeleteAccountAsync(
            43,
            new DeleteAccountRequestDto(null, "DELETE", ExternalIdentityProvider.Google, "bad"));

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(401);
            response.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalTokenInvalid);
        }
    }

    [Test]
    public async Task DeleteAccountAsync_WhenExternalAccountSendsPassword_ShouldReturn422()
    {
        // Cenário: Conta sem senha envia apenas CurrentPassword.
        // Objetivo: RN-EX-10 — modo de credencial incompatível com a conta.
        var user = new UserKink { Id = 44, IsActive = true };
        _userRepositoryMock.Setup(r => r.GetByIdAsync(44, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var response = await _sut.DeleteAccountAsync(44, new DeleteAccountRequestDto("Any!Passw0rd", "DELETE"));

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(422);
            response.MessageKey.Should().Be(AccountMessageKeys.DeleteRequiresCredential);
        }
    }

    [Test]
    public async Task AcceptTermsAsync_WhenAcceptedTrue_ShouldPersistAcceptedTermWithLoginSnapshot()
    {
        // Cenário: Usuário externo autenticado aceita os Termos de Uso no popup pós-login.
        // Objetivo: Persistir UserKinkAcceptedTerm com LoginSnapshot descriptografado e devolver HasAcceptedCurrentTerms = true.
        var user = new UserKink { Id = 88, IsActive = true };
        user.SetLogin("kcm_ext_01");
        _userRepositoryMock
            .Setup(r => r.GetByIdWithExternalLoginsAsync(88, It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        _acceptedTermRepositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(88, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkAcceptedTerm?)null);

        UserKinkAcceptedTerm? savedTerm = null;
        _acceptedTermRepositoryMock
            .Setup(r => r.AddAsync(It.IsAny<UserKinkAcceptedTerm>(), It.IsAny<CancellationToken>()))
            .Callback<UserKinkAcceptedTerm, CancellationToken>((t, _) =>
            {
                t.Id = 500;
                savedTerm = t;
            })
            .ReturnsAsync((UserKinkAcceptedTerm t, CancellationToken _) => t);

        var response = await _sut.AcceptTermsAsync(88, new AcceptTermsRequestDto(true), "198.51.100.10");

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.StatusCode.Should().Be(200);
            response.MessageKey.Should().Be(AccountMessageKeys.TermsAccepted);
            response.Data!.HasAcceptedCurrentTerms.Should().BeTrue();
            response.Data.AcceptedTermsVersion.Should().Be("1.0.0");
            savedTerm.Should().NotBeNull();
            savedTerm!.Source.Should().Be(TermsAcceptanceSourceType.ExternalLoginPrompt);
            savedTerm.AcceptedIp.Should().Be("198.51.100.10");
            savedTerm.LoginSnapshot.Should().Be("kcm_ext_01");
        }
    }

    [Test]
    public async Task AcceptTermsAsync_WhenLanguageIsSupported_ShouldStoreLanguageAndHashOnNewRecord()
    {
        // Cenário: Aceite pós-login informa o idioma exibido (pt-BR) e o texto da versão está gravado.
        // Objetivo: O aceite novo grava idioma, hash e data de publicação do texto aceito.
        var user = new UserKink { Id = 120, IsActive = true };
        user.SetLogin("kcm_lang_01");
        _userRepositoryMock
            .Setup(r => r.GetByIdWithExternalLoginsAsync(120, It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        _acceptedTermRepositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(120, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkAcceptedTerm?)null);
        var publishedAt = new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc);
        _termsDocumentsMock
            .Setup(s => s.ResolveEvidenceAsync(TermsConsentVersionType.V1_0_0, "pt-BR", It.IsAny<CancellationToken>()))
            .ReturnsAsync(new TermsAcceptanceEvidence("pt-BR", new string('a', 64), publishedAt));
        UserKinkAcceptedTerm? saved = null;
        _acceptedTermRepositoryMock
            .Setup(r => r.AddAsync(It.IsAny<UserKinkAcceptedTerm>(), It.IsAny<CancellationToken>()))
            .Callback<UserKinkAcceptedTerm, CancellationToken>((t, _) => saved = t)
            .ReturnsAsync((UserKinkAcceptedTerm t, CancellationToken _) => t);

        var response = await _sut.AcceptTermsAsync(120, new AcceptTermsRequestDto(true, TermsLanguage: "pt-BR"));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            saved!.TermsLanguage.Should().Be("pt-BR");
            saved.TermsContentSha256.Should().Be(new string('a', 64));
            saved.TermsPublishedAtUtc.Should().Be(publishedAt);
        }
    }

    [TestCase(null)]
    [TestCase("fr-FR")]
    public async Task AcceptTermsAsync_WhenLanguageIsMissingOrUnsupported_ShouldStoreNullLanguageAndHashAndStillAccept(string? language)
    {
        // Cenário: Cliente antigo (sem idioma) ou idioma não suportado; o serviço de textos não devolve evidência.
        // Objetivo: O aceite é gravado com idioma, hash e data nulos, sem recusa e sem presumir idioma.
        var user = new UserKink { Id = 121, IsActive = true };
        user.SetLogin("kcm_lang_02");
        _userRepositoryMock
            .Setup(r => r.GetByIdWithExternalLoginsAsync(121, It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        _acceptedTermRepositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(121, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkAcceptedTerm?)null);
        UserKinkAcceptedTerm? saved = null;
        _acceptedTermRepositoryMock
            .Setup(r => r.AddAsync(It.IsAny<UserKinkAcceptedTerm>(), It.IsAny<CancellationToken>()))
            .Callback<UserKinkAcceptedTerm, CancellationToken>((t, _) => saved = t)
            .ReturnsAsync((UserKinkAcceptedTerm t, CancellationToken _) => t);

        var response = await _sut.AcceptTermsAsync(121, new AcceptTermsRequestDto(true, TermsLanguage: language));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            saved!.TermsLanguage.Should().BeNull();
            saved.TermsContentSha256.Should().BeNull();
            saved.TermsPublishedAtUtc.Should().BeNull();
        }
    }

    [Test]
    public async Task AcceptTermsAsync_WhenUpdatingOlderRecord_ShouldReplaceLanguageAndHash()
    {
        // Cenário: Aceite anterior com versão divergente é atualizado e o cliente informa o idioma exibido.
        // Objetivo: O registro atualizado traz o idioma e o hash do novo aceite.
        var existing = new UserKinkAcceptedTerm
        {
            Id = 600,
            UserKinkId = 122,
            ConsentType = TermsConsentType.TermsOfUse,
            ConsentVersion = TermsConsentVersionType.None,
            Accepted = true,
            AcceptedAtUtc = DateTime.UtcNow.AddDays(-5),
            TermsLanguage = "es-ES",
            TermsContentSha256 = new string('f', 64)
        };
        var user = new UserKink { Id = 122, IsActive = true, AcceptedTerm = existing };
        user.SetLogin("kcm_lang_03");
        _userRepositoryMock
            .Setup(r => r.GetByIdWithExternalLoginsAsync(122, It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        _acceptedTermRepositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(122, It.IsAny<CancellationToken>()))
            .ReturnsAsync(existing);
        _termsDocumentsMock
            .Setup(s => s.ResolveEvidenceAsync(TermsConsentVersionType.V1_0_0, "en-US", It.IsAny<CancellationToken>()))
            .ReturnsAsync(new TermsAcceptanceEvidence("en-US", new string('b', 64), null));

        await _sut.AcceptTermsAsync(122, new AcceptTermsRequestDto(true, "1.0.0", "en-US"));

        using (Assert.EnterMultipleScope())
        {
            existing.TermsLanguage.Should().Be("en-US");
            existing.TermsContentSha256.Should().Be(new string('b', 64));
        }
    }

    [Test]
    public async Task AcceptTermsAsync_WhenAlreadyAccepted_ShouldBeIdempotentWithoutDuplicatingOrUpdatingRow()
    {
        // Cenário: Usuário já possui aceitação ativa para a versão atual.
        // Objetivo: Não inserir nem atualizar linha e devolver 200 OK com HasAcceptedCurrentTerms = true.
        var existing = new UserKinkAcceptedTerm
        {
            Id = 501,
            UserKinkId = 89,
            ConsentType = TermsConsentType.TermsOfUse,
            ConsentVersion = TermsConsentVersionType.V1_0_0,
            Accepted = true,
            AcceptedAtUtc = DateTime.UtcNow.AddMinutes(-10),
            Source = TermsAcceptanceSourceType.ExternalLoginPrompt
        };
        var user = new UserKink { Id = 89, IsActive = true, AcceptedTerm = existing };
        user.SetLogin("kcm_ext_02");

        _userRepositoryMock
            .Setup(r => r.GetByIdWithExternalLoginsAsync(89, It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        _acceptedTermRepositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(89, It.IsAny<CancellationToken>()))
            .ReturnsAsync(existing);

        var response = await _sut.AcceptTermsAsync(89, new AcceptTermsRequestDto(true));

        response.Success.Should().BeTrue();
        response.Data!.HasAcceptedCurrentTerms.Should().BeTrue();
        _acceptedTermRepositoryMock.Verify(r => r.AddAsync(It.IsAny<UserKinkAcceptedTerm>(), It.IsAny<CancellationToken>()), Times.Never);
        _acceptedTermRepositoryMock.Verify(r => r.UpdateAsync(It.IsAny<UserKinkAcceptedTerm>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task AcceptTermsAsync_WhenOlderVersionExists_ShouldUpdateSingleRecordInPlace()
    {
        // Cenário: Usuário possui aceitação anterior divergente da versão vigente ("1.0.0").
        // Objetivo: Atualizar o registro único (0..1) via UpdateAsync sem chamar AddAsync.
        var existing = new UserKinkAcceptedTerm
        {
            Id = 502,
            UserKinkId = 91,
            ConsentType = TermsConsentType.TermsOfUse,
            ConsentVersion = TermsConsentVersionType.None,
            Accepted = true,
            AcceptedAtUtc = DateTime.UtcNow.AddDays(-30),
            Source = TermsAcceptanceSourceType.EmailRegistration
        };
        var user = new UserKink { Id = 91, IsActive = true, AcceptedTerm = existing };
        user.SetLogin("kcm_ext_03");

        _userRepositoryMock
            .Setup(r => r.GetByIdWithExternalLoginsAsync(91, It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        _acceptedTermRepositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(91, It.IsAny<CancellationToken>()))
            .ReturnsAsync(existing);

        var response = await _sut.AcceptTermsAsync(91, new AcceptTermsRequestDto(true, "1.0.0"), "203.0.113.77");

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.Data!.HasAcceptedCurrentTerms.Should().BeTrue();
            response.Data.AcceptedTermsVersion.Should().Be("1.0.0");
            existing.ConsentVersion.Should().Be(TermsConsentVersionType.V1_0_0);
            existing.AcceptedIp.Should().Be("203.0.113.77");
            existing.Source.Should().Be(TermsAcceptanceSourceType.ExternalLoginPrompt);
            existing.LoginSnapshot.Should().Be("kcm_ext_03");
        }

        _acceptedTermRepositoryMock.Verify(r => r.AddAsync(It.IsAny<UserKinkAcceptedTerm>(), It.IsAny<CancellationToken>()), Times.Never);
        _acceptedTermRepositoryMock.Verify(r => r.UpdateAsync(existing, It.IsAny<CancellationToken>()), Times.Once);
    }

    [Test]
    public async Task AcceptTermsAsync_WhenAcceptedFalse_ShouldReturn422WithoutPersisting()
    {
        var response = await _sut.AcceptTermsAsync(90, new AcceptTermsRequestDto(false));

        response.Success.Should().BeFalse();
        response.StatusCode.Should().Be(422);
        response.Errors.Should().Contain(e => e.MessageKey == ValidationMessageKeys.TermsAcceptanceRequired);
        _acceptedTermRepositoryMock.Verify(r => r.AddAsync(It.IsAny<UserKinkAcceptedTerm>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    private void ArrangeExternalAccount(long userId, string linkedSubject, DateTimeOffset issuedAt, string tokenSubject)
    {
        var user = new UserKink { Id = userId, IsActive = true };
        _userRepositoryMock.Setup(r => r.GetByIdAsync(userId, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _externalLoginRepositoryMock
            .Setup(r => r.GetByUserAndProviderAsync(userId, ExternalIdentityProvider.Google, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new UserKinkExternalLogin
            {
                UserKinkId = userId,
                Provider = ExternalIdentityProvider.Google,
                ProviderSubjectHash = linkedSubject
            });
        _externalIdentityMock
            .Setup(s => s.ValidateAsync(ExternalIdentityProvider.Google, "id-token", It.IsAny<CancellationToken>()))
            .ReturnsAsync(ExternalIdentityValidationResult.Success(
                new ExternalIdentityPrincipal(ExternalIdentityProvider.Google, tokenSubject, issuedAt)));
    }
}
