using System.Globalization;
using System.Security.Cryptography;
using System.Text.Json;
using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Domain.Models.Checklists;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Domain.Security;
using KinkConsentManager.Core.Domain.Validators.Checklists;
using KinkConsentManager.Core.Infrastructure.Caching;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Infrastructure.Schemas;
using KinkConsentManager.Core.Service.API.DI;
using KinkConsentManager.Core.Service.Localization;
using KinkConsentManager.Core.Service.Services;
using KinkConsentManager.Core.Tests.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;
using SmartCoreHub.Core.SDK.Infrastructure.DependencyInjection;

namespace KinkConsentManager.Core.Tests.Service;

[TestFixture]
public sealed class UserKinkChecklistSharePartnerExportTests
{
    private ServiceProvider _serviceProvider = null!;
    private Mock<IUserKinkChecklistRepository> _checklistRepoMock = null!;
    private Mock<IUserKinkChecklistShareRepository> _shareRepoMock = null!;
    private Mock<IUserKinkProfileRepository> _profileRepoMock = null!;
    private Mock<IChecklistPlanLimitService> _planLimitMock = null!;
    private Mock<IChecklistSharePlanLimitService> _shareLimitMock = null!;
    private Mock<ISharedChecklistCacheService> _cacheMock = null!;
    private ISharedChecklistCacheService _realShareCache = null!;
    private IChecklistPayloadProtector _payloadProtector = null!;
    private IProfilePayloadProtector _profileProtector = null!;
    private IChecklistSchemaCatalog _schemaCatalog = null!;
    private UserKinkChecklistService _sut = null!;

    [SetUp]
    public void SetUp()
    {
        _checklistRepoMock = new Mock<IUserKinkChecklistRepository>();
        _shareRepoMock = new Mock<IUserKinkChecklistShareRepository>();
        _profileRepoMock = new Mock<IUserKinkProfileRepository>();
        _planLimitMock = new Mock<IChecklistPlanLimitService>();
        _shareLimitMock = new Mock<IChecklistSharePlanLimitService>();
        _cacheMock = new Mock<ISharedChecklistCacheService>();

        _shareLimitMock
            .Setup(s => s.CanEditShareMetadataAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);
        _shareLimitMock
            .Setup(s => s.EvaluateCreateShareAsync(It.IsAny<long>(), It.IsAny<int>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new ChecklistSharePlanLimitResult(true, false, ChecklistSharePlanLimitService.FreePlanMaxShares, 0, Array.Empty<FluentValidation.Results.ValidationFailure>()));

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
        services.AddSingleton<IAppLogger>(_ => new Mock<IAppLogger>().Object);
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
        services.AddSingleton<IChecklistSchemaCatalog>(ChecklistCatalogTestFactory.Create());
        services.AddSingleton<IChecklistAnswerKeyResolver, ChecklistAnswerKeyResolver>();
        services.AddScoped<IChecklistCompletionService, ChecklistCompletionService>();
        services.AddValidatorsFromAssemblyContaining<UpsertUserKinkChecklistRequestValidator>();
        services.AddApplicationCompression(configuration);
        services.AddKcmCrypto(configuration);

        _serviceProvider = services.BuildServiceProvider();
        _payloadProtector = _serviceProvider.GetRequiredService<IChecklistPayloadProtector>();
        _profileProtector = _serviceProvider.GetRequiredService<IProfilePayloadProtector>();
        _schemaCatalog = _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>();
        _realShareCache = new SharedChecklistCacheService(
            new TestCacheService(),
            Options.Create(new ChecklistSharingCacheOptions
            {
                Enabled = true,
                ExpirationMinutes = 15
            }));

        _sut = CreateService(_realShareCache);
    }

    [TearDown]
    public void TearDown() => _serviceProvider.Dispose();

    [Test]
    public async Task GenerateShareTokenAsync_WhenCreatedWithoutAllowPartnerExport_ShouldDefaultToTrue()
    {
        // Cenário: BE-T01 — Criar link sem informar AllowPartnerExport.
        // Objetivo: Link nasce permitindo exportação (true).
        var checklist = CreateCompletedChecklist(userKinkId: 10);
        _checklistRepoMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(checklist);
        _shareRepoMock.Setup(r => r.GetActiveByChecklistIdAsync(checklist.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkChecklistShare?)null);

        UserKinkChecklistShare? savedShare = null;
        _shareRepoMock.Setup(r => r.AddAsync(It.IsAny<UserKinkChecklistShare>(), It.IsAny<CancellationToken>()))
            .Callback<UserKinkChecklistShare, CancellationToken>((s, _) => savedShare = s)
            .ReturnsAsync((UserKinkChecklistShare s, CancellationToken _) => s);

        var response = await _sut.GenerateShareTokenAsync(10, new GenerateChecklistShareRequestDto());

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.Data!.AllowPartnerExport.Should().BeTrue();
            savedShare.Should().NotBeNull();
            savedShare!.AllowPartnerExport.Should().BeTrue();
        }
    }

