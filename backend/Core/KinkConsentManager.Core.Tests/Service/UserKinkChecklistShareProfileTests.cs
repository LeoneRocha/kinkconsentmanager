using System.Globalization;
using System.Security.Cryptography;
using System.Text.Json;
using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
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
using SmartCoreHub.Core.SDK.Infrastructure.DependencyInjection;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;

namespace KinkConsentManager.Core.Tests.Service;

[TestFixture]
public sealed class UserKinkChecklistShareProfileTests
{
    private ServiceProvider _serviceProvider = null!;
    private Mock<IUserKinkChecklistRepository> _checklistRepoMock = null!;
    private Mock<IUserKinkChecklistShareRepository> _shareRepoMock = null!;
    private Mock<IUserKinkProfileRepository> _profileRepoMock = null!;
    private Mock<IChecklistPlanLimitService> _planLimitMock = null!;
    private Mock<IChecklistSharePlanLimitService> _shareLimitMock = null!;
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

        _shareLimitMock
            .Setup(s => s.CanEditShareMetadataAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);
        _shareLimitMock
            .Setup(s => s.EvaluateCreateShareAsync(It.IsAny<long>(), It.IsAny<int>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new ChecklistSharePlanLimitResult(true, false, 1, 0, Array.Empty<FluentValidation.Results.ValidationFailure>()));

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

        _sut = new UserKinkChecklistService(
            new UserKinkChecklistPersistenceDependencies(
                _checklistRepoMock.Object,
                _shareRepoMock.Object,
                _realShareCache,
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
    }

    [TearDown]
    public void TearDown() => _serviceProvider.Dispose();

    [Test]
    public async Task GenerateShareTokenAsync_WhenIncludeProfileTrueWithoutProfile_ShouldReturn422AndNotCreateShare()
    {
        var checklist = CreateCompletedChecklist(10);
        _checklistRepoMock
            .Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(checklist);
        _shareRepoMock
            .Setup(r => r.GetActiveByChecklistIdAsync(checklist.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkChecklistShare?)null);
        _profileRepoMock
            .Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkProfile?)null);

        var response = await _sut.GenerateShareTokenAsync(
            10,
            new GenerateChecklistShareRequestDto(Regenerate: false, IncludeProfile: true));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeFalse();
            response.StatusCode.Should().Be(422);
            response.MessageKey.Should().Be(ProfileMessageKeys.ProfileRequiredForShareInclude);
        }

