using System.Security.Cryptography;
using FluentValidation;
using FluentValidation.Results;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Domain.Validators.Authentication;
using KinkConsentManager.Core.Service.Mappings;
using KinkConsentManager.Core.Service.Security;
using KinkConsentManager.Core.Service.Services;
using Microsoft.Extensions.Options;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Application.Transactions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.DTOs.Entities;
using SmartCoreHub.Core.SDK.Domain.Interfaces;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;
using SmartCoreHub.Core.SDK.Domain.ValueObjects;
using SmartCoreHub.Core.SDK.Infrastructure.Helpers.Security;

namespace KinkConsentManager.Core.Tests.Service;

[TestFixture]
public sealed class AuthenticationServiceLoginPathTests
{
    private const string ValidPassword = "StrongPassword123!";
    private const string EmailAddress = "alice@example.com";
    private static readonly string BcryptHash = PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt).HashPassword(ValidPassword);

    private Mock<IUserKinkRepository> _userRepo = null!;
    private Mock<IUserKinkRefreshTokenRepository> _refreshRepo = null!;
    private Mock<IAuthIdentityCacheService> _authCache = null!;
    private Mock<IUserIdentityProtectionService> _identityProtection = null!;
    private Mock<IValidator<PasswordVerificationInput>> _passwordValidator = null!;
    private Mock<IJwtTokenService> _jwtService = null!;
    private UserKinkDto? _mapped;
    private AuthenticationService _sut = null!;

    [SetUp]
    public void SetUp()
    {
        _userRepo = new Mock<IUserKinkRepository>();
        _refreshRepo = new Mock<IUserKinkRefreshTokenRepository>();
        _authCache = new Mock<IAuthIdentityCacheService>();
        _identityProtection = new Mock<IUserIdentityProtectionService>();
        _passwordValidator = new Mock<IValidator<PasswordVerificationInput>>();
        _jwtService = new Mock<IJwtTokenService>();
        _mapped = null;
        _authCache.Setup(c => c.IsEnabled).Returns(true);

        var jwtService = _jwtService;
        jwtService.Setup(j => j.GenerateSecureRefreshToken()).Returns(("raw-rt", "hash-rt"));
        jwtService.Setup(j => j.GenerateAccessToken(It.IsAny<UserKink>())).Returns("jwt-access");
        var mapper = new Mock<ISmartCoreHubMapper>();
        var realMapper = new KinkConsentManagerMapperlyMapper();
        mapper.Setup(m => m.Map<UserKinkDto>(It.IsAny<UserKink>()))
            .Returns((object source) => _mapped = realMapper.MapToUserKinkDto((UserKink)source));
        var messages = new Mock<IValidationMessageService>();
        messages.Setup(m => m.GetMessage(It.IsAny<string>(), It.IsAny<string>())).Returns("ok");
        var loginValidator = new Mock<IValidator<LoginDto>>();
        loginValidator.Setup(v => v.ValidateAsync(It.IsAny<LoginDto>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new ValidationResult());
        _passwordValidator.Setup(v => v.Validate(It.IsAny<PasswordVerificationInput>())).Returns(new ValidationResult());

        var email = new Email(EmailAddress);
        Email? parsedEmail = email;
        _identityProtection.Setup(p => p.TryParseEmail(EmailAddress, out parsedEmail)).Returns(true);
        _identityProtection.Setup(p => p.ComputePepperedEmailHashes(It.IsAny<Email>())).Returns(["pepper-2", "pepper-1"]);
        _identityProtection.Setup(p => p.ComputeLegacyEmailHash(It.IsAny<Email>())).Returns("legacy");
        _identityProtection.Setup(p => p.ComputeLoginBlindIndexes("alice")).Returns(["blind-15"]);
        _identityProtection.Setup(p => p.HydrateLogin(It.IsAny<UserKink?>())).Returns((UserKink? u) => u);

        _sut = new AuthenticationService(
            new AuthenticationPersistenceDependencies(
                _userRepo.Object,
                _refreshRepo.Object,
                Mock.Of<IExecutionStrategyTransactionExecutor>(),
                _authCache.Object),
            new AuthenticationSecurityDependencies(
                jwtService.Object,
                new TokenConfigurationDto
                {
                    Issuer = "issuer",
                    Audience = "audience",
                    Secret = Convert.ToBase64String(RandomNumberGenerator.GetBytes(64)),
                    Minutes = 60,
                    DaysToExpiry = 7
                },
                Mock.Of<IRefreshTokenCleanupScheduler>(),
                _identityProtection.Object),
            new AuthenticationValidationDependencies(
                Mock.Of<IValidator<RegisterUserKinkRequestDto>>(),
                loginValidator.Object,
                Mock.Of<IValidator<RefreshTokenDto>>(),
                _passwordValidator.Object,
                messages.Object,
                Mock.Of<IErrorGetLocalizationService>()),
            new AuthenticationAccountDependencies(
                Mock.Of<IAccountEmailDispatchService>(),
                Mock.Of<IOpaqueTokenGenerator>(),
                Mock.Of<IRandomPasswordGenerator>(),
                Options.Create(new AccountActivationOptions()),
                Options.Create(new PasswordRecoveryOptions()),
                Options.Create(new TermsOfUseOptions())),
            new AuthenticationAccountValidationDependencies(
                Mock.Of<IValidator<ActivateAccountRequestDto>>(),
                Mock.Of<IValidator<ResendActivationRequestDto>>(),
                Mock.Of<IValidator<ForgotPasswordRequestDto>>(),
                Mock.Of<IValidator<ResetPasswordWithTemporaryRequestDto>>()),
            mapper.Object,
            Mock.Of<IAppLogger>());
    }

    [Test]
    public async Task LoginAsync_WhenCacheHits_ShouldReturnSameDtoAsFullPathWithoutWriting()
    {
        // Cenário: Mesmo usuário (vínculo, aceite, e-mail) pelo caminho completo e depois pelo cache.
        // Objetivo: DTO idêntico, sem UpdateAsync nem releitura, e token emitido para o usuário certo.
        var createdAt = DateTime.UtcNow.AddDays(-30);
        var lastLogin = DateTime.UtcNow.AddMinutes(-2);
        var full = CreateUserWithRelations(createdAt, lastLogin);
        SetupDatabase(CreateIdentity(createdAt, lastLogin), full);
        AuthIdentityCacheEntry? stored = null;
        _authCache.Setup(c => c.SetAsync(full, It.IsAny<CancellationToken>()))
            .Callback(() => stored = new AuthIdentityCacheEntry(
                15,
                [ExternalIdentityProvider.Google],
                new AuthTermsCacheSummary(
                    TermsConsentType.TermsOfUse,
                    full.AcceptedTerm!.ConsentVersion,
                    true,
                    true,
                    full.AcceptedTerm.AcceptedAtUtc)));
        _authCache.Setup(c => c.TryGetAsync(15, It.IsAny<CancellationToken>())).ReturnsAsync(() => stored);

        var first = await LoginAsync("alice", ValidPassword);
        var fullDto = _mapped;
        var second = await LoginAsync("alice", ValidPassword);
        var cachedDto = _mapped;

        using (Assert.EnterMultipleScope())
        {
            first.Success.Should().BeTrue();
            second.Success.Should().BeTrue();
            cachedDto.Should().NotBeSameAs(fullDto);
            cachedDto.Should().BeEquivalentTo(fullDto);
            cachedDto!.LinkedProviders.Should().Equal(ExternalIdentityProvider.Google);
            cachedDto.HasPassword.Should().BeTrue();
            cachedDto.HasEmail.Should().BeTrue();
            cachedDto.CreatedAt.Should().Be(createdAt);
            cachedDto.AcceptedTermsVersion.Should().NotBeNull();
            _userRepo.Verify(r => r.GetByIdWithExternalLoginsAsync(15, It.IsAny<CancellationToken>()), Times.Once);
            _userRepo.Verify(r => r.UpdateAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
            _jwtService.Verify(j => j.GenerateAccessToken(It.Is<UserKink>(u => u.Id == 15)), Times.Exactly(2));
        }
    }

    [Test]
    public async Task LoginAsync_WhenPasswordIsOldAndEntryExists_ShouldReturn401()
    {
        // Cenário: Senha trocada no banco com entrada ainda presente no cache.
        // Objetivo: A credencial é validada no banco e a senha antiga é recusada.
        var identity = CreateIdentity(DateTime.UtcNow, DateTime.UtcNow);
        identity.PasswordHash = PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt).HashPassword("AnotherPassword456!");
        SetupDatabase(identity, null);
        SetupEntry();

        var response = await LoginAsync("alice", ValidPassword);

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(401);
            _authCache.Verify(c => c.TryGetAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()), Times.Never);
        }
    }

    [Test]
    public async Task LoginAsync_WhenAccountWasDeletedAndEntryExists_ShouldReturn401()
    {
        // Cenário: Conta excluída com entrada ainda presente no cache.
        // Objetivo: O banco não identifica o usuário e o cache não é consultado.
        SetupEntry();

        var response = await LoginAsync("alice", ValidPassword);

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(401);
            _refreshRepo.Verify(r => r.AddAsync(It.IsAny<UserKinkRefreshToken>(), It.IsAny<CancellationToken>()), Times.Never);
        }
    }

    [TestCase(false, "pepper-2", false)]
    [TestCase(false, "pepper-1", true)]
    [TestCase(true, "pepper-2", false)]
    [TestCase(true, null, true)]
    public async Task LoginAsync_ByEmail_ShouldWriteOnlyWhenPepperIsOutdated(bool legacyOnly, string? storedHash, bool expectsWrite)
    {
        // Cenário: Login por e-mail achado pelo pepper ou pelo hash legado, com pepper atual ou desatualizado.
        // Objetivo: Só gravar quando o pepper do e-mail estiver desatualizado.
        var identity = CreateIdentity(DateTime.UtcNow, DateTime.UtcNow);
        var tracked = CreateIdentity(DateTime.UtcNow, DateTime.UtcNow);
        identity.EmailHashPeppered = tracked.EmailHashPeppered = storedHash;
        if (legacyOnly)
        {
            _identityProtection.Setup(p => p.ComputePepperedEmailHashes(It.IsAny<Email>())).Returns([]);
        }

        _identityProtection.Setup(p => p.ApplyEmailPepper(It.IsAny<UserKink>(), It.IsAny<Email>()))
            .Returns((UserKink u, Email _) =>
            {
                var changed = u.EmailHashPeppered != "pepper-2";
                u.EmailHashPeppered = "pepper-2";
                return changed;
            });
        _userRepo.Setup(r => r.GetIdentityByEmailHashesAsync(It.IsAny<IReadOnlyCollection<string>>(), "legacy", It.IsAny<CancellationToken>()))
            .ReturnsAsync(identity);
        _userRepo.Setup(r => r.GetByIdWithExternalLoginsAsync(15, It.IsAny<CancellationToken>())).ReturnsAsync(tracked);
        SetupEntry();

        var response = await LoginAsync(EmailAddress, ValidPassword);

        var writes = expectsWrite ? Times.Once() : Times.Never();
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            _userRepo.Verify(r => r.UpdateAsync(tracked, It.IsAny<CancellationToken>()), writes);
            _userRepo.Verify(r => r.UpdateAsync(identity, It.IsAny<CancellationToken>()), Times.Never);
        }
    }

    [Test]
    public async Task LoginAsync_WhenAccountIsPending_ShouldReturn403WithoutTouchingCache()
    {
        // Cenário: Conta pendente de ativação com senha correta.
        // Objetivo: 403 sem ler nem gravar o cache.
        var identity = CreateIdentity(DateTime.UtcNow, DateTime.UtcNow);
        identity.Deactivate();
        SetupDatabase(identity, null);

        var response = await LoginAsync("alice", ValidPassword);

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(403);
            _authCache.Verify(c => c.TryGetAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()), Times.Never);
            _authCache.Verify(c => c.SetAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
        }
    }

    [Test]
    public async Task LoginAsync_WhenLastLoginIsStale_ShouldReloadUpdateAndCacheTheReloadedUser()
    {
        // Cenário: LastLoginAt fora da janela de 15 minutos, com entrada presente.
        // Objetivo: Reler a conta completa, atualizar e regravar o cache.
        var lastLogin = DateTime.UtcNow.AddHours(-1);
        var tracked = CreateIdentity(DateTime.UtcNow, lastLogin);
        SetupDatabase(CreateIdentity(DateTime.UtcNow, lastLogin), tracked);
        SetupEntry();

        var response = await LoginAsync("alice", ValidPassword);

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            tracked.LastLoginAt.Should().BeAfter(DateTime.UtcNow.AddMinutes(-1));
            _userRepo.Verify(r => r.UpdateAsync(tracked, It.IsAny<CancellationToken>()), Times.Once);
            _authCache.Verify(c => c.SetAsync(tracked, It.IsAny<CancellationToken>()), Times.Once);
        }
    }

    [Test]
    public async Task LoginAsync_WhenPasswordChangesBetweenReads_ShouldReturn401WithoutSessionOrWrites()
    {
        // Cenário: Senha trocada entre a identificação e a releitura da conta.
        // Objetivo: 401 sem sessão, sem atualizar usuário e sem gravar cache.
        var tracked = CreateIdentity(DateTime.UtcNow, null);
        tracked.PasswordHash = PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt).HashPassword("AnotherPassword456!");
        SetupDatabase(CreateIdentity(DateTime.UtcNow, null), tracked);

        var response = await LoginAsync("alice", ValidPassword);

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(401);
            _userRepo.Verify(r => r.UpdateAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
            _authCache.Verify(c => c.SetAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
            _refreshRepo.Verify(r => r.AddAsync(It.IsAny<UserKinkRefreshToken>(), It.IsAny<CancellationToken>()), Times.Never);
        }
    }

    [TestCase(true)]
    [TestCase(false)]
    public async Task LoginAsync_WhenAccountIsGoneOrInactiveBetweenReads_ShouldReturn401WithoutSession(bool exists)
    {
        // Cenário: Conta removida ou desativada entre a identificação e a releitura.
        // Objetivo: 401 sem atualizar usuário, sem gravar cache e sem refresh token.
        var tracked = CreateIdentity(DateTime.UtcNow, null);
        tracked.Deactivate();
        SetupDatabase(CreateIdentity(DateTime.UtcNow, null), exists ? tracked : null);

        var response = await LoginAsync("alice", ValidPassword);

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(401);
            _userRepo.Verify(r => r.UpdateAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
            _authCache.Verify(c => c.SetAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
            _refreshRepo.Verify(r => r.AddAsync(It.IsAny<UserKinkRefreshToken>(), It.IsAny<CancellationToken>()), Times.Never);
        }
    }

    [Test]
    public async Task LoginAsync_WhenProfileIsDisabled_ShouldUseFullQueryAndAlwaysUpdate()
    {
        // Cenário: Perfil AuthIdentityLookup desligado, com LastLoginAt recente.
        // Objetivo: Mesmo comportamento de sem cache: consulta completa e UpdateAsync.
        _authCache.Setup(c => c.IsEnabled).Returns(false);
        var user = CreateIdentity(DateTime.UtcNow, DateTime.UtcNow);
        _userRepo.Setup(r => r.GetByLoginBlindIndexesAsync(It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);

        var response = await LoginAsync("alice", ValidPassword);

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            _userRepo.Verify(r => r.UpdateAsync(user, It.IsAny<CancellationToken>()), Times.Once);
            _userRepo.Verify(
                r => r.GetIdentityByLoginBlindIndexesAsync(It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>()),
                Times.Never);
            _authCache.Verify(c => c.TryGetAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()), Times.Never);
            _authCache.Verify(c => c.SetAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
        }
    }

    [TestCase("unknown")]
    [TestCase("not-an@email")]
    [TestCase(EmailAddress)]
    [TestCase("alice")]
    public async Task LoginAsync_WhenThereIsNoUserOrNoPassword_ShouldStillVerifyAgainstDummyHash(string identifier)
    {
        // Cenário: Identificador inexistente, e-mail inválido, e-mail sem conta ou conta sem senha.
        // Objetivo: Executar uma verificação de senha com hash dummy (anti-enumeração).
        _identityProtection.Setup(p => p.ComputeLoginBlindIndexes("unknown")).Returns([]);
        var passwordless = CreateIdentity(DateTime.UtcNow, null);
        passwordless.PasswordHash = null;
        _userRepo.Setup(r => r.GetIdentityByLoginBlindIndexesAsync(It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(passwordless);

        var response = await LoginAsync(identifier, ValidPassword);

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(401);
            _passwordValidator.Verify(
                v => v.Validate(It.Is<PasswordVerificationInput>(i => i.Password == ValidPassword && i.Hash.StartsWith("$2"))),
                Times.Once);
        }
    }

    private Task<ServiceResponse<LoginResponseDto>> LoginAsync(
        string identifier,
        string password) =>
        _sut.LoginAsync(new LoginDto { LoginOrEmail = identifier, Password = password });

    private void SetupDatabase(UserKink identity, UserKink? full)
    {
        _userRepo.Setup(r => r.GetIdentityByLoginBlindIndexesAsync(It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(() => CreateCopy(identity));
        _userRepo.Setup(r => r.GetByIdWithExternalLoginsAsync(15, It.IsAny<CancellationToken>())).ReturnsAsync(full);
    }

    private void SetupEntry() =>
        _authCache.Setup(c => c.TryGetAsync(15, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new AuthIdentityCacheEntry(15, [], null));

    // Cada consulta AsNoTracking devolve uma instância nova.
    private static UserKink CreateCopy(UserKink source)
    {
        var copy = CreateIdentity(source.CreatedAt, source.LastLoginAt);
        copy.PasswordHash = source.PasswordHash;
        copy.EmailHash = source.EmailHash;
        copy.IsActive = source.IsActive;
        return copy;
    }

    private static UserKink CreateIdentity(DateTime createdAt, DateTime? lastLoginAt)
    {
        var user = new UserKink
        {
            Id = 15,
            PasswordHash = BcryptHash,
            EmailHash = "legacy",
            IsActive = true,
            CreatedAt = createdAt,
            UpdatedAt = createdAt,
            LastLoginAt = lastLoginAt
        };
        user.SetLogin("alice");
        return user;
    }

    private static UserKink CreateUserWithRelations(DateTime createdAt, DateTime lastLoginAt)
    {
        var user = CreateIdentity(createdAt, lastLoginAt);
        user.ExternalLogins.Add(new UserKinkExternalLogin { Provider = ExternalIdentityProvider.Google });
        user.AcceptedTerm = new UserKinkAcceptedTerm { IsActive = true, AcceptedAtUtc = createdAt };
        return user;
    }
}
