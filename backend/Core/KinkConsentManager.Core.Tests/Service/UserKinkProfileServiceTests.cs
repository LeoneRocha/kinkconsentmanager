using System.Globalization;
using System.Security.Cryptography;
using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Compression;
using KinkConsentManager.Core.Domain.DTOs.Profiles;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Domain.Models.Checklists;
using KinkConsentManager.Core.Domain.Security;
using KinkConsentManager.Core.Domain.Validators.Profiles;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Service.Localization;
using KinkConsentManager.Core.Service.Security;
using KinkConsentManager.Core.Service.Services;
using KinkConsentManager.Core.Tests.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Compression;
using SmartCoreHub.Core.SDK.Infrastructure.DependencyInjection;
using SmartCoreHub.Core.SDK.Service.Compression.DI;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;
using SmartCoreHub.Core.SDK.Service.Security.Protection;

namespace KinkConsentManager.Core.Tests.Service;

[TestFixture]
public sealed class UserKinkProfileServiceTests
{
    private const string RemovedQuestionUid = "question_0609eec6-567b-40e4-8c84-214e77d9b9ca";

    private ServiceProvider _serviceProvider = null!;
    private Mock<IUserKinkProfileRepository> _profileRepositoryMock = null!;
    private Mock<IUserKinkRepository> _userRepositoryMock = null!;
    private Mock<IAppLogger> _loggerMock = null!;
    private ProfilePayloadProtector _profileProtector = null!;
    private UserKinkProfileService _sut = null!;