    [Test]
    public async Task GenerateShareTokenAsync_WhenCreatedWithAllowPartnerExportFalse_ShouldPersistFalse()
    {
        // Cenário: BE-T02 — Criar link com AllowPartnerExport=false.
        // Objetivo: Resposta e entidade gravada ficam com false.
        var checklist = CreateCompletedChecklist(userKinkId: 10);
        _checklistRepoMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(checklist);
        _shareRepoMock.Setup(r => r.GetActiveByChecklistIdAsync(checklist.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkChecklistShare?)null);

        UserKinkChecklistShare? savedShare = null;
        _shareRepoMock.Setup(r => r.AddAsync(It.IsAny<UserKinkChecklistShare>(), It.IsAny<CancellationToken>()))
            .Callback<UserKinkChecklistShare, CancellationToken>((s, _) => savedShare = s)
            .ReturnsAsync((UserKinkChecklistShare s, CancellationToken _) => s);

        var response = await _sut.GenerateShareTokenAsync(
            10,
            new GenerateChecklistShareRequestDto(AllowPartnerExport: false));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.Data!.AllowPartnerExport.Should().BeFalse();
            savedShare.Should().NotBeNull();
            savedShare!.AllowPartnerExport.Should().BeFalse();
        }
    }

    [Test]
    public async Task GenerateShareTokenAsync_WhenTogglingActiveShare_ShouldKeepTokenInvalidateCacheAndUpdatePublicRead()
    {
        // Cenário: BE-T03 e BE-T10 — Plano gratuito alterna AllowPartnerExport em link ativo.
        // Objetivo: Token mantido, cache invalidado, leitura pública atualizada e mensagem específica.
        var checklist = CreateCompletedChecklist(userKinkId: 10);
        var originalToken = Guid.NewGuid();
        var activeShare = new UserKinkChecklistShare
        {
            Id = 70,
            UserKinkCheclistId = checklist.Id,
            UserKinkId = 10,
            ShareToken = originalToken,
            Label = "share",
            AllowPartnerExport = true,
            IsActive = true
        };
        checklist.Shares.Add(activeShare);

        _checklistRepoMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(checklist);
        _shareRepoMock.Setup(r => r.GetActiveByChecklistIdAsync(checklist.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(activeShare);
        _shareRepoMock.Setup(r => r.UpdateAsync(It.IsAny<UserKinkChecklistShare>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkChecklistShare s, CancellationToken _) => s);
        _shareRepoMock.Setup(r => r.GetActiveWithChecklistByTokenAsync(originalToken, It.IsAny<CancellationToken>()))
            .ReturnsAsync((activeShare, checklist));

        await _realShareCache.SetAsync(checklist, originalToken);

        var blockResponse = await _sut.GenerateShareTokenAsync(
            10,
            new GenerateChecklistShareRequestDto(Regenerate: false, AllowPartnerExport: false));
        var publicAfterBlock = await _sut.GetSharedByTokenAsync(originalToken);

        var allowResponse = await _sut.GenerateShareTokenAsync(
            10,
            new GenerateChecklistShareRequestDto(Regenerate: false, AllowPartnerExport: true));
        var publicAfterAllow = await _sut.GetSharedByTokenAsync(originalToken);

        using (Assert.EnterMultipleScope())
        {
            blockResponse.Success.Should().BeTrue();
            blockResponse.StatusCode.Should().Be(200);
            blockResponse.MessageKey.Should().Be(ChecklistMessageKeys.ChecklistSharePartnerExportBlocked);
            blockResponse.Data!.ShareToken.Should().Be(originalToken);
            blockResponse.Data.AllowPartnerExport.Should().BeFalse();
            publicAfterBlock.Data!.AllowPartnerExport.Should().BeFalse();

            allowResponse.Success.Should().BeTrue();
            allowResponse.MessageKey.Should().Be(ChecklistMessageKeys.ChecklistSharePartnerExportAllowed);
            allowResponse.Data!.ShareToken.Should().Be(originalToken);
            allowResponse.Data.AllowPartnerExport.Should().BeTrue();
            publicAfterAllow.Data!.AllowPartnerExport.Should().BeTrue();
        }
    }

    [TestCase(null)]
    [TestCase(true)]
    public async Task GenerateShareTokenAsync_WhenActiveShareHasSameOrMissingAllowPartnerExport_ShouldNotUpdate(bool? requestedValue)
    {
        // Cenário: BE-T04 — Link ativo com AllowPartnerExport igual ao atual ou ausente.
        // Objetivo: Não executa UpdateAsync nem invalida cache.
        var sut = CreateService(_cacheMock.Object);
        var checklist = CreateCompletedChecklist(userKinkId: 10);
        var activeShare = new UserKinkChecklistShare
        {
            Id = 71,
            UserKinkCheclistId = checklist.Id,
            UserKinkId = 10,
            ShareToken = Guid.NewGuid(),
            AllowPartnerExport = true,
            IsActive = true
        };
        _checklistRepoMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(checklist);
        _shareRepoMock.Setup(r => r.GetActiveByChecklistIdAsync(checklist.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(activeShare);

        var response = await sut.GenerateShareTokenAsync(
            10,
            new GenerateChecklistShareRequestDto(Regenerate: false, AllowPartnerExport: requestedValue));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.Data!.AllowPartnerExport.Should().BeTrue();
            _shareRepoMock.Verify(
                r => r.UpdateAsync(It.IsAny<UserKinkChecklistShare>(), It.IsAny<CancellationToken>()),
                Times.Never);
            _cacheMock.Verify(
                c => c.InvalidateAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>()),
                Times.Never);
        }
    }

    [Test]
    public async Task GenerateShareTokenAsync_WhenRegeneratingWithoutAllowPartnerExport_ShouldKeepCurrentBlockedValue()
    {
        // Cenário: BE-T05 — Regenerar link bloqueado sem informar AllowPartnerExport.
        // Objetivo: Novo token gerado, mantendo AllowPartnerExport=false.
        var checklist = CreateCompletedChecklist(userKinkId: 10);
        var oldToken = Guid.NewGuid();
        var activeShare = new UserKinkChecklistShare
        {
            Id = 72,
            UserKinkCheclistId = checklist.Id,
            UserKinkId = 10,
            ShareToken = oldToken,
            AllowPartnerExport = false,
            IsActive = true
        };
        _checklistRepoMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(checklist);
        _shareRepoMock.Setup(r => r.GetActiveByChecklistIdAsync(checklist.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(activeShare);
        _shareRepoMock.Setup(r => r.UpdateAsync(It.IsAny<UserKinkChecklistShare>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkChecklistShare s, CancellationToken _) => s);

        var response = await _sut.GenerateShareTokenAsync(
            10,
            new GenerateChecklistShareRequestDto(Regenerate: true));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.Data!.ShareToken.Should().NotBe(oldToken);
            response.Data.AllowPartnerExport.Should().BeFalse();
        }
    }

    [Test]
    public async Task GenerateShareTokenAsync_WhenRegeneratingWithAllowPartnerExport_ShouldApplyProvidedValue()
    {
        // Cenário: BE-T06 — Regenerar link bloqueado informando AllowPartnerExport=true.
        // Objetivo: Novo token gerado com AllowPartnerExport=true.
        var checklist = CreateCompletedChecklist(userKinkId: 10);
        var oldToken = Guid.NewGuid();
        var activeShare = new UserKinkChecklistShare
        {
            Id = 73,
            UserKinkCheclistId = checklist.Id,
            UserKinkId = 10,
            ShareToken = oldToken,
            AllowPartnerExport = false,
            IsActive = true
        };
        _checklistRepoMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(checklist);
        _shareRepoMock.Setup(r => r.GetActiveByChecklistIdAsync(checklist.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(activeShare);
        _shareRepoMock.Setup(r => r.UpdateAsync(It.IsAny<UserKinkChecklistShare>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkChecklistShare s, CancellationToken _) => s);

        var response = await _sut.GenerateShareTokenAsync(
            10,
            new GenerateChecklistShareRequestDto(Regenerate: true, AllowPartnerExport: true));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.Data!.ShareToken.Should().NotBe(oldToken);
            response.Data.AllowPartnerExport.Should().BeTrue();
        }
    }

    [Test]
    public async Task GenerateShareTokenAsync_WhenChangingProfileAndAllowPartnerExportTogether_ShouldApplyBothAndInvalidateOnce()
    {
        // Cenário: BE-T09 — Alterar IncludeProfile e AllowPartnerExport no mesmo pedido.
        // Objetivo: Ambos são aplicados em uma única gravação e uma única invalidação de cache (RN-02), com mensagem ShareEnabled.
        var sut = CreateService(_cacheMock.Object);
        var checklist = CreateCompletedChecklist(userKinkId: 10);
        var profile = CreateProfile(userKinkId: 10, "NickV1");
        var token = Guid.NewGuid();
        var activeShare = new UserKinkChecklistShare
        {
            Id = 74,
            UserKinkCheclistId = checklist.Id,
            UserKinkId = 10,
            ShareToken = token,
            IncludeProfile = false,
            AllowPartnerExport = true,
            IsActive = true
        };

        _checklistRepoMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(checklist);
        _shareRepoMock.Setup(r => r.GetActiveByChecklistIdAsync(checklist.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(activeShare);
        _profileRepoMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(profile);
        _shareRepoMock.Setup(r => r.UpdateAsync(It.IsAny<UserKinkChecklistShare>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkChecklistShare s, CancellationToken _) => s);

        var response = await sut.GenerateShareTokenAsync(
            10,
            new GenerateChecklistShareRequestDto(Regenerate: false, IncludeProfile: true, AllowPartnerExport: false));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.MessageKey.Should().Be(ChecklistMessageKeys.ChecklistShareEnabled);
            response.Data!.IncludeProfile.Should().BeTrue();
            response.Data.AllowPartnerExport.Should().BeFalse();
            _shareRepoMock.Verify(
                r => r.UpdateAsync(It.IsAny<UserKinkChecklistShare>(), It.IsAny<CancellationToken>()),
                Times.Once);
            _cacheMock.Verify(
                c => c.InvalidateAsync(token, CancellationToken.None),
                Times.Once);
        }
    }

    [Test]
    public async Task GenerateShareTokenAsync_WhenFreePlanReusesExpiredBlockedShareWithoutField_ShouldResetAllowPartnerExportToTrue()
    {
        // Cenário: BE-T14 — Plano gratuito reaproveita linha anterior que estava bloqueada e vencida.
        // Objetivo: Novo link criado sem informar o campo nasce com AllowPartnerExport=true (RN-05).
        var checklist = CreateCompletedChecklist(userKinkId: 10);
        var oldShare = new UserKinkChecklistShare
        {
            Id = 75,
            UserKinkCheclistId = checklist.Id,
            UserKinkId = 10,
            ShareToken = Guid.NewGuid(),
            AllowPartnerExport = false,
            ExpiresAtUtc = DateTime.UtcNow.AddDays(-2),
            IsActive = false
        };

        _checklistRepoMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(checklist);
        _shareRepoMock.Setup(r => r.GetActiveByChecklistIdAsync(checklist.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkChecklistShare?)null);
        _shareRepoMock.Setup(r => r.GetLatestByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(oldShare);
        _shareRepoMock.Setup(r => r.UpdateAsync(It.IsAny<UserKinkChecklistShare>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkChecklistShare s, CancellationToken _) => s);

        var response = await _sut.GenerateShareTokenAsync(10, new GenerateChecklistShareRequestDto());

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.Data!.AllowPartnerExport.Should().BeTrue();
            oldShare.AllowPartnerExport.Should().BeTrue();
        }
    }

    [Test]
    public async Task GenerateShareTokenAsync_WhenChangingOnlyAllowPartnerExport_ShouldNotRecaptureProfileSnapshot()
    {
        // Cenário: BE-T15 — Perfil foi editado após o link; dono altera apenas AllowPartnerExport.
        // Objetivo: Snapshot do perfil permanece idêntico e repositório de perfil não é consultado (RN-06).
        var checklist = CreateCompletedChecklist(userKinkId: 10);
        var originalProfile = CreateProfile(userKinkId: 10, "OriginalNick");
        var originalSnapshot = SharedProfileSnapshot.FromMetadata(
            "OriginalNick",
            _profileProtector.UnprotectMetadata(originalProfile.MetadataProtected!, 10),
            DateTime.UtcNow.AddHours(-2));
        var payloadId = Guid.NewGuid();
        var originalProtected = _profileProtector.ProtectSnapshot(originalSnapshot, payloadId, 10, out var kekVersion);

        var activeShare = new UserKinkChecklistShare
        {
            Id = 76,
            UserKinkCheclistId = checklist.Id,
            UserKinkId = 10,
            ShareToken = Guid.NewGuid(),
            IncludeProfile = true,
            AllowPartnerExport = true,
            PayloadId = payloadId,
            ProfileSnapshotProtected = originalProtected,
            ProfileSnapshotFormat = 1,
            ProfileSnapshotKekVersion = kekVersion,
            IsActive = true
        };

        var updatedProfile = CreateProfile(userKinkId: 10, "EditedNick");
        _checklistRepoMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(checklist);
        _shareRepoMock.Setup(r => r.GetActiveByChecklistIdAsync(checklist.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(activeShare);
        _profileRepoMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(updatedProfile);
        _shareRepoMock.Setup(r => r.UpdateAsync(It.IsAny<UserKinkChecklistShare>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkChecklistShare s, CancellationToken _) => s);

        var response = await _sut.GenerateShareTokenAsync(
            10,
            new GenerateChecklistShareRequestDto(Regenerate: false, AllowPartnerExport: false));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.Data!.AllowPartnerExport.Should().BeFalse();
            activeShare.ProfileSnapshotProtected.Should().Be(originalProtected);
            _profileRepoMock.Verify(
                r => r.GetByUserKinkIdAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()),
                Times.Never);
        }
    }

    [Test]
    public async Task GenerateShareTokenAsync_WhenProfileMissingAndAllowPartnerExportDiffers_ShouldReturn422WithoutChangingShare()
    {
        // Cenário: BE-T16 — Pedido tenta incluir perfil inexistente e alterar AllowPartnerExport juntos.
        // Objetivo: Retorna 422 e nenhuma das alterações é aplicada no link.
        var checklist = CreateCompletedChecklist(userKinkId: 10);
        var activeShare = new UserKinkChecklistShare
        {
            Id = 77,
            UserKinkCheclistId = checklist.Id,
            UserKinkId = 10,
            ShareToken = Guid.NewGuid(),
            IncludeProfile = false,
            AllowPartnerExport = true,
            IsActive = true
        };

        _checklistRepoMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(checklist);
        _shareRepoMock.Setup(r => r.GetActiveByChecklistIdAsync(checklist.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(activeShare);
        _profileRepoMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkProfile?)null);

        var response = await _sut.GenerateShareTokenAsync(
            10,
            new GenerateChecklistShareRequestDto(Regenerate: false, IncludeProfile: true, AllowPartnerExport: false));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeFalse();
            response.StatusCode.Should().Be(422);
            activeShare.AllowPartnerExport.Should().BeTrue();
            activeShare.IncludeProfile.Should().BeFalse();
            _shareRepoMock.Verify(
                r => r.UpdateAsync(It.IsAny<UserKinkChecklistShare>(), It.IsAny<CancellationToken>()),
                Times.Never);
        }
    }

    [TestCase("en-US")]
    [TestCase("pt-BR")]
    [TestCase("es-ES")]
    public void ChecklistMessages_ShouldContainPartnerExportKeysInAllSupportedCultures(string cultureName)
    {
        // Cenário: BE-T12 — Validar localização das 2 chaves novas nos 3 idiomas suportados.
        // Objetivo: Nenhuma chave volta vazia ou igual ao próprio nome da chave.
        var previous = CultureInfo.CurrentUICulture;
        try
        {
            CultureInfo.CurrentUICulture = new CultureInfo(cultureName);
            using var scope = _serviceProvider.CreateScope();
            var messages = scope.ServiceProvider.GetRequiredService<IValidationMessageService>();

            var allowed = messages.GetMessage(ChecklistMessageKeys.ChecklistSharePartnerExportAllowed, string.Empty);
            var blocked = messages.GetMessage(ChecklistMessageKeys.ChecklistSharePartnerExportBlocked, string.Empty);

            using (Assert.EnterMultipleScope())
            {
                allowed.Should().NotBeNullOrWhiteSpace().And.NotBe(ChecklistMessageKeys.ChecklistSharePartnerExportAllowed);
                blocked.Should().NotBeNullOrWhiteSpace().And.NotBe(ChecklistMessageKeys.ChecklistSharePartnerExportBlocked);
            }
        }
        finally
        {
            CultureInfo.CurrentUICulture = previous;
        }
    }

    private UserKinkChecklistService CreateService(ISharedChecklistCacheService cacheService) =>
        new(
            new UserKinkChecklistPersistenceDependencies(
                _checklistRepoMock.Object,
                _shareRepoMock.Object,
                cacheService,
                _profileRepoMock.Object),
            new UserKinkChecklistPolicyDependencies(
                _payloadProtector,
                _serviceProvider.GetRequiredService<IChecklistCompletionService>(),
                _planLimitMock.Object,
                _shareLimitMock.Object,
                new ChecklistProfilePrefillService(
                    _profileRepoMock.Object,
                    _profileProtector,
                    _serviceProvider.GetRequiredService<IChecklistAnswerKeyResolver>(),
                    new Mock<IAppLogger>().Object)),
            new UserKinkChecklistValidationDependencies(
                _serviceProvider.GetRequiredService<IValidator<UpsertUserKinkChecklistRequestDto>>(),
                _serviceProvider.GetRequiredService<IValidator<StartNewUserKinkChecklistRequestDto>>(),
                _serviceProvider.GetRequiredService<IValidator<GenerateChecklistShareRequestDto>>(),
                _serviceProvider.GetRequiredService<IValidator<UpdateChecklistShareMetadataRequestDto>>(),
                _serviceProvider.GetRequiredService<IValidationMessageService>(),
                _serviceProvider.GetRequiredService<IErrorGetLocalizationService>()),
            new UserKinkChecklistFormatDependencies(
                _schemaCatalog,
                _serviceProvider.GetRequiredService<IChecklistAnswerKeyResolver>(),
                Options.Create(new ChecklistFormatOptions())),
            new Mock<IAppLogger>().Object,
            _profileProtector);

    private UserKinkCheclist CreateCompletedChecklist(long userKinkId)
    {
        var schema = _schemaCatalog.GetSchema("1.0.0")!;
        var map = new Dictionary<string, object>(StringComparer.Ordinal);
        foreach (var item in schema.Items)
        {
            map[item.Id] = item.Type switch
            {
                ChecklistQuestionType.ScaleMatrix => new { primaryScale = "enjoy" },
                ChecklistQuestionType.SingleChoice => new { selectedOption = item.Options[0].LegacyId },
                ChecklistQuestionType.MultipleChoice => new { selectedOptions = new[] { item.Options[0].LegacyId } },
                ChecklistQuestionType.RestrictedText => new { customText = "Safe" },
                _ => new { primaryScale = "not_applicable" }
            };
        }

        var payloadId = Guid.NewGuid();
        var protectedAnswers = _payloadProtector.ProtectEnvelope(
            JsonSerializer.Serialize(map),
            EnvelopeAadContext.Create(KcmCryptoConventions.ChecklistKind, payloadId, userKinkId),
            out var kekVersion);
        var owner = new UserKink { Id = userKinkId, PayloadId = Guid.NewGuid(), IsActive = true, PasswordHash = "hash" };
        owner.SetLogin($"login_{userKinkId}");

        return new UserKinkCheclist
        {
            Id = 500,
            PayloadId = payloadId,
            KekVersion = kekVersion,
            UserKinkId = userKinkId,
            SchemaVersion = "1.0.0",
            Language = "pt-BR",
            AnswersJsonProtected = protectedAnswers,
            ClientUpdatedAtUtc = DateTime.UtcNow,
            Version = 1,
            Status = ChecklistCompletionStatusType.Completed,
            CompletedAtUtc = DateTime.UtcNow,
            IsActive = true,
            IsCurrent = true,
            UserKink = owner
        };
    }

    private UserKinkProfile CreateProfile(long userKinkId, string displayName)
    {
        var userPayloadId = Guid.NewGuid();
        var metadata = new UserKinkProfileMetadata
        {
            Roles = ["top"],
            PainTolerance = ProfilePainToleranceType.Medium,
            TheoreticalExperience = ProfileExperienceLevelType.Years0To3,
            PracticalExperience = ProfileExperienceLevelType.Years0To3,
            RelationshipTypes = [new ProfileRelationshipType { Kind = ProfileRelationshipTypeKindType.Monogamy }],
            Locations = [new ProfileLocation { Kind = ProfileLocationKindType.Private }],
            InterestCategories = [new ProfileInterestCategory { Kind = ProfileInterestCategoryKindType.Bondage }]
        };

        return new UserKinkProfile
        {
            Id = 99,
            UserKinkId = userKinkId,
            DisplayNameProtected = _profileProtector.ProtectText(
                displayName,
                EnvelopeAadContext.Create(KcmCryptoConventions.DisplayNameKind, userPayloadId, userKinkId),
                out var kekVersion),
            MetadataProtected = _profileProtector.ProtectMetadata(metadata, userKinkId, out _),
            PayloadFormat = 1,
            KekVersion = kekVersion,
            IsActive = true,
            UserKink = new UserKink { Id = userKinkId, PayloadId = userPayloadId, IsActive = true }
        };
    }
}
