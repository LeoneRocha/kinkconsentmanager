using System.Globalization;
using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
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

        _sut = new AccountService(persistence, validation, _loggerMock.Object);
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
}