        _shareRepoMock.Verify(
            r => r.AddAsync(It.IsAny<UserKinkChecklistShare>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task GenerateShareTokenAsync_WhenIncludeProfileFalse_ShouldNotReadProfileAndLeaveSnapshotNull()
    {
        var checklist = CreateCompletedChecklist(10);
        UserKinkChecklistShare? savedShare = null;

        _checklistRepoMock
            .Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(checklist);
        _shareRepoMock
            .Setup(r => r.GetActiveByChecklistIdAsync(checklist.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkChecklistShare?)null);
        _shareRepoMock
            .Setup(r => r.CountActiveByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(0);
        _shareRepoMock
            .Setup(r => r.AddAsync(It.IsAny<UserKinkChecklistShare>(), It.IsAny<CancellationToken>()))
            .Callback<UserKinkChecklistShare, CancellationToken>((s, _) => savedShare = s)
            .ReturnsAsync((UserKinkChecklistShare s, CancellationToken _) => s);

        var response = await _sut.GenerateShareTokenAsync(
            10,
            new GenerateChecklistShareRequestDto(Regenerate: false, IncludeProfile: false));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.Data!.IncludeProfile.Should().BeFalse();
            savedShare.Should().NotBeNull();
            savedShare!.IncludeProfile.Should().BeFalse();
            savedShare.ProfileSnapshotProtected.Should().BeNull();
        }

        _profileRepoMock.Verify(
            r => r.GetByUserKinkIdAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task GenerateAndGetShared_WhenIncludeProfileTrue_ShouldPersistAndCacheZeroPiiSnapshot()
    {
        var checklist = CreateCompletedChecklist(10);
        var profile = CreateProfile(10, "LunaSafe");
        UserKinkChecklistShare? savedShare = null;

        _checklistRepoMock
            .Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(checklist);
        _shareRepoMock
            .Setup(r => r.GetActiveByChecklistIdAsync(checklist.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkChecklistShare?)null);
        _shareRepoMock
            .Setup(r => r.CountActiveByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(0);
        _profileRepoMock
            .Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(profile);
        _shareRepoMock
            .Setup(r => r.AddAsync(It.IsAny<UserKinkChecklistShare>(), It.IsAny<CancellationToken>()))
            .Callback<UserKinkChecklistShare, CancellationToken>((s, _) => savedShare = s)
            .ReturnsAsync((UserKinkChecklistShare s, CancellationToken _) => s);

        var genRes = await _sut.GenerateShareTokenAsync(
            10,
            new GenerateChecklistShareRequestDto(Regenerate: false, IncludeProfile: true));

        genRes.Success.Should().BeTrue();
        genRes.Data!.IncludeProfile.Should().BeTrue();
        savedShare!.IncludeProfile.Should().BeTrue();
        savedShare.ProfileSnapshotProtected.Should().NotBeNullOrEmpty();
        var savedSnapshot = _profileProtector.UnprotectSnapshot(savedShare.ProfileSnapshotProtected!, savedShare.PayloadId, savedShare.UserKinkId);
        savedSnapshot!.DisplayName.Should().Be("LunaSafe");

        _shareRepoMock
            .Setup(r => r.GetActiveWithChecklistByTokenAsync(savedShare.ShareToken, It.IsAny<CancellationToken>()))
            .ReturnsAsync((savedShare, checklist));

        // 1a chamada (DB -> grava no cache) e 2a chamada (cache hit preservando snapshot)
        var firstPublic = await _sut.GetSharedByTokenAsync(savedShare.ShareToken);
        var secondPublic = await _sut.GetSharedByTokenAsync(savedShare.ShareToken);

        using (Assert.EnterMultipleScope())
        {
            firstPublic.Success.Should().BeTrue();
            firstPublic.Data!.Owner.Should().Be("LunaSafe");
            firstPublic.Data.Profile.Should().NotBeNull();
            firstPublic.Data.Profile!.DisplayName.Should().Be("LunaSafe");
            JsonSerializer.Serialize(firstPublic.Data.Profile).Should().NotContainEquivalentOf("roles");
            firstPublic.Data.Profile.PainTolerance.Should().Be(ProfilePainToleranceType.Medium);
            secondPublic.Success.Should().BeTrue();
            secondPublic.Data!.Profile.Should().NotBeNull();
            secondPublic.Data.Profile!.DisplayName.Should().Be("LunaSafe");
        }

        _shareRepoMock.Verify(
            r => r.GetActiveWithChecklistByTokenAsync(savedShare.ShareToken, It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Test]
    public async Task GenerateShareTokenAsync_WithNullIncludeProfileAndProfileDefaultTrue_ShouldCaptureSnapshot()
    {
        var checklist = CreateCompletedChecklist(userKinkId: 10);
        var profile = CreateProfile(userKinkId: 10, "DefaultActive", includeProfileInShareByDefault: true);

        _checklistRepoMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(checklist);
        _shareRepoMock.Setup(r => r.GetActiveByChecklistIdAsync(checklist.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkChecklistShare?)null);
        _profileRepoMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(profile);

        UserKinkChecklistShare? savedShare = null;
        _shareRepoMock.Setup(r => r.AddAsync(It.IsAny<UserKinkChecklistShare>(), It.IsAny<CancellationToken>()))
            .Callback<UserKinkChecklistShare, CancellationToken>((s, _) => savedShare = s)
            .ReturnsAsync((UserKinkChecklistShare s, CancellationToken _) => s);

        var response = await _sut.GenerateShareTokenAsync(10, new GenerateChecklistShareRequestDto());

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.Data!.IncludeProfile.Should().BeTrue();
            savedShare.Should().NotBeNull();
            savedShare!.IncludeProfile.Should().BeTrue();
            savedShare.ProfileSnapshotProtected.Should().NotBeNullOrEmpty();
            var savedSnapshot = _profileProtector.UnprotectSnapshot(savedShare.ProfileSnapshotProtected!, savedShare.PayloadId, savedShare.UserKinkId);
            savedSnapshot!.DisplayName.Should().Be("DefaultActive");
        }
    }

    [Test]
    public async Task GenerateShareTokenAsync_WithFalseIncludeProfileAndProfileDefaultTrue_ShouldOptOut()
    {
        var checklist = CreateCompletedChecklist(userKinkId: 10);
        var profile = CreateProfile(userKinkId: 10, "DefaultActive", includeProfileInShareByDefault: true);

        _checklistRepoMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(checklist);
        _shareRepoMock.Setup(r => r.GetActiveByChecklistIdAsync(checklist.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkChecklistShare?)null);
        _profileRepoMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(profile);

        UserKinkChecklistShare? savedShare = null;
        _shareRepoMock.Setup(r => r.AddAsync(It.IsAny<UserKinkChecklistShare>(), It.IsAny<CancellationToken>()))
            .Callback<UserKinkChecklistShare, CancellationToken>((s, _) => savedShare = s)
            .ReturnsAsync((UserKinkChecklistShare s, CancellationToken _) => s);

        var response = await _sut.GenerateShareTokenAsync(
            10,
            new GenerateChecklistShareRequestDto(IncludeProfile: false));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.Data!.IncludeProfile.Should().BeFalse();
            savedShare.Should().NotBeNull();
            savedShare!.IncludeProfile.Should().BeFalse();
            savedShare.ProfileSnapshotProtected.Should().BeNull();
        }
    }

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

    private UserKinkProfile CreateProfile(
        long userKinkId,
        string displayName,
        bool includeProfileInShareByDefault = false)
    {
        var userPayloadId = Guid.NewGuid();
        var metadata = new UserKinkProfileMetadata
        {
            Roles = ["top", "switch"],
            PainTolerance = ProfilePainToleranceType.Medium,
            TheoreticalExperience = ProfileExperienceLevelType.Years0To3,
            PracticalExperience = ProfileExperienceLevelType.Custom,
            PracticalExperienceYears = 4,
            RelationshipTypes = [new ProfileRelationshipType { Kind = ProfileRelationshipTypeKindType.Monogamy }],
            Locations = [new ProfileLocation { Kind = ProfileLocationKindType.Private }],
            InterestCategories = [new ProfileInterestCategory { Kind = ProfileInterestCategoryKindType.Bondage }],
            IncludeProfileInShareByDefault = includeProfileInShareByDefault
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
