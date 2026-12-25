using System.Globalization;
using System.Security.Cryptography;
using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Domain.Validators.Authentication;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Service.API.DI;
using KinkConsentManager.Core.Service.Localization;
using KinkConsentManager.Core.Service.Mappings;
using KinkConsentManager.Core.Service.Security;
using KinkConsentManager.Core.Service.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using KinkConsentManager.Core.Tests.Infrastructure;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Application.Transactions;
using SmartCoreHub.Core.SDK.Domain.Interfaces;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Infrastructure.DependencyInjection;

namespace KinkConsentManager.Core.Tests.Service;

[TestFixture]
public sealed class ExternalLoginAccountServiceCacheInvalidationTests
{
    private ServiceProvider _serviceProvider = null!;
    private Mock<IUserKinkRepository> _userRepoMock = null!;
    private Mock<IUserKinkChecklistShareRepository> _shareRepoMock = null!;
    private Mock<ISharedChecklistCacheService> _cacheMock = null!;
    private Mock<IAppLogger> _loggerMock = null!;
    private ExternalLoginAccountService _sut = null!;

    [SetUp]
    public void SetUp()
    {
        _userRepoMock = new Mock<IUserKinkRepository>();
        _shareRepoMock = new Mock<IUserKinkChecklistShareRepository>();
        _cacheMock = new Mock<ISharedChecklistCacheService>();
        _loggerMock = new Mock<IAppLogger>();

        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["KcmCrypto:Provider"] = "Configuration",
                ["KcmCrypto:Pepper:CurrentVersion"] = "1",
                ["KcmCrypto:Pepper:Keys:1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),
                ["KcmCrypto:Kek:CurrentVersion"] = "1",
                ["KcmCrypto:Kek:Keys:1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),
                ["Compression:Algorithm"] = "Zstd"
            })
            .Build();

        var services = new ServiceCollection();
        services.AddSingleton<IConfiguration>(configuration);
        services.AddSingleton<IAppLogger>(_ => _loggerMock.Object);
        services.AddLogging();
        services.AddSmartCoreHubFunctionalMessages(
            options =>
            {
                options.DefaultCulture = new CultureInfo("en-US");
                options.SupportedCultures = [new CultureInfo("en-US"), new CultureInfo("pt-BR"), new CultureInfo("es-ES")];
            },
            typeof(KinkConsentManagerDbContext).Assembly,
            "KinkConsentManager.Core.Infrastructure.Localization.Resources");
        services.AddScoped<IValidationMessageService, ValidationMessageService>();
        services.AddScoped<IErrorGetLocalizationService>(sp =>
            (ValidationMessageService)sp.GetRequiredService<IValidationMessageService>());
        services.AddValidatorsFromAssemblyContaining<RegisterUserKinkRequestValidator>();
        services.AddApplicationCompression(configuration);
        services.AddKcmCrypto(configuration);
        services.AddKinkConsentManagerMapper();

        _serviceProvider = services.BuildServiceProvider();

        var persistence = new ExternalAuthenticationPersistenceDependencies(
            _userRepoMock.Object,
            new Mock<IUserKinkExternalLoginRepository>().Object,
            new Mock<IUserKinkRefreshTokenRepository>().Object,
            new Mock<IExecutionStrategyTransactionExecutor>().Object,
            _shareRepoMock.Object,
            _cacheMock.Object);

        var security = new ExternalAuthenticationSecurityDependencies(
            new Mock<IExternalIdentityService>().Object,
            new Mock<IUserSessionIssuer>().Object,
            new Mock<IJwtTokenService>().Object,
            _serviceProvider.GetRequiredService<IUserIdentityProtectionService>());

        var validation = new ExternalAuthenticationValidationDependencies(
            _serviceProvider.GetRequiredService<IValidator<ExternalLoginRequestDto>>(),
            _serviceProvider.GetRequiredService<IValidator<LinkExternalLoginRequestDto>>(),
            _serviceProvider.GetRequiredService<IValidator<ChangeLoginRequestDto>>(),
            _serviceProvider.GetRequiredService<IValidationMessageService>(),
            _serviceProvider.GetRequiredService<IErrorGetLocalizationService>());

        var linkingOptions = new Mock<IOptionsMonitor<ExternalLinkingOptions>>();
        linkingOptions.Setup(o => o.CurrentValue).Returns(new ExternalLinkingOptions());

        _sut = new ExternalLoginAccountService(
            new ExternalAuthenticationDependencies(persistence, security, validation),
            _serviceProvider.GetRequiredService<ISmartCoreHubMapper>(),
            _loggerMock.Object,
            linkingOptions.Object,
            new Mock<IAccountService>().Object,
            Options.Create(new TermsOfUseOptions()));
    }