    [SetUp]
    public void SetUp()
    {
        _profileRepositoryMock = new Mock<IUserKinkProfileRepository>();
        _userRepositoryMock = new Mock<IUserKinkRepository>();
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
                    new CultureInfo("pt-BR")
                ];
            },
            typeof(KinkConsentManagerDbContext).Assembly,
            "KinkConsentManager.Core.Infrastructure.Localization.Resources");
        services.AddScoped<IValidationMessageService, ValidationMessageService>();
        services.AddScoped<IErrorGetLocalizationService>(sp =>
            (ValidationMessageService)sp.GetRequiredService<IValidationMessageService>());
        services.AddValidatorsFromAssemblyContaining<UpsertUserKinkProfileRequestValidator>();
        services.AddSingleton<IChecklistSchemaCatalog>(ChecklistCatalogTestFactory.Create());
        services.AddSingleton<IChecklistAnswerKeyResolver, ChecklistAnswerKeyResolver>();
        services.AddCompressionServices();
        services.AddSingleton<IAppLogger>(_ => _loggerMock.Object);

        _serviceProvider = services.BuildServiceProvider();

        var crypto = new CryptoKeyRingOptions
        {
            Pepper = new KeyRingOptions
            {
                CurrentVersion = 1,
                Keys = new Dictionary<string, string> { ["1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)) }
            },
            Kek = new KeyRingOptions
            {
                CurrentVersion = 1,
                Keys = new Dictionary<string, string> { ["1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)) }
            }
        };
        var cipher = new EnvelopePayloadCipher(
            new ConfigurationVersionedKeyProvider(Options.Create(crypto)),
            _serviceProvider.GetRequiredService<ICompressionService>(), KcmCryptoConventions.CreateEnvelopeOptions());
        _profileProtector = new ProfilePayloadProtector(cipher, Options.Create(new ApplicationCompressionOptions()));

        _sut = new UserKinkProfileService(
            _profileRepositoryMock.Object,
            _userRepositoryMock.Object,
            new UserKinkProfileValidationDependencies(
                _serviceProvider.GetRequiredService<IValidator<UpsertUserKinkProfileRequestDto>>(),
                _serviceProvider.GetRequiredService<IValidationMessageService>(),
                _serviceProvider.GetRequiredService<IErrorGetLocalizationService>(),
                _serviceProvider.GetRequiredService<IChecklistAnswerKeyResolver>()),
            _loggerMock.Object,
            _profileProtector);
    }

    [TearDown]
    public void TearDown() => _serviceProvider.Dispose();

    [Test]
    public async Task GetAsync_WhenProfileMissing_ShouldReturn404()
    {
        _profileRepositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkProfile?)null);

        var response = await _sut.GetAsync(10);

        response.Success.Should().BeFalse();
        response.StatusCode.Should().Be(404);
        response.MessageKey.Should().Be(ProfileMessageKeys.ProfileNotFound);
    }

    [Test]
    public async Task UpsertAsync_WhenCreating_ShouldPersistAndReturnAccountEnums()
    {
        var user = CreateUser(10);
        _userRepositoryMock
            .Setup(r => r.GetByIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        _profileRepositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkProfile?)null);
        UserKinkProfile? persisted = null;
        _profileRepositoryMock
            .Setup(r => r.AddAsync(It.IsAny<UserKinkProfile>(), It.IsAny<CancellationToken>()))
            .Callback((UserKinkProfile entity, CancellationToken _) => persisted = entity)
            .ReturnsAsync((UserKinkProfile entity, CancellationToken _) =>
            {
                entity.Id = 99;
                return entity;
            });

        var response = await _sut.UpsertAsync(10, CreateValidRequest("Alice"));

        response.Success.Should().BeTrue();
        response.StatusCode.Should().Be(200);
        response.MessageKey.Should().Be(ProfileMessageKeys.ProfileSaved);
        response.Data!.Id.Should().Be(99);
        response.Data.DisplayName.Should().Be("Alice");
        persisted.Should().NotBeNull();
        persisted!.DisplayNameUnProtected.Should().Be("Alice");
        persisted.DisplayNameProtected.Should().StartWith("KCM1:");
        response.Data.AccountKind.Should().Be(AccountKind.General);
        response.Data.PlanTier.Should().Be(PlanTier.Free);
    }

    [Test]
    public async Task UpsertAsync_WhenUpdating_ShouldKeepSameId()
    {
        var user = CreateUser(10);
        var existing = new UserKinkProfile
        {
            Id = 55,
            UserKinkId = 10,
            MetadataProtected = _profileProtector.ProtectMetadata(new UserKinkProfileMetadata(), 10, out _),
            DisplayNameProtected = _profileProtector.ProtectText("Old", EnvelopeAadContext.Create(KcmCryptoConventions.DisplayNameKind, user.PayloadId, 10), out _),
            IsActive = true,
            UserKink = user
        };

        _userRepositoryMock
            .Setup(r => r.GetByIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        _profileRepositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(existing);
        _profileRepositoryMock
            .Setup(r => r.UpdateAsync(It.IsAny<UserKinkProfile>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkProfile entity, CancellationToken _) => entity);

        var response = await _sut.UpsertAsync(10, CreateValidRequest("NewNick"));

        response.Success.Should().BeTrue();
        response.Data!.Id.Should().Be(55);
        response.Data.DisplayName.Should().Be("NewNick");
    }

    [Test]
    public async Task UpsertAsync_WhenInvalid_ShouldReturn422()
    {
        var response = await _sut.UpsertAsync(10, CreateValidRequest(" ") with { Roles = [] });

        response.Success.Should().BeFalse();
        response.StatusCode.Should().Be(422);
        response.MessageKey.Should().Be(ProfileMessageKeys.ProfileValidationFailed);
    }

    [Test]
    public async Task UpsertAsync_WhenIncludeProfileInShareByDefaultTrue_ShouldPersistAndReturnIt()
    {
        _userRepositoryMock.Setup(r => r.GetByIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(CreateUser(10));
        _profileRepositoryMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkProfile?)null);
        _profileRepositoryMock.Setup(r => r.AddAsync(It.IsAny<UserKinkProfile>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkProfile e, CancellationToken _) =>
            {
                e.Id = 77;
                return e;
            });

        var response = await _sut.UpsertAsync(
            10,
            CreateValidRequest("DefaultOn") with { IncludeProfileInShareByDefault = true });

        response.Success.Should().BeTrue();
        response.Data!.IncludeProfileInShareByDefault.Should().BeTrue();
        _profileRepositoryMock.Verify(
            r => r.AddAsync(
                It.Is<UserKinkProfile>(p =>
                    !string.IsNullOrEmpty(p.MetadataProtected)
                    && _profileProtector.UnprotectMetadata(p.MetadataProtected, 10).IncludeProfileInShareByDefault),
                It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [TestCase(100)]
    [TestCase(-1)]
    [TestCase(null)]
    public async Task UpsertAsync_WhenCustomExperienceYearsExceeds99OrNegative_ShouldReturn422(int? invalidYears)
    {
        var response = await _sut.UpsertAsync(
            10,
            CreateValidRequest("Nick") with
            {
                TheoreticalExperience = ProfileExperienceLevelType.Custom,
                TheoreticalExperienceYears = invalidYears
            });

        response.Success.Should().BeFalse();
        response.StatusCode.Should().Be(422);
        response.MessageKey.Should().Be(ProfileMessageKeys.ProfileValidationFailed);
    }

    [TestCase(0)]
    [TestCase(99)]
    public async Task UpsertAsync_WhenCustomExperienceYearsInRange_ShouldSucceed(int validYears)
    {
        _userRepositoryMock.Setup(r => r.GetByIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(CreateUser(10));
        _profileRepositoryMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkProfile?)null);
        _profileRepositoryMock.Setup(r => r.AddAsync(It.IsAny<UserKinkProfile>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkProfile e, CancellationToken _) => e);

        var response = await _sut.UpsertAsync(
            10,
            CreateValidRequest("Nick") with
            {
                TheoreticalExperience = ProfileExperienceLevelType.Custom,
                TheoreticalExperienceYears = validYears,
                PracticalExperience = ProfileExperienceLevelType.Custom,
                PracticalExperienceYears = validYears
            });

        response.Success.Should().BeTrue();
        response.Data!.TheoreticalExperienceYears.Should().Be(validYears);
        response.Data.PracticalExperienceYears.Should().Be(validYears);
    }

    [Test]
    public async Task UpsertAsync_WhenFreePlanHas3CustomItemsAtMaxLength_ShouldSucceed()
    {
        var longText = new string('a', UpsertUserKinkProfileRequestValidator.CustomTextMaxLength);
        _userRepositoryMock.Setup(r => r.GetByIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(CreateUser(10));
        _profileRepositoryMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkProfile?)null);
        _profileRepositoryMock.Setup(r => r.AddAsync(It.IsAny<UserKinkProfile>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkProfile e, CancellationToken _) => e);

        var response = await _sut.UpsertAsync(
            10,
            CreateValidRequest("Nick") with
            {
                RelationshipTypes =
                [
                    new ProfileRelationshipType { Kind = ProfileRelationshipTypeKindType.Custom, CustomText = longText },
                    new ProfileRelationshipType { Kind = ProfileRelationshipTypeKindType.Custom, CustomText = "Acordo B" },
                    new ProfileRelationshipType { Kind = ProfileRelationshipTypeKindType.Custom, CustomText = "Acordo C" }
                ],
                Locations =
                [
                    new ProfileLocation { Kind = ProfileLocationKindType.Custom, CustomText = "Local 1" },
                    new ProfileLocation { Kind = ProfileLocationKindType.Custom, CustomText = "Local 2" },
                    new ProfileLocation { Kind = ProfileLocationKindType.Custom, CustomText = "Local 3" }
                ],
                InterestCategories =
                [
                    new ProfileInterestCategory { Kind = ProfileInterestCategoryKindType.Custom, CustomText = "Interesse 1" },
                    new ProfileInterestCategory { Kind = ProfileInterestCategoryKindType.Custom, CustomText = "Interesse 2" },
                    new ProfileInterestCategory { Kind = ProfileInterestCategoryKindType.Custom, CustomText = "Interesse 3" }
                ]
            });

        response.Success.Should().BeTrue();
        response.Data!.RelationshipTypes.Should().HaveCount(3);
        response.Data.Locations.Should().HaveCount(3);
        response.Data.InterestCategories.Should().HaveCount(3);
    }

    [Test]
    public async Task UpsertAsync_WhenFreePlanHasMoreThan3CustomItems_ShouldReturn422()
    {
        _userRepositoryMock.Setup(r => r.GetByIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(CreateUser(10));

        var response = await _sut.UpsertAsync(
            10,
            CreateValidRequest("Nick") with
            {
                Locations =
                [
                    new ProfileLocation { Kind = ProfileLocationKindType.Custom, CustomText = "L1" },
                    new ProfileLocation { Kind = ProfileLocationKindType.Custom, CustomText = "L2" },
                    new ProfileLocation { Kind = ProfileLocationKindType.Custom, CustomText = "L3" },
                    new ProfileLocation { Kind = ProfileLocationKindType.Custom, CustomText = "L4" }
                ]
            });

        response.Success.Should().BeFalse();
        response.StatusCode.Should().Be(422);
        response.MessageKey.Should().Be(ProfileMessageKeys.ProfileValidationFailed);
    }

    [Test]
    public async Task UpsertAsync_WhenPaidPlanHasMoreThan3CustomItems_ShouldSucceed()
    {
        var paidUser = CreateUser(10);
        paidUser.PlanTier = PlanTier.Paid;
        _userRepositoryMock.Setup(r => r.GetByIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(paidUser);
        _profileRepositoryMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkProfile?)null);
        _profileRepositoryMock.Setup(r => r.AddAsync(It.IsAny<UserKinkProfile>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkProfile e, CancellationToken _) => e);

        var response = await _sut.UpsertAsync(
            10,
            CreateValidRequest("Nick") with
            {
                InterestCategories =
                [
                    new ProfileInterestCategory { Kind = ProfileInterestCategoryKindType.Custom, CustomText = "I1" },
                    new ProfileInterestCategory { Kind = ProfileInterestCategoryKindType.Custom, CustomText = "I2" },
                    new ProfileInterestCategory { Kind = ProfileInterestCategoryKindType.Custom, CustomText = "I3" },
                    new ProfileInterestCategory { Kind = ProfileInterestCategoryKindType.Custom, CustomText = "I4" }
                ]
            });

        response.Success.Should().BeTrue();
        response.Data!.InterestCategories.Should().HaveCount(4);
    }

    [Test]
    public async Task UpsertAsync_WhenCustomTextExceedsMaxLength_ShouldReturn422()
    {
        var response = await _sut.UpsertAsync(
            10,
            CreateValidRequest("Nick") with
            {
                RelationshipTypes =
                [
                    new ProfileRelationshipType
                    {
                        Kind = ProfileRelationshipTypeKindType.Custom,
                        CustomText = new string(
                            'x',
                            UpsertUserKinkProfileRequestValidator.CustomTextMaxLength + 1)
                    }
                ]
            });

        response.Success.Should().BeFalse();
        response.StatusCode.Should().Be(422);
        response.MessageKey.Should().Be(ProfileMessageKeys.ProfileValidationFailed);
    }

    [Test]
    public async Task UpsertAsync_WhenChecklistDefaultsAreNull_ShouldPreserveExistingDefaults()
    {
        // Cenário: PUT sem o campo ChecklistDefaults (cliente antigo ou formulário que não o edita).
        // Objetivo: Preservar os defaults já gravados no metadata protegido.
        var (existing, saved) = SetupExistingProfileWithDefaults();

        var response = await _sut.UpsertAsync(10, CreateValidRequest("Nick"));

        response.Success.Should().BeTrue();
        using (Assert.EnterMultipleScope())
        {
            response.Data!.ChecklistDefaults.Should().ContainKey(saved.Key);
            _profileProtector.UnprotectMetadata(existing.MetadataProtected, 10)
                .ChecklistDefaults[saved.Key].CustomText.Should().Be("texto padrao");
        }
    }

    [Test]
    public async Task UpsertAsync_WhenChecklistDefaultsAreEmpty_ShouldClearExistingDefaults()
    {
        // Cenário: PUT com ChecklistDefaults = {}.
        // Objetivo: Limpar os defaults existentes.
        var (existing, _) = SetupExistingProfileWithDefaults();

        var response = await _sut.UpsertAsync(
            10,
            CreateValidRequest("Nick") with { ChecklistDefaults = new Dictionary<string, ProfileChecklistDefault>() });

        response.Success.Should().BeTrue();
        using (Assert.EnterMultipleScope())
        {
            response.Data!.ChecklistDefaults.Should().BeEmpty();
            _profileProtector.UnprotectMetadata(existing.MetadataProtected, 10).ChecklistDefaults.Should().BeEmpty();
        }
    }

    [Test]
    public async Task UpsertAsync_WhenChecklistDefaultsAreFilled_ShouldReplaceAndNormalize()
    {
        // Cenário: PUT com defaults diferentes dos existentes, com espaços no texto de "Outro".
        // Objetivo: Substituir o conjunto inteiro, normalizando texto (trim) e chave canônica.
        var (existing, saved) = SetupExistingProfileWithDefaults();
        var catalog = _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>().GetSchema("2.0")!;
        var multiple = catalog.Items.First(i => i.ProfileEligible && i.Type == ChecklistQuestionType.MultipleChoice);
        var optionUid = multiple.Options[0].OptionUid;

        var response = await _sut.UpsertAsync(
            10,
            CreateValidRequest("Nick") with
            {
                ChecklistDefaults = new Dictionary<string, ProfileChecklistDefault>
                {
                    [multiple.QuestionUid] = new()
                    {
                        SelectedOptionUids = [optionUid, ChecklistAnswersDocument.OtherOptionSentinel],
                        OtherText = "  outro  "
                    }
                }
            });

        response.Success.Should().BeTrue();
        var stored = _profileProtector.UnprotectMetadata(existing.MetadataProtected, 10).ChecklistDefaults;
        using (Assert.EnterMultipleScope())
        {
            stored.Should().ContainSingle();
            stored.Should().NotContainKey(saved.Key);
            stored[multiple.QuestionUid].QuestionUid.Should().Be(multiple.QuestionUid);
            stored[multiple.QuestionUid].SelectedOptionUids.Should().Equal(optionUid, ChecklistAnswersDocument.OtherOptionSentinel);
            stored[multiple.QuestionUid].OtherText.Should().Be("outro");
            response.Data!.ChecklistDefaults.Should().ContainKey(multiple.QuestionUid);
        }
    }

    [Test]
    public async Task UpsertAsync_WhenChecklistDefaultsAreInvalid_ShouldReturn422AndNotPersist()
    {
        // Cenário: PUT com default de pergunta não elegível ao perfil.
        // Objetivo: Rejeitar com 422 sem gravar nada.
        var response = await _sut.UpsertAsync(
            10,
            CreateValidRequest("Nick") with
            {
                ChecklistDefaults = new Dictionary<string, ProfileChecklistDefault>
                {
                    [NotEligibleQuestionUid()] = new() { CustomText = "x" }
                }
            });

        response.Success.Should().BeFalse();
        response.StatusCode.Should().Be(422);
        _profileRepositoryMock.Verify(r => r.UpdateAsync(It.IsAny<UserKinkProfile>(), It.IsAny<CancellationToken>()), Times.Never);
        _profileRepositoryMock.Verify(r => r.AddAsync(It.IsAny<UserKinkProfile>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task GetAsync_WhenProfileHasChecklistDefaults_ShouldReturnThemToOwner()
    {
        // Cenário: Dono lê o próprio perfil que possui defaults.
        // Objetivo: O GET do dono devolve os defaults (e vazio quando o perfil não os tem).
        var (_, saved) = SetupExistingProfileWithDefaults();

        var response = await _sut.GetAsync(10);

        response.Success.Should().BeTrue();
        response.Data!.ChecklistDefaults.Should().ContainKey(saved.Key);
    }

    [Test]
    public async Task UpsertAsync_WhenSavingDefaults_ShouldNotLogAnswerContent()
    {
        // Cenário: Gravação de defaults com texto sensível.
        // Objetivo: Nenhum log de informação carrega o conteúdo das respostas (LGPD).
        var text = _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>().GetSchema("2.0")!
            .Items.First(i => i.ProfileEligible && i.Type == ChecklistQuestionType.RestrictedText);
        const string secret = "alergia-sensivel-xyz";
        _userRepositoryMock.Setup(r => r.GetByIdAsync(10, It.IsAny<CancellationToken>())).ReturnsAsync(CreateUser(10));
        _profileRepositoryMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkProfile?)null);
        _profileRepositoryMock.Setup(r => r.AddAsync(It.IsAny<UserKinkProfile>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkProfile e, CancellationToken _) => e);
        var logged = new List<string>();
        _loggerMock
            .Setup(l => l.LogInfo(It.IsAny<string>(), It.IsAny<object[]>()))
            .Callback((string message, object[] args) => logged.Add(message + string.Join('|', args)));

        var response = await _sut.UpsertAsync(
            10,
            CreateValidRequest("Nick") with
            {
                ChecklistDefaults = new Dictionary<string, ProfileChecklistDefault>
                {
                    [text.QuestionUid] = new() { CustomText = secret }
                }
            });

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            logged.Should().NotBeEmpty();
            logged.Should().NotContain(l => l.Contains(secret));
        }
    }

    [Test]
    public async Task UpsertAsync_WhenFilledDefaultsIncludeRemovedQuestion_ShouldSaveWithoutIt()
    {
        // Cenário: App antigo em cache envia o padrão da pergunta removida junto de um padrão válido.
        // Objetivo: PUT aceito; só o padrão válido é gravado e devolvido.
        // Arrange
        var (existing, saved) = SetupExistingProfileWithDefaults();
        var request = CreateValidRequest("Nick") with
        {
            ChecklistDefaults = new Dictionary<string, ProfileChecklistDefault>
            {
                [RemovedQuestionUid] = new() { SelectedOptionUid = "option_x" },
                [saved.Key] = saved.Value
            }
        };

        // Act
        var response = await _sut.UpsertAsync(10, request);

        // Assert
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.Data!.ChecklistDefaults!.Keys.Should().Equal(saved.Key);
            _profileProtector.UnprotectMetadata(existing.MetadataProtected, 10).ChecklistDefaults!.Keys.Should().Equal(saved.Key);
        }
    }

    [Test]
    public async Task UpsertAsync_WhenPreservingDefaultsWithRemovedQuestion_ShouldRemoveIt()
    {
        // Cenário: O perfil gravado tem a pergunta removida e o PUT não envia ChecklistDefaults.
        // Objetivo: Preservar os demais padrões e remover o removido na gravação.
        // Arrange
        var (existing, saved) = SetupExistingProfileWithDefaults();
        AddRemovedDefault(existing);

        // Act
        var response = await _sut.UpsertAsync(10, CreateValidRequest("Nick"));

        // Assert
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            _profileProtector.UnprotectMetadata(existing.MetadataProtected, 10).ChecklistDefaults!.Keys.Should().Equal(saved.Key);
        }
    }

    [Test]
    public async Task GetAsync_WhenStoredDefaultsIncludeRemovedQuestion_ShouldNotReturnItNorPersist()
    {
        // Cenário: Dono lê um perfil antigo com padrão da pergunta removida.
        // Objetivo: O GET omite o padrão removido e não grava nada.
        // Arrange
        var (existing, saved) = SetupExistingProfileWithDefaults();
        AddRemovedDefault(existing);

        // Act
        var response = await _sut.GetAsync(10);

        // Assert
        using (Assert.EnterMultipleScope())
        {
            response.Data!.ChecklistDefaults!.Keys.Should().Equal(saved.Key);
            _profileRepositoryMock.Verify(r => r.UpdateAsync(It.IsAny<UserKinkProfile>(), It.IsAny<CancellationToken>()), Times.Never);
        }
    }

    private void AddRemovedDefault(UserKinkProfile profile)
    {
        var metadata = _profileProtector.UnprotectMetadata(profile.MetadataProtected, profile.UserKinkId);
        metadata.ChecklistDefaults[RemovedQuestionUid] = new ProfileChecklistDefault { SelectedOptionUid = "option_x" };
        profile.MetadataProtected = _profileProtector.ProtectMetadata(metadata, profile.UserKinkId, out _);
    }

    private (UserKinkProfile Profile, KeyValuePair<string, ProfileChecklistDefault> Saved) SetupExistingProfileWithDefaults()
    {
        var user = CreateUser(10);
        var text = _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>().GetSchema("2.0")!
            .Items.First(i => i.ProfileEligible && i.Type == ChecklistQuestionType.RestrictedText);
        var saved = new KeyValuePair<string, ProfileChecklistDefault>(
            text.QuestionUid,
            new ProfileChecklistDefault { QuestionUid = text.QuestionUid, CustomText = "texto padrao" });
        var metadata = new UserKinkProfileMetadata
        {
            Roles = ["top"],
            ChecklistDefaults = new Dictionary<string, ProfileChecklistDefault> { [saved.Key] = saved.Value }
        };
        var existing = new UserKinkProfile
        {
            Id = 55,
            UserKinkId = 10,
            MetadataProtected = _profileProtector.ProtectMetadata(metadata, 10, out _),
            DisplayNameProtected = _profileProtector.ProtectText("Old", EnvelopeAadContext.Create(KcmCryptoConventions.DisplayNameKind, user.PayloadId, 10), out _),
            IsActive = true,
            UserKink = user
        };

        _userRepositoryMock.Setup(r => r.GetByIdAsync(10, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _profileRepositoryMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>())).ReturnsAsync(existing);
        _profileRepositoryMock
            .Setup(r => r.UpdateAsync(It.IsAny<UserKinkProfile>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkProfile entity, CancellationToken _) => entity);
        return (existing, saved);
    }

    private string NotEligibleQuestionUid() =>
        _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>().GetSchema("2.0")!
            .Items.First(i => !i.ProfileEligible).QuestionUid;

    private static UserKink CreateUser(long id) =>
        new()
        {
            Id = id,
            PayloadId = Guid.NewGuid(),
            Login = "user",
            EmailHash = "hash",
            PasswordHash = "pwd",
            IsActive = true,
            AccountKind = AccountKind.General,
            PlanTier = PlanTier.Free
        };

    private static UpsertUserKinkProfileRequestDto CreateValidRequest(string displayName) =>
        new(
            displayName,
            ["top"],
            ProfilePainToleranceType.Low,
            ProfileExperienceLevelType.None,
            null,
            ProfileExperienceLevelType.None,
            null,
            [],
            [],
            []);
}
