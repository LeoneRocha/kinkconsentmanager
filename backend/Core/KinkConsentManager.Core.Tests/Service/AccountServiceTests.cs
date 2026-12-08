using System.Globalization;
using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using KinkConsentManager.Core.Domain.Validators.Account;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Service.Localization;
using KinkConsentManager.Core.Service.Services;
using Microsoft.Extensions.DependencyInjection;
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
    private Mock<IUserKinkRefreshTokenRepository> _refreshTokenRepositoryMock = null!;
    private Mock<ISharedChecklistCacheService> _shareCacheMock = null!;
    private Mock<IAppLogger> _loggerMock = null!;
    private Mock<IExternalIdentityService> _externalIdentityMock = null!;
    private Mock<IUserKinkExternalLoginRepository> _externalLoginRepositoryMock = null!;
    private Mock<IUserIdentityProtectionService> _identityProtectionMock = null!;
    private AccountService _sut = null!;

    [SetUp]
    public void SetUp()
    {
        _userRepositoryMock = new Mock<IUserKinkRepository>();
        _refreshTokenRepositoryMock = new Mock<IUserKinkRefreshTokenRepository>();
        _shareCacheMock = new Mock<ISharedChecklistCacheService>();
        _loggerMock = new Mock<IAppLogger>();

        var services = new ServiceCollection();
        services.AddLogging();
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
            _shareCacheMock.Object);
        var validation = new AccountValidationDependencies(
            _serviceProvider.GetRequiredService<IValidator<ChangePasswordRequestDto>>(),
            _serviceProvider.GetRequiredService<IValidator<DeleteAccountRequestDto>>(),
            _serviceProvider.GetRequiredService<IValidationMessageService>(),
            _serviceProvider.GetRequiredService<IErrorGetLocalizationService>());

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