    [TearDown]
    public void TearDown() => _serviceProvider.Dispose();

    [Test]
    public async Task ChangeLoginAsync_WhenUserHasActiveShare_ShouldInvalidateCacheAfterUpdateWithNonCancelableToken()
    {
        // Cenário: BE-T08 / CRC-11 — Usuário com link de compartilhamento ativo altera o login.
        // Objetivo: Invalidar o cache do link ativo somente APÓS o UpdateAsync e usando CancellationToken.None.
        var user = CreateActiveUser(77, "old_login_77");
        var shareToken = Guid.NewGuid();
        var events = new List<string>();
        using var cts = new CancellationTokenSource();

        _userRepoMock
            .Setup(r => r.GetByIdWithExternalLoginsAsync(77, It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        _userRepoMock
            .Setup(r => r.LoginBlindIndexExistsAsync(It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);
        _userRepoMock
            .Setup(r => r.UpdateAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()))
            .Callback(() =>
            {
                events.Add("update-user");
                cts.Cancel();
            })
            .ReturnsAsync((UserKink u, CancellationToken _) => u);
        _shareRepoMock
            .Setup(r => r.GetActiveByUserKinkIdAsync(77, CancellationToken.None))
            .ReturnsAsync(new UserKinkChecklistShare { Id = 1, UserKinkId = 77, ShareToken = shareToken, IsActive = true });
        _cacheMock
            .Setup(c => c.InvalidateAsync(shareToken, It.Is<CancellationToken>(t => !t.CanBeCanceled)))
            .Callback(() => events.Add("invalidate-share"))
            .Returns(Task.CompletedTask);

        var response = await _sut.ChangeLoginAsync(77, new ChangeLoginRequestDto("new_login_77"), cts.Token);

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.StatusCode.Should().Be(200);
            events.Should().Equal("update-user", "invalidate-share");
        }
    }

    [Test]
    public async Task ChangeLoginAsync_WhenCacheInvalidationThrows_ShouldStillReturnOkAndLogError()
    {
        // Cenário: BE-T08 / RN-04 — Troca de login confirmada no banco, mas invalidação do cache falha.
        // Objetivo: Não falhar a operação já persistida e registrar erro sem vazar a mensagem da exceção.
        var user = CreateActiveUser(78, "old_login_78");
        var shareToken = Guid.NewGuid();

        _userRepoMock
            .Setup(r => r.GetByIdWithExternalLoginsAsync(78, It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        _userRepoMock
            .Setup(r => r.LoginBlindIndexExistsAsync(It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);
        _userRepoMock
            .Setup(r => r.UpdateAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKink u, CancellationToken _) => u);
        _shareRepoMock
            .Setup(r => r.GetActiveByUserKinkIdAsync(78, CancellationToken.None))
            .ReturnsAsync(new UserKinkChecklistShare { Id = 2, UserKinkId = 78, ShareToken = shareToken, IsActive = true });
        _cacheMock
            .Setup(c => c.InvalidateAsync(shareToken, CancellationToken.None))
            .ThrowsAsync(new InvalidOperationException("sensitive-cache-failure"));

        var response = await _sut.ChangeLoginAsync(78, new ChangeLoginRequestDto("new_login_78"));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.StatusCode.Should().Be(200);
            _loggerMock.Verify(l => l.LogError(It.IsAny<string>(), It.IsAny<object[]>()), Times.Once);
            _loggerMock.FlattenInvocations().Should().NotContain("sensitive-cache-failure");
        }
    }

    private UserKink CreateActiveUser(long id, string login)
    {
        var user = new UserKink
        {
            Id = id,
            PayloadId = Guid.NewGuid(),
            IsActive = true,
            PasswordHash = "hash"
        };
        user.SetLogin(login);
        _serviceProvider.GetRequiredService<IUserIdentityProtectionService>().ApplyLoginProtection(user);
        return user;
    }
}
