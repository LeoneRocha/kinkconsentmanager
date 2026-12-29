using System.Globalization;
using System.Security.Cryptography;
using System.Text.Json.Nodes;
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
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Infrastructure.Schemas;
using KinkConsentManager.Core.Tests.Infrastructure;
using KinkConsentManager.Core.Service.API.DI;
using KinkConsentManager.Core.Tests.Domain.Models;
using KinkConsentManager.Core.Service.Localization;
using KinkConsentManager.Core.Service.Mappings;
using KinkConsentManager.Core.Service.Services;
using Microsoft.EntityFrameworkCore;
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
public sealed class UserKinkChecklistServiceTests
{
    private ServiceProvider _serviceProvider = null!;
    private Mock<IUserKinkChecklistRepository> _repositoryMock = null!;
    private Mock<IUserKinkChecklistShareRepository> _shareRepositoryMock = null!;
    private Mock<ISharedChecklistCacheService> _sharedChecklistCacheMock = null!;
    private Mock<IUserKinkProfileRepository> _profileRepositoryMock = null!;
    private Mock<IChecklistPlanLimitService> _planLimitServiceMock = null!;
    private Mock<IChecklistSharePlanLimitService> _sharePlanLimitServiceMock = null!;
    private Mock<IAppLogger> _loggerMock = null!;
    private ChecklistFormatOptions _formatOptions = null!;
    private UserKinkChecklistService _sut = null!;

    [SetUp]
    public void SetUp()
    {
        _repositoryMock = new Mock<IUserKinkChecklistRepository>();
        _shareRepositoryMock = new Mock<IUserKinkChecklistShareRepository>();
        _sharedChecklistCacheMock = new Mock<ISharedChecklistCacheService>();
        _profileRepositoryMock = new Mock<IUserKinkProfileRepository>();
        _profileRepositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkProfile?)null);
        _planLimitServiceMock = new Mock<IChecklistPlanLimitService>();
        _sharePlanLimitServiceMock = new Mock<IChecklistSharePlanLimitService>();
        _planLimitServiceMock
            .Setup(p => p.GetMaxChecklistsAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(1);
        _planLimitServiceMock
            .Setup(p => p.EvaluateStartNewAsync(
                It.IsAny<long>(),
                It.IsAny<int>(),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((long _, int activeCount, CancellationToken _) =>
            {
                const int max = 1;
                var atCapacity = activeCount >= max;
                return new ChecklistPlanLimitResult(
                    true,
                    atCapacity,
                    max,
                    activeCount,
                    Array.Empty<FluentValidation.Results.ValidationFailure>());
            });
        _sharePlanLimitServiceMock
            .Setup(p => p.GetMaxActiveSharesAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(1);
        _sharePlanLimitServiceMock
            .Setup(p => p.CanEditShareMetadataAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);
        _sharePlanLimitServiceMock
            .Setup(p => p.EvaluateCreateShareAsync(
                It.IsAny<long>(),
                It.IsAny<int>(),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((long _, int activeCount, CancellationToken _) =>
            {
                const int max = 1;
                var atCapacity = activeCount >= max;
                return new ChecklistSharePlanLimitResult(
                    true,
                    atCapacity,
                    max,
                    activeCount,
                    Array.Empty<FluentValidation.Results.ValidationFailure>());
            });
        _shareRepositoryMock
            .Setup(r => r.GetActiveByChecklistIdAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkChecklistShare?)null);
        _shareRepositoryMock
            .Setup(r => r.CountActiveByUserKinkIdAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(0);
        _shareRepositoryMock
            .Setup(r => r.RevokeAllActiveByUserKinkIdAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(Array.Empty<Guid>());
        _shareRepositoryMock
            .Setup(r => r.RevokeActiveByChecklistIdAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((Guid?)null);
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
        services.AddLogging();
        services.AddApplicationCompression(configuration);
        services.AddKcmCrypto(configuration);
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
        services.AddKinkConsentManagerMapper();
        services.AddScoped<IValidationMessageService, ValidationMessageService>();
        services.AddScoped<IErrorGetLocalizationService>(sp =>
            (ValidationMessageService)sp.GetRequiredService<IValidationMessageService>());
        services.AddValidatorsFromAssemblyContaining<UpsertUserKinkChecklistRequestValidator>();
        services.AddSingleton<IChecklistSchemaCatalog>(ChecklistCatalogTestFactory.Create());
        services.AddSingleton<IAppLogger>(_ => _loggerMock.Object);
        services.AddSingleton<IChecklistAnswerKeyResolver, ChecklistAnswerKeyResolver>();
        services.AddScoped<IChecklistCompletionService, ChecklistCompletionService>();

        _serviceProvider = services.BuildServiceProvider();

        var persistence = new UserKinkChecklistPersistenceDependencies(
            _repositoryMock.Object,
            _shareRepositoryMock.Object,
            _sharedChecklistCacheMock.Object,
            _profileRepositoryMock.Object);
        var policy = new UserKinkChecklistPolicyDependencies(
            _serviceProvider.GetRequiredService<IChecklistPayloadProtector>(),
            _serviceProvider.GetRequiredService<IChecklistCompletionService>(),
            _planLimitServiceMock.Object,
            _sharePlanLimitServiceMock.Object,
            ArrangePrefillSpy());
        var validation = new UserKinkChecklistValidationDependencies(
            _serviceProvider.GetRequiredService<IValidator<UpsertUserKinkChecklistRequestDto>>(),
            _serviceProvider.GetRequiredService<IValidator<StartNewUserKinkChecklistRequestDto>>(),
            _serviceProvider.GetRequiredService<IValidator<GenerateChecklistShareRequestDto>>(),
            _serviceProvider.GetRequiredService<IValidator<UpdateChecklistShareMetadataRequestDto>>(),
            _serviceProvider.GetRequiredService<IValidationMessageService>(),
            _serviceProvider.GetRequiredService<IErrorGetLocalizationService>());

        _formatOptions = new ChecklistFormatOptions();
        var format = new UserKinkChecklistFormatDependencies(
            _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>(),
            _serviceProvider.GetRequiredService<IChecklistAnswerKeyResolver>(),
            Options.Create(_formatOptions));

        _sut = new UserKinkChecklistService(
            persistence,
            policy,
            validation,
            format,
            _loggerMock.Object,
            _serviceProvider.GetRequiredService<IProfilePayloadProtector>());
    }

    [TearDown]
    public void TearDown()
    {
        _serviceProvider.Dispose();
    }

    [Test]
    public async Task GetCurrentAsync_WhenChecklistExists_ShouldReturn200WithDto()
    {
        // Cenário: Registro ativo existente na tabela UserKinkCheclists para o usuário 42.
        // Objetivo: Retornar HTTP 200 com UserKinkChecklistDto e MessageKey Checklist.Retrieved.
        const string plainAnswers = "{\"item_rope_shibari\":{\"primaryScale\":\"enjoy\"}}";
        var payloadId = Guid.NewGuid();
        var entity = new UserKinkCheclist
        {
            Id = 15,
            UserKinkId = 42,
            PayloadId = payloadId,
            SchemaVersion = "1.0.0",
            Language = "pt-BR",
            AnswersJsonProtected = ProtectTestAnswers(plainAnswers, 42, payloadId),
            ClientUpdatedAtUtc = new DateTime(2026, 11, 27, 12, 0, 0, DateTimeKind.Utc),
            Version = 3,
            IsActive = true
        };

        _repositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(42, It.IsAny<CancellationToken>()))
            .ReturnsAsync(entity);

        var response = await _sut.GetCurrentAsync(42);

        response.Success.Should().BeTrue();
        response.StatusCode.Should().Be(200);
        response.MessageKey.Should().Be(ChecklistMessageKeys.ChecklistRetrieved);
        response.Data.Should().NotBeNull();
        response.Data!.Id.Should().Be(15);
        response.Data.Version.Should().Be(3);
        response.Data.AnswersJson.Should().Be(ToV3(plainAnswers, "1.0.0"));
    }

    [Test]
    public async Task GetCurrentAsync_WhenChecklistIsMissing_ShouldReturn404()
    {
        // Cenário: Usuário ainda não salvou checklist on-line.
        // Objetivo: Retornar 404 Not Found com MessageKey Checklist.NotFound.
        _repositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(42, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkCheclist?)null);

        var response = await _sut.GetCurrentAsync(42);

        response.Success.Should().BeFalse();
        response.StatusCode.Should().Be(404);
        response.MessageKey.Should().Be(ChecklistMessageKeys.ChecklistNotFound);
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenPayloadIsInvalid_ShouldReturn400WithoutCallingRepository()
    {
        // Cenário: Payload com JSON inválido e idioma não suportado.
        // Objetivo: Retornar 400 Bad Request localizado sem consultar ou persistir no repositório.
        var invalidRequest = new UpsertUserKinkChecklistRequestDto(
            "1.0.0",
            "nl-NL",
            "{broken-json",
            DateTime.UtcNow);

        var response = await _sut.UpsertCurrentAsync(42, invalidRequest);

        response.Success.Should().BeFalse();
        response.StatusCode.Should().Be(400);
        response.Errors.Should().NotBeEmpty();
        _repositoryMock.Verify(
            r => r.GetByUserKinkIdAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenCreatingFirstChecklist_ShouldPersistVersion1WithoutLoggingAnswersJson()
    {
        // Cenário: Primeiro salvamento on-line de um usuário sem registro prévio.
        // Objetivo: Criar entidade com Version=1, retornar 200 OK e nunca logar o conteúdo de AnswersJson.
        const string sensitiveAnswers = "{\"item_safeword_system\":{\"otherText\":\"segredo-privado-123\"}}";
        var request = new UpsertUserKinkChecklistRequestDto(
            "1.0.0",
            "pt-BR",
            sensitiveAnswers,
            new DateTime(2026, 11, 27, 15, 30, 0, DateTimeKind.Unspecified));

        _repositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(7, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkCheclist?)null);

        _repositoryMock
            .Setup(r => r.AddAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkCheclist entity, CancellationToken _) =>
            {
                entity.Id = 99;
                return entity;
            });

        var response = await _sut.UpsertCurrentAsync(7, request);

        response.Success.Should().BeTrue();
        response.StatusCode.Should().Be(200);
        response.MessageKey.Should().Be(ChecklistMessageKeys.ChecklistSaved);
        response.Data.Should().NotBeNull();
        response.Data!.Id.Should().Be(99);
        response.Data.Version.Should().Be(1);
        response.Data.ClientUpdatedAtUtc.Kind.Should().Be(DateTimeKind.Utc);

        _loggerMock.Verify(
            l => l.LogInfo(
                It.IsAny<string>(),
                It.Is<object[]>(args => args.All(a => !Convert.ToString(a)!.Contains("segredo-privado-123", StringComparison.Ordinal)))),
            Times.AtLeastOnce);
    }

    [Test]
    public async Task GetCurrentAsync_WhenChecklistWasSavedAsLegacyVersion_ShouldKeepLoadingWithOriginalSchemaVersion()
    {
        // Cenário: Checklist salvo antes da migração do catálogo, com SchemaVersion 1.0.0.
        // Objetivo: Garantir que o carregamento continue funcionando e preserve a versão original 1.0.0.
        const string plainAnswers = "{\"item_rope_shibari\":{\"primaryScale\":\"enjoy\"}}";
        var payloadId = Guid.NewGuid();
        var entity = new UserKinkCheclist
        {
            Id = 16,
            UserKinkId = 43,
            PayloadId = payloadId,
            SchemaVersion = "1.0.0",
            Language = "pt-BR",
            AnswersJsonProtected = ProtectTestAnswers(plainAnswers, 43, payloadId),
            ClientUpdatedAtUtc = new DateTime(2026, 11, 27, 12, 0, 0, DateTimeKind.Utc),
            Version = 2,
            IsActive = true
        };
        _repositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(43, It.IsAny<CancellationToken>()))
            .ReturnsAsync(entity);

        var response = await _sut.GetCurrentAsync(43);

        response.Success.Should().BeTrue();
        response.Data!.SchemaVersion.Should().Be("1.0.0");
        response.Data.AnswersJson.Should().Be(ToV3(plainAnswers, "1.0.0"));
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenUpdatingWithMatchingExpectedVersion_ShouldIncrementVersion()
    {
        // Cenário: Atualização de checklist existente informando ExpectedVersion igual à Version atual (1).
        // Objetivo: Incrementar Version para 2 e retornar 200 OK com dados atualizados.
        var existing = new UserKinkCheclist
        {
            Id = 50,
            UserKinkId = 7,
            SchemaVersion = "1.0.0",
            Language = "pt-BR",
            AnswersJsonProtected = "\"KCM1:initial\"",
            ClientUpdatedAtUtc = DateTime.UtcNow.AddMinutes(-5),
            Version = 1,
            IsActive = true
        };

        var request = new UpsertUserKinkChecklistRequestDto(
            "1.0.0",
            "en-US",
            "{\"item_rope_shibari\":{\"primaryScale\":\"favorite\"}}",
            DateTime.UtcNow,
            ExpectedVersion: 1);

        _repositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(7, It.IsAny<CancellationToken>()))
            .ReturnsAsync(existing);
        _repositoryMock
            .Setup(r => r.UpdateAsync(existing, It.IsAny<CancellationToken>()))
            .ReturnsAsync(existing);

        var response = await _sut.UpsertCurrentAsync(7, request);

        response.Success.Should().BeTrue();
        response.StatusCode.Should().Be(200);
        response.Data.Should().NotBeNull();
        response.Data!.Version.Should().Be(2);
        response.Data.Language.Should().Be("en-US");
        response.Data.AnswersJson.Should().Contain("\"primaryScale\":" + (int)ChecklistScaleLevelType.Favorite);
    }

    private static UserKinkCheclist BuildExistingForVersionType(ChecklistVersionType versionType) => new()
    {
        Id = 50,
        UserKinkId = 7,
        SchemaVersion = "3.1",
        VersionType = versionType,
        Language = "pt-BR",
        AnswersJsonProtected = "\"KCM1:initial\"",
        ClientUpdatedAtUtc = DateTime.UtcNow.AddMinutes(-5),
        Version = 1,
        IsActive = true
    };

    private static UpsertUserKinkChecklistRequestDto BuildUpsertWithVersionType(ChecklistVersionType? versionType) => new(
        "3.1",
        "pt-BR",
        "{\"item_rope_shibari\":{\"primaryScale\":\"enjoy\"}}",
        DateTime.UtcNow,
        VersionType: versionType);

    [Test]
    public async Task UpsertCurrentAsync_WhenCreatingFirstChecklistWithoutVersionType_ShouldDefaultToMinimal()
    {
        // Cenário: Primeiro salvamento sem o campo versionType (app antigo).
        // Objetivo: Persistir e devolver a versão Mínima (0).
        UserKinkCheclist? added = null;
        _repositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(7, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkCheclist?)null);
        _repositoryMock
            .Setup(r => r.AddAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkCheclist entity, CancellationToken _) =>
            {
                added = entity;
                return entity;
            });

        var response = await _sut.UpsertCurrentAsync(7, BuildUpsertWithVersionType(null));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            added!.VersionType.Should().Be(ChecklistVersionType.Minimal);
            response.Data!.VersionType.Should().Be(ChecklistVersionType.Minimal);
        }
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenCreatingFirstChecklistWithCompleteVersionType_ShouldPersistComplete()
    {
        // Cenário: Primeiro salvamento com versionType 1 (Complete) e a resposta de uma pergunta da Mínima.
        // Objetivo: Persistir e devolver a edição Completa (1); a Completa não é mais recusada como "sem catálogo".
        UserKinkCheclist? added = null;
        _repositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(7, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkCheclist?)null);
        _repositoryMock
            .Setup(r => r.AddAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkCheclist entity, CancellationToken _) =>
            {
                added = entity;
                return entity;
            });

        var response = await _sut.UpsertCurrentAsync(7, BuildEdgingUpsert(ChecklistVersionType.Complete));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            added!.VersionType.Should().Be(ChecklistVersionType.Complete);
            response.Data!.VersionType.Should().Be(ChecklistVersionType.Complete);
            response.Data.IsComplete.Should().BeFalse();
        }
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenFirstSaveSendsVersionType_ShouldReadTheRepositoryOnlyOnce()
    {
        // Cenário: primeiro salvamento com versionType, sem checklist salvo.
        // Objetivo: Reaproveitar a leitura da checagem de edição, sem consultar o repositório de novo.
        ArrangeFirstSave(_ => { });

        var response = await _sut.UpsertCurrentAsync(7, BuildEdgingUpsert(ChecklistVersionType.Complete));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            _repositoryMock.Verify(r => r.GetByUserKinkIdAsync(7, It.IsAny<CancellationToken>()), Times.Once);
        }
    }

    private const string CompleteOnlyLegacyId = "item_vaginal_sex";

    private string CompleteOnlyQuestionUid() =>
        _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>()
            .GetSchema(ChecklistVersionType.Complete, FormatSchemaVersion)!
            .Items.Single(i => i.LegacyId == CompleteOnlyLegacyId).QuestionUid;

    private string BuildCompleteOnlyV3Answers(int scale)
    {
        var uid = CompleteOnlyQuestionUid();
        return "{\"formatVersion\":3,\"answers\":{\"" + uid + "\":{\"questionUid\":\"" + uid + "\",\"legacyId\":\""
            + CompleteOnlyLegacyId + "\",\"primaryScale\":" + scale + "}}}";
    }

    private void ArrangeFirstSave(Action<UserKinkCheclist> onAdded)
    {
        _repositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(7, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkCheclist?)null);
        _repositoryMock
            .Setup(r => r.AddAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkCheclist entity, CancellationToken _) =>
            {
                onAdded(entity);
                return entity;
            });
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenCompleteAnswersANewQuestion_ShouldReturn200AndStoreTheAnswer()
    {
        // Cenário: PUT com versionType Complete e a resposta de uma pergunta que só existe na Completa (v3).
        // Objetivo: Aceitar (200) e gravar a resposta pelo catálogo da edição Completa.
        UserKinkCheclist? added = null;
        ArrangeFirstSave(e => added = e);
        var request = new UpsertUserKinkChecklistRequestDto(
            FormatSchemaVersion, "pt-BR", BuildCompleteOnlyV3Answers((int)ChecklistScaleLevelType.Favorite), DateTime.UtcNow,
            VersionType: ChecklistVersionType.Complete);

        var response = await _sut.UpsertCurrentAsync(7, request);

        var answers = JsonNode.Parse(ReadStoredPlain(added!))!["answers"]!.AsObject();
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.StatusCode.Should().Be(200);
            answers.ContainsKey(CompleteOnlyQuestionUid()).Should().BeTrue();
            response.Data!.AnswersJson.Should().Contain(CompleteOnlyQuestionUid());
        }
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenMinimalAnswersACompleteOnlyQuestion_ShouldReject400WithUnknownQuestion()
    {
        // Cenário: PUT versionType Minimal explícito com a resposta de uma pergunta que só a Completa tem.
        // Objetivo: A Mínima não conhece a pergunta: 400 com a chave localizada UnknownQuestion e nada gravado.
        var request = new UpsertUserKinkChecklistRequestDto(
            FormatSchemaVersion, "pt-BR", BuildCompleteOnlyV3Answers((int)ChecklistScaleLevelType.Favorite), DateTime.UtcNow,
            VersionType: ChecklistVersionType.Minimal);

        var response = await _sut.UpsertCurrentAsync(7, request);

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeFalse();
            response.StatusCode.Should().Be(400);
            response.Errors.Should().Contain(e => e.MessageKey == ValidationMessageKeys.ChecklistUnknownQuestion);
        }

        _repositoryMock.Verify(r => r.AddAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenLegacyClientOnCompleteHasARealCompleteOnlyAnswer_ShouldKeepItAndApplyTheMinimalOnes()
    {
        // Cenário: App antigo (sem versionType) faz PUT em checklist Complete que já guarda a resposta de uma pergunta nova real.
        // Objetivo: A mescla RC-61 mantém a resposta da Completa, aplica a da Mínima e o resultado é gravado pelo catálogo Complete.
        var minimalUid = _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>()
            .GetSchema(FormatSchemaVersion)!.Items.Single(i => i.LegacyId == EdgingLegacyId).QuestionUid;
        var newUid = CompleteOnlyQuestionUid();
        var existing = BuildExistingForVersionType(ChecklistVersionType.Complete);
        var stored = "{\"formatVersion\":3,\"answers\":{\"" + minimalUid + "\":{\"questionUid\":\"" + minimalUid + "\",\"legacyId\":\""
            + EdgingLegacyId + "\",\"primaryScale\":" + (int)ChecklistScaleLevelType.Curious + "},\"" + newUid
            + "\":{\"questionUid\":\"" + newUid + "\",\"legacyId\":\"" + CompleteOnlyLegacyId + "\",\"primaryScale\":"
            + (int)ChecklistScaleLevelType.Favorite + "}}}";
        _serviceProvider.GetRequiredService<IChecklistPayloadProtector>().ProtectAnswers(existing, stored);
        ArrangeGetAndUpdate(existing);

        var response = await _sut.UpsertCurrentAsync(7, BuildEdgingUpsert(null));

        var answers = JsonNode.Parse(ReadStoredPlain(existing))!["answers"]!.AsObject();
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            existing.VersionType.Should().Be(ChecklistVersionType.Complete);
            answers[newUid]!["primaryScale"]!.GetValue<int>().Should().Be((int)ChecklistScaleLevelType.Favorite);
            answers[minimalUid]!["primaryScale"]!.GetValue<int>().Should().Be((int)ChecklistScaleLevelType.Favorite);
            response.Data!.AnswersJson.Should().Contain(newUid);
        }
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenLegacyFormatAnswersACompleteOnlyQuestion_ShouldKeepItInCompleteAndDiscardItInMinimal()
    {
        // Cenário: Formato legado (v1, chave por id) com a resposta de uma pergunta só da Completa, enviado como Complete e como Minimal.
        // Objetivo: Em Complete a resposta é gravada; em Minimal é descartada em silêncio (não existe no catálogo da edição), sem erro.
        UserKinkCheclist? completeAdded = null;
        ArrangeFirstSave(e => completeAdded = e);
        var legacyJson = "{\"" + CompleteOnlyLegacyId + "\":{\"primaryScale\":\"favorite\"}}";

        var asComplete = await _sut.UpsertCurrentAsync(
            7, new UpsertUserKinkChecklistRequestDto(FormatSchemaVersion, "pt-BR", legacyJson, DateTime.UtcNow, VersionType: ChecklistVersionType.Complete));
        UserKinkCheclist? minimalAdded = null;
        ArrangeFirstSave(e => minimalAdded = e);
        var asMinimal = await _sut.UpsertCurrentAsync(
            7, new UpsertUserKinkChecklistRequestDto(FormatSchemaVersion, "pt-BR", legacyJson, DateTime.UtcNow, VersionType: ChecklistVersionType.Minimal));

        using (Assert.EnterMultipleScope())
        {
            asComplete.Success.Should().BeTrue();
            JsonNode.Parse(ReadStoredPlain(completeAdded!))!["answers"]!.AsObject().ContainsKey(CompleteOnlyQuestionUid()).Should().BeTrue();
            asMinimal.Success.Should().BeTrue();
            JsonNode.Parse(ReadStoredPlain(minimalAdded!))!["answers"]!.AsObject().Should().BeEmpty();
        }
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenUpgradingMinimalToComplete_ShouldKeepTheAnswersAndSaveComplete()
    {
        // Cenário: Checklist Minimal salvo com respostas; PUT atual pedindo Complete (subir de edição).
        // Objetivo: Aceitar a subida, gravar a edição Completa e manter a resposta enviada da Mínima.
        var existing = SeedChecklistWithForeignAnswer(ChecklistVersionType.Minimal);

        var response = await _sut.UpsertCurrentAsync(7, BuildEdgingUpsert(ChecklistVersionType.Complete));

        var answers = JsonNode.Parse(ReadStoredPlain(existing))!["answers"]!.AsObject();
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            existing.VersionType.Should().Be(ChecklistVersionType.Complete);
            answers.Count.Should().Be(1);
            answers.Single().Value!["primaryScale"]!.GetValue<int>().Should().Be((int)ChecklistScaleLevelType.Favorite);
        }
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenExistingAndVersionTypeIsNull_ShouldPreserveSavedVersionType()
    {
        // Cenário: PUT sem versionType em um checklist salvo como Complete (1).
        // Objetivo: Nulo preserva o valor salvo; nunca rebaixa para Minimal (0).
        var existing = SeedChecklistWithForeignAnswer(ChecklistVersionType.Complete);

        var response = await _sut.UpsertCurrentAsync(7, BuildUpsertWithVersionType(null));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            existing.VersionType.Should().Be(ChecklistVersionType.Complete);
            response.Data!.VersionType.Should().Be(ChecklistVersionType.Complete);
        }
    }

    private string ForeignQuestionUid => CompleteOnlyQuestionUid();

    /// <summary>Semeia um checklist salvo com a pergunta da Mínima (scale Favorite) e uma pergunta fora da Mínima.</summary>
    private UserKinkCheclist SeedChecklistWithForeignAnswer(ChecklistVersionType versionType)
    {
        var minimal = _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>()
            .GetSchema(FormatSchemaVersion)!.Items.Single(i => i.LegacyId == EdgingLegacyId);
        var entity = BuildExistingForVersionType(versionType);
        var stored = "{\"formatVersion\":3,\"answers\":{\"" + minimal.QuestionUid + "\":{\"questionUid\":\"" + minimal.QuestionUid
            + "\",\"legacyId\":\"" + EdgingLegacyId + "\",\"primaryScale\":" + (int)ChecklistScaleLevelType.Curious + "},\""
            + ForeignQuestionUid + "\":{\"questionUid\":\"" + ForeignQuestionUid + "\",\"legacyId\":\"foreign\",\"primaryScale\":"
            + (int)ChecklistScaleLevelType.Favorite + "}}}";
        var protector = _serviceProvider.GetRequiredService<IChecklistPayloadProtector>();
        protector.ProtectAnswers(entity, stored);
        ArrangeGetAndUpdate(entity);
        return entity;
    }

    private static UpsertUserKinkChecklistRequestDto BuildEdgingUpsert(ChecklistVersionType? versionType) => new(
        FormatSchemaVersion,
        "pt-BR",
        "{\"" + EdgingLegacyId + "\":{\"primaryScale\":\"favorite\"}}",
        DateTime.UtcNow,
        VersionType: versionType);

    [Test]
    public async Task UpsertCurrentAsync_WhenLegacyClientOnCompleteChecklist_ShouldKeepForeignAnswersAndUpdateMinimalOnes()
    {
        // Cenário: app antigo (sem versionType) faz PUT em checklist Complete que tem resposta fora da Mínima.
        // Objetivo: Preservar a resposta fora da Mínima e aplicar a enviada da Mínima.
        var existing = SeedChecklistWithForeignAnswer(ChecklistVersionType.Complete);

        var response = await _sut.UpsertCurrentAsync(7, BuildEdgingUpsert(null));

        var answers = JsonNode.Parse(ReadStoredPlain(existing))!["answers"]!.AsObject();
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            existing.VersionType.Should().Be(ChecklistVersionType.Complete);
            answers.ContainsKey(ForeignQuestionUid).Should().BeTrue();
            answers[ForeignQuestionUid]!["primaryScale"]!.GetValue<int>().Should().Be((int)ChecklistScaleLevelType.Favorite);
            answers.Count.Should().Be(2);
            answers.Single(a => a.Key != ForeignQuestionUid).Value!["primaryScale"]!.GetValue<int>()
                .Should().Be((int)ChecklistScaleLevelType.Favorite);
        }
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenCurrentClientSendsVersionType_ShouldReplaceAllAnswers()
    {
        // Cenário: app atual (com versionType explícito) faz PUT em checklist Minimal com resposta fora do corpo enviado.
        // Objetivo: Substituir tudo, sem manter a resposta fora do corpo enviado.
        var existing = SeedChecklistWithForeignAnswer(ChecklistVersionType.Minimal);

        var response = await _sut.UpsertCurrentAsync(7, BuildEdgingUpsert(ChecklistVersionType.Minimal));

        var answers = JsonNode.Parse(ReadStoredPlain(existing))!["answers"]!.AsObject();
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            answers.ContainsKey(ForeignQuestionUid).Should().BeFalse();
            answers.Count.Should().Be(1);
        }
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenLegacyClientOnMinimalChecklist_ShouldReplaceAllAnswers()
    {
        // Cenário: app antigo faz PUT em checklist Minimal (comportamento atual).
        // Objetivo: Nada muda: o JSON enviado substitui o salvo.
        var existing = SeedChecklistWithForeignAnswer(ChecklistVersionType.Minimal);

        var response = await _sut.UpsertCurrentAsync(7, BuildEdgingUpsert(null));

        var answers = JsonNode.Parse(ReadStoredPlain(existing))!["answers"]!.AsObject();
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            answers.ContainsKey(ForeignQuestionUid).Should().BeFalse();
            answers.Count.Should().Be(1);
        }
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenLegacyClientAndExistingIsNotMinimal_ShouldMergeButExplicitVersionTypeShouldReplace()
    {
        // Cenário: checklist de edição reservada (UserCustom) com resposta fora da Mínima; PUT sem versionType e depois com Minimal explícito.
        // Objetivo: nulo mescla; Minimal explícito é troca não permitida e o salvo permanece.
        var existing = SeedChecklistWithForeignAnswer(ChecklistVersionType.UserCustom);
        var storedAfterSeed = existing.AnswersJsonProtected;

        var legacy = await _sut.UpsertCurrentAsync(7, BuildEdgingUpsert(null));
        var afterLegacy = JsonNode.Parse(ReadStoredPlain(existing))!["answers"]!.AsObject();
        var storedAfterLegacy = existing.AnswersJsonProtected;
        var explicitResponse = await _sut.UpsertCurrentAsync(7, BuildEdgingUpsert(ChecklistVersionType.Minimal));

        using (Assert.EnterMultipleScope())
        {
            legacy.Success.Should().BeTrue();
            afterLegacy.ContainsKey(ForeignQuestionUid).Should().BeTrue();
            storedAfterLegacy.Should().NotBe(storedAfterSeed);
            explicitResponse.Success.Should().BeFalse();
            explicitResponse.StatusCode.Should().Be(400);
            explicitResponse.MessageKey.Should().Be(ValidationMessageKeys.ChecklistVersionTypeDowngrade);
            existing.AnswersJsonProtected.Should().Be(storedAfterLegacy);
            existing.VersionType.Should().Be(ChecklistVersionType.UserCustom);
        }
    }

    [TestCase("{\"secret-text\": oops")]
    [TestCase("{\"item_secret\":{\"primaryScale\":\"enjoy\"}}")]
    public async Task UpsertCurrentAsync_WhenLegacyClientAndStoredAnswersAreUnreadable_ShouldReject400AndKeepStoredIntact(string storedPlain)
    {
        // Cenário: app antigo em checklist Complete cujo JSON salvo está corrompido ou não é v3.
        // Objetivo: recusar com 400 localizado, não gravar, deixar o salvo intacto e não logar o conteúdo.
        var existing = BuildExistingForVersionType(ChecklistVersionType.Complete);
        _serviceProvider.GetRequiredService<IChecklistPayloadProtector>().ProtectAnswers(existing, storedPlain);
        ArrangeGetAndUpdate(existing);
        var protectedBefore = existing.AnswersJsonProtected;

        var response = await _sut.UpsertCurrentAsync(7, BuildEdgingUpsert(null));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeFalse();
            response.StatusCode.Should().Be(400);
            response.MessageKey.Should().Be(ValidationMessageKeys.ChecklistStoredAnswersUnreadable);
            existing.AnswersJsonProtected.Should().Be(protectedBefore);
            existing.Version.Should().Be(1);
            LoggedArguments().Should().NotContain(a => a.Contains("secret", StringComparison.OrdinalIgnoreCase));
        }

        _repositoryMock.Verify(
            r => r.UpdateAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenExistingAndVersionTypeIsExplicitMinimal_ShouldKeepMinimal()
    {
        // Cenário: PUT com versionType 0 (Minimal) explícito em checklist Mínimo.
        // Objetivo: O 0 é um valor válido, nunca tratado como ausente.
        var existing = BuildExistingForVersionType(ChecklistVersionType.Minimal);
        _repositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(7, It.IsAny<CancellationToken>()))
            .ReturnsAsync(existing);
        _repositoryMock
            .Setup(r => r.UpdateAsync(existing, It.IsAny<CancellationToken>()))
            .ReturnsAsync(existing);

        var response = await _sut.UpsertCurrentAsync(7, BuildUpsertWithVersionType(ChecklistVersionType.Minimal));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.Data!.VersionType.Should().Be(ChecklistVersionType.Minimal);
        }
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenDowngradingCompleteToMinimal_ShouldReject400WithDowngradeKey()
    {
        // Cenário: Checklist salvo como Complete e PUT pedindo Minimal.
        // Objetivo: Recusar com 400 e a chave Validation.Checklist.VersionType.Downgrade, sem gravar.
        var existing = BuildExistingForVersionType(ChecklistVersionType.Complete);
        _repositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(7, It.IsAny<CancellationToken>()))
            .ReturnsAsync(existing);

        var response = await _sut.UpsertCurrentAsync(7, BuildUpsertWithVersionType(ChecklistVersionType.Minimal));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeFalse();
            response.StatusCode.Should().Be(400);
            response.MessageKey.Should().Be(ValidationMessageKeys.ChecklistVersionTypeDowngrade);
            existing.VersionType.Should().Be(ChecklistVersionType.Complete);
        }

        _repositoryMock.Verify(
            r => r.UpdateAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenDowngradeBodyHasCompleteOnlyQuestions_ShouldReject400WithDowngradeKey()
    {
        // Cenário: PUT com versionType 0 e corpo com pergunta que só existe na Completa, sobre um checklist Completo.
        // Objetivo: Responder Validation.Checklist.VersionType.Downgrade, e não UnknownQuestion, sem gravar.
        var existing = BuildExistingForVersionType(ChecklistVersionType.Complete);
        ArrangeGetAndUpdate(existing);
        var catalog = _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>();
        var minimalUids = catalog.GetSchema(ChecklistVersionType.Minimal, "3.1")!.Items
            .Select(i => i.QuestionUid)
            .ToHashSet(StringComparer.Ordinal);
        var completeOnly = catalog.GetSchema(ChecklistVersionType.Complete, "3.1")!.Items
            .First(i => !minimalUids.Contains(i.QuestionUid));
        var request = new UpsertUserKinkChecklistRequestDto(
            "3.1",
            "pt-BR",
            "{\"formatVersion\":3,\"answers\":{\"" + completeOnly.QuestionUid + "\":{}}}",
            DateTime.UtcNow,
            VersionType: ChecklistVersionType.Minimal);

        // Act
        var response = await _sut.UpsertCurrentAsync(existing.UserKinkId, request);

        // Assert
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeFalse();
            response.StatusCode.Should().Be(400);
            response.MessageKey.Should().Be(ValidationMessageKeys.ChecklistVersionTypeDowngrade);
            existing.Version.Should().Be(1);
        }

        _repositoryMock.Verify(
            r => r.UpdateAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [TestCase(ChecklistVersionType.Complete, ChecklistVersionType.Minimal)]
    [TestCase(ChecklistVersionType.Complete, ChecklistVersionType.Simplified)]
    [TestCase(ChecklistVersionType.Simplified, ChecklistVersionType.Minimal)]
    [TestCase(ChecklistVersionType.Minimal, ChecklistVersionType.Simplified)]
    public async Task UpsertCurrentAsync_WhenTransitionIsNotAllowed_ShouldReturn400AndKeepStored(
        ChecklistVersionType from,
        ChecklistVersionType to)
    {
        // Cenário: PUT pedindo uma edição que a matriz não permite (1→0, 1→4, 4→0 e 0→4).
        // Objetivo: Recusar com 400 e a chave de troca, sem gravar e sem alterar o registro salvo.
        // Arrange
        var existing = SeedChecklistWithForeignAnswer(from);
        var storedBefore = existing.AnswersJsonProtected;
        var versionBefore = existing.Version;

        // Act
        var response = await _sut.UpsertCurrentAsync(7, BuildEdgingUpsert(to));

        // Assert
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeFalse();
            response.StatusCode.Should().Be(400);
            response.MessageKey.Should().Be(ValidationMessageKeys.ChecklistVersionTypeDowngrade);
            existing.VersionType.Should().Be(from);
            existing.Version.Should().Be(versionBefore);
            existing.AnswersJsonProtected.Should().Be(storedBefore);
        }

        _repositoryMock.Verify(
            r => r.UpdateAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenUpgradingFromSimplified_ShouldKeepAllAnswers()
    {
        // Cenário: Checklist Simplificado com uma resposta de nível 0 e outra de escala; PUT pedindo a Completa.
        // Objetivo: Aceitar a subida 4→1, gravar a Completa e manter todas as respostas, inclusive o nível 0.
        // Arrange
        var catalog = _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>();
        var simplified = catalog.GetSchema(ChecklistVersionType.Simplified, FormatSchemaVersion)!;
        var skipped = simplified.Items.Single(i => i.LegacyId == EdgingLegacyId);
        var other = simplified.Items.First(i => i.QuestionUid != skipped.QuestionUid);
        var existing = BuildExistingForVersionType(ChecklistVersionType.Simplified);
        var stored = "{\"formatVersion\":3,\"answers\":{\"" + skipped.QuestionUid + "\":{\"questionUid\":\"" + skipped.QuestionUid
            + "\",\"legacyId\":\"" + skipped.LegacyId + "\",\"primaryScale\":" + (int)ChecklistScaleLevelType.NotApplicable + "},\""
            + other.QuestionUid + "\":{\"questionUid\":\"" + other.QuestionUid + "\",\"legacyId\":\"" + other.LegacyId
            + "\",\"primaryScale\":" + (int)ChecklistScaleLevelType.Enjoy + "}}}";
        _serviceProvider.GetRequiredService<IChecklistPayloadProtector>().ProtectAnswers(existing, stored);
        ArrangeGetAndUpdate(existing);
        var request = new UpsertUserKinkChecklistRequestDto(
            FormatSchemaVersion,
            "pt-BR",
            stored,
            DateTime.UtcNow,
            VersionType: ChecklistVersionType.Complete);

        // Act
        var response = await _sut.UpsertCurrentAsync(7, request);

        // Assert
        var answers = JsonNode.Parse(ReadStoredPlain(existing))!["answers"]!.AsObject();
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            existing.VersionType.Should().Be(ChecklistVersionType.Complete);
            answers[skipped.QuestionUid]!["primaryScale"]!.GetValue<int>().Should().Be((int)ChecklistScaleLevelType.NotApplicable);
            answers[other.QuestionUid]!["primaryScale"]!.GetValue<int>().Should().Be((int)ChecklistScaleLevelType.Enjoy);
        }
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenLegacyClientTargetsSimplified_ShouldReturn400AndKeepStored()
    {
        // Cenário: App antigo (PUT sem versionType) sobre um checklist salvo como Simplificada.
        // Objetivo: Recusar com 400 e a chave de troca, deixando o registro intacto.
        // Arrange
        var existing = SeedChecklistWithForeignAnswer(ChecklistVersionType.Simplified);
        var storedBefore = existing.AnswersJsonProtected;
        var versionBefore = existing.Version;

        // Act
        var response = await _sut.UpsertCurrentAsync(7, BuildEdgingUpsert(null));

        // Assert
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeFalse();
            response.StatusCode.Should().Be(400);
            response.MessageKey.Should().Be(ValidationMessageKeys.ChecklistVersionTypeDowngrade);
            existing.VersionType.Should().Be(ChecklistVersionType.Simplified);
            existing.Version.Should().Be(versionBefore);
            existing.AnswersJsonProtected.Should().Be(storedBefore);
        }

        _repositoryMock.Verify(
            r => r.UpdateAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenLegacyClientTargetsComplete_ShouldStillMerge()
    {
        // Cenário: App antigo (sem versionType) faz PUT em checklist Completo que tem resposta fora da Mínima.
        // Objetivo: A mescla do app antigo sobre a Completa continua: preserva a resposta fora da Mínima e aplica a enviada.
        // Arrange
        var existing = SeedChecklistWithForeignAnswer(ChecklistVersionType.Complete);

        // Act
        var response = await _sut.UpsertCurrentAsync(7, BuildEdgingUpsert(null));

        // Assert
        var answers = JsonNode.Parse(ReadStoredPlain(existing))!["answers"]!.AsObject();
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            existing.VersionType.Should().Be(ChecklistVersionType.Complete);
            answers.ContainsKey(ForeignQuestionUid).Should().BeTrue();
            answers[ForeignQuestionUid]!["primaryScale"]!.GetValue<int>().Should().Be((int)ChecklistScaleLevelType.Favorite);
            answers.Count.Should().Be(2);
            answers.Single(a => a.Key != ForeignQuestionUid).Value!["primaryScale"]!.GetValue<int>()
                .Should().Be((int)ChecklistScaleLevelType.Favorite);
        }
    }

    [TestCase(ChecklistVersionType.UserCustom)]
    [TestCase(ChecklistVersionType.TemplateCustom)]
    [TestCase((ChecklistVersionType)99)]
    public async Task UpsertCurrentAsync_WhenVersionTypeHasNoCatalog_ShouldReject400WithInvalidKey(ChecklistVersionType versionType)
    {
        // Cenário: PUT com edições sem catálogo embutido (UserCustom 2 e TemplateCustom 3) ou valor fora do enum (99).
        // Objetivo: Recusar com 400 e a chave Validation.Checklist.VersionType.Invalid, sem consultar o repositório.
        var response = await _sut.UpsertCurrentAsync(7, BuildUpsertWithVersionType(versionType));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeFalse();
            response.StatusCode.Should().Be(400);
            response.Errors.Should().Contain(e => e.MessageKey == ValidationMessageKeys.ChecklistVersionTypeInvalid);
        }

        _repositoryMock.Verify(
            r => r.GetByUserKinkIdAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenExpectedVersionDiffers_ShouldReturn409Conflict()
    {
        // Cenário: Cliente envia ExpectedVersion=1 enquanto o banco já está na Version=3.
        // Objetivo: Impedir sobrescrita silenciosa retornando 409 Conflict com Checklist.VersionConflict.
        var existing = new UserKinkCheclist
        {
            Id = 50,
            UserKinkId = 7,
            SchemaVersion = "1.0.0",
            Language = "pt-BR",
            AnswersJsonProtected = "\"KCM1:empty\"",
            ClientUpdatedAtUtc = DateTime.UtcNow,
            Version = 3,
            IsActive = true
        };

        var request = new UpsertUserKinkChecklistRequestDto(
            "1.0.0",
            "pt-BR",
            "{\"item_rope_shibari\":{\"primaryScale\":\"enjoy\"}}",
            DateTime.UtcNow,
            ExpectedVersion: 1);

        _repositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(7, It.IsAny<CancellationToken>()))
            .ReturnsAsync(existing);

        var response = await _sut.UpsertCurrentAsync(7, request);

        response.Success.Should().BeFalse();
        response.StatusCode.Should().Be(409);
        response.MessageKey.Should().Be(ChecklistMessageKeys.ChecklistVersionConflict);
        _repositoryMock.Verify(
            r => r.UpdateAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenRepositoryThrowsDbUpdateConcurrencyException_ShouldReturn409Conflict()
    {
        // Cenário: Concorrência simultânea no EF Core lançando DbUpdateConcurrencyException no UpdateAsync.
        // Objetivo: Converter a exceção em 409 Conflict com Checklist.VersionConflict.
        var existing = new UserKinkCheclist
        {
            Id = 50,
            UserKinkId = 7,
            SchemaVersion = "1.0.0",
            Language = "pt-BR",
            AnswersJsonProtected = "\"KCM1:empty\"",
            ClientUpdatedAtUtc = DateTime.UtcNow,
            Version = 2,
            IsActive = true
        };

        var request = new UpsertUserKinkChecklistRequestDto(
            "1.0.0",
            "pt-BR",
            "{\"item_rope_shibari\":{\"primaryScale\":\"enjoy\"}}",
            DateTime.UtcNow,
            ExpectedVersion: 2);

        _repositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(7, It.IsAny<CancellationToken>()))
            .ReturnsAsync(existing);
        _repositoryMock
            .Setup(r => r.UpdateAsync(existing, It.IsAny<CancellationToken>()))
            .ThrowsAsync(new DbUpdateConcurrencyException("Concurrency conflict"));

        var response = await _sut.UpsertCurrentAsync(7, request);

        response.Success.Should().BeFalse();
        response.StatusCode.Should().Be(409);
        response.MessageKey.Should().Be(ChecklistMessageKeys.ChecklistVersionConflict);
    }

    [Test]
    public async Task StartNewAsync_WhenSchemaVersionIsUnsupported_ShouldReturn400AndNotPersist()
    {
        // Cenário: Start-new com versão de schema fora do catálogo.
        // Objetivo: Rejeitar com 400 sem consultar limite de plano nem gravar checklist.
        var response = await _sut.StartNewAsync(42, new StartNewUserKinkChecklistRequestDto("9.9.9"));

        response.Success.Should().BeFalse();
        response.StatusCode.Should().Be(400);
        _repositoryMock.Verify(r => r.AddAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()), Times.Never);
        _repositoryMock.Verify(r => r.ClearCurrentFlagsAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()), Times.Never);
        _repositoryMock.Verify(r => r.DeleteAllByUserKinkIdAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task StartNewAsync_WhenVersionTypeIsOmittedOrExplicitMinimal_ShouldCreateMinimalChecklist()
    {
        // Cenário: start-new sem versionType e start-new com versionType 0 explícito.
        // Objetivo: Ambos criam o checklist Mínimo (0); o 0 explícito nunca é tratado como ausente.
        _repositoryMock
            .Setup(r => r.CountActiveByUserKinkIdAsync(42, It.IsAny<CancellationToken>()))
            .ReturnsAsync(0);
        var created = new List<UserKinkCheclist>();
        _repositoryMock
            .Setup(r => r.AddAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkCheclist entity, CancellationToken _) =>
            {
                created.Add(entity);
                return entity;
            });

        var omitted = await _sut.StartNewAsync(42, new StartNewUserKinkChecklistRequestDto());
        var explicitMinimal = await _sut.StartNewAsync(
            42,
            new StartNewUserKinkChecklistRequestDto(VersionType: ChecklistVersionType.Minimal));

        using (Assert.EnterMultipleScope())
        {
            omitted.Data!.VersionType.Should().Be(ChecklistVersionType.Minimal);
            explicitMinimal.Data!.VersionType.Should().Be(ChecklistVersionType.Minimal);
            created.Should().OnlyContain(e => e.VersionType == ChecklistVersionType.Minimal);
        }
    }

    [Test]
    public async Task StartNewAsync_WhenVersionTypeIsComplete_ShouldCreateCompleteChecklist()
    {
        // Cenário: start-new com versionType 1 (Complete), que agora tem catálogo embutido.
        // Objetivo: Criar o checklist da edição Completa (1), vazio, sem recusar como "sem catálogo".
        _repositoryMock
            .Setup(r => r.CountActiveByUserKinkIdAsync(42, It.IsAny<CancellationToken>()))
            .ReturnsAsync(0);
        UserKinkCheclist? created = null;
        _repositoryMock
            .Setup(r => r.AddAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkCheclist entity, CancellationToken _) =>
            {
                created = entity;
                return entity;
            });

        var response = await _sut.StartNewAsync(
            42,
            new StartNewUserKinkChecklistRequestDto(VersionType: ChecklistVersionType.Complete));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.Data!.VersionType.Should().Be(ChecklistVersionType.Complete);
            created!.VersionType.Should().Be(ChecklistVersionType.Complete);
        }
    }

    [TestCase(ChecklistVersionType.UserCustom)]
    [TestCase(ChecklistVersionType.TemplateCustom)]
    [TestCase((ChecklistVersionType)99)]
    public async Task StartNewAsync_WhenVersionTypeHasNoCatalog_ShouldReject400WithoutCreating(ChecklistVersionType versionType)
    {
        // Cenário: start-new com edições sem catálogo embutido (UserCustom 2 e TemplateCustom 3) ou valor fora do enum (99).
        // Objetivo: Recusar com 400 sem gravar nada.
        var response = await _sut.StartNewAsync(42, new StartNewUserKinkChecklistRequestDto(VersionType: versionType));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeFalse();
            response.StatusCode.Should().Be(400);
        }

        _repositoryMock.Verify(
            r => r.AddAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task StartNewAsync_WhenUnderLimit_ShouldClearCurrentFlagsAndCreateEmptyCurrent()
    {
        // Cenário: Conta sem checklist ativo (count=0) inicia nova sessão.
        // Objetivo: Criar current vazio Version=1 com AnswersJson v3 vazio e MessageKey Checklist.Started.
        _repositoryMock
            .Setup(r => r.CountActiveByUserKinkIdAsync(42, It.IsAny<CancellationToken>()))
            .ReturnsAsync(0);
        _repositoryMock
            .Setup(r => r.AddAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkCheclist entity, CancellationToken _) =>
            {
                entity.Id = 501;
                return entity;
            });

        var response = await _sut.StartNewAsync(42, new StartNewUserKinkChecklistRequestDto());

        response.Success.Should().BeTrue();
        response.StatusCode.Should().Be(200);
        response.MessageKey.Should().Be(ChecklistMessageKeys.ChecklistStarted);
        response.Data.Should().NotBeNull();
        response.Data!.Id.Should().Be(501);
        response.Data.Version.Should().Be(1);
        response.Data.AnswersJson.Should().Be("{\"formatVersion\":3,\"answers\":{}}");
        response.Data.IsCurrent.Should().BeTrue();
        response.Data.SchemaVersion.Should().Be("3.1");
        _repositoryMock.Verify(
            r => r.DeleteAllByUserKinkIdAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()),
            Times.Never);
        _repositoryMock.Verify(
            r => r.ClearCurrentFlagsAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()),
            Times.Never);
        _repositoryMock.Verify(
            r => r.AddAsync(It.Is<UserKinkCheclist>(c => c.IsCurrent && c.UserKinkId == 42), It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Test]
    public async Task StartNewAsync_WhenAtCapacity_ShouldReplaceViaInternalPlanPolicy()
    {
        // Cenário: Conta free (limite=1) com 1 checklist; request sem flag de replace.
        // Objetivo: Service decide substituir, remove existentes e cria current vazio.
        var shareToken = Guid.NewGuid();
        _repositoryMock
            .Setup(r => r.CountActiveByUserKinkIdAsync(7, It.IsAny<CancellationToken>()))
            .ReturnsAsync(1);
        _repositoryMock
            .Setup(r => r.DeleteAllByUserKinkIdAsync(7, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<Guid> { shareToken });
        _repositoryMock
            .Setup(r => r.AddAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkCheclist entity, CancellationToken _) =>
            {
                entity.Id = 777;
                return entity;
            });

        var response = await _sut.StartNewAsync(
            7,
            new StartNewUserKinkChecklistRequestDto(Language: "en-US"));

        response.Success.Should().BeTrue();
        response.StatusCode.Should().Be(200);
        response.Data!.Id.Should().Be(777);
        response.Data.Language.Should().Be("en-US");
        response.Data.AnswersJson.Should().Be("{\"formatVersion\":3,\"answers\":{}}");
        _repositoryMock.Verify(
            r => r.DeleteAllByUserKinkIdAsync(7, It.IsAny<CancellationToken>()),
            Times.Once);
        _sharedChecklistCacheMock.Verify(
            c => c.InvalidateAsync(shareToken, It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [TestCase(true)]
    [TestCase(false)]
    public async Task DeleteCurrentAsync_ShouldBeIdempotentAndReturn200(bool existed)
    {
        // Cenário: Exclusão do checklist salvo tanto quando existe quanto quando já não existe no banco.
        // Objetivo: Garantir resposta 200 OK idempotente com Data=true e Checklist.Deleted.
        Guid? shareToken = existed ? Guid.NewGuid() : null;
        if (existed)
        {
            _repositoryMock
                .Setup(r => r.GetByUserKinkIdAsync(42, It.IsAny<CancellationToken>()))
                .ReturnsAsync(new UserKinkCheclist { Id = 10, UserKinkId = 42, IsActive = true });
            _shareRepositoryMock
                .Setup(r => r.RevokeActiveByChecklistIdAsync(10, It.IsAny<CancellationToken>()))
                .ReturnsAsync(shareToken);
        }
        else
        {
            _repositoryMock
                .Setup(r => r.GetByUserKinkIdAsync(42, It.IsAny<CancellationToken>()))
                .ReturnsAsync((UserKinkCheclist?)null);
        }

        _repositoryMock
            .Setup(r => r.DeleteByUserKinkIdAsync(42, It.IsAny<CancellationToken>()))
            .ReturnsAsync((existed, (Guid?)null));

        var response = await _sut.DeleteCurrentAsync(42);

        response.Success.Should().BeTrue();
        response.StatusCode.Should().Be(200);
        response.Data.Should().BeTrue();
        response.MessageKey.Should().Be(ChecklistMessageKeys.ChecklistDeleted);

        if (existed && shareToken.HasValue)
        {
            _sharedChecklistCacheMock.Verify(
                c => c.InvalidateAsync(shareToken.Value, It.IsAny<CancellationToken>()),
                Times.Once);
        }
        else
        {
            _sharedChecklistCacheMock.Verify(
                c => c.InvalidateAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>()),
                Times.Never);
        }
    }

    [Test]
    public async Task GenerateShareTokenAsync_WhenCompleteAndNoActiveShare_ShouldCreateShareRow()
    {
        var completeAnswers = BuildMinimalCompleteAnswersJson();
        var payloadId = Guid.NewGuid();
        var entity = new UserKinkCheclist
        {
            Id = 55,
            UserKinkId = 42,
            PayloadId = payloadId,
            SchemaVersion = "1.0.0",
            Language = "pt-BR",
            AnswersJsonProtected = ProtectTestAnswers(completeAnswers, 42, payloadId),
            Status = ChecklistCompletionStatusType.Completed,
            CompletedAtUtc = DateTime.UtcNow,
            IsActive = true,
            Version = 1
        };

        _repositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(42, It.IsAny<CancellationToken>()))
            .ReturnsAsync(entity);
        UserKinkChecklistShare? persisted = null;
        _shareRepositoryMock
            .Setup(r => r.AddAsync(It.IsAny<UserKinkChecklistShare>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkChecklistShare share, CancellationToken _) =>
            {
                share.Id = 901;
                persisted = share;
                return share;
            });

        var response = await _sut.GenerateShareTokenAsync(42, new GenerateChecklistShareRequestDto());

        response.Success.Should().BeTrue();
        response.StatusCode.Should().Be(200);
        response.Data!.ShareToken.Should().NotBe(Guid.Empty);
        response.Data.IsShareEnabled.Should().BeTrue();
        response.Data.CanEditShareMetadata.Should().BeFalse();
        response.Data.ExpiresAtUtc.Should().BeNull();
        persisted.Should().NotBeNull();
        persisted!.Label.Should().MatchRegex(@"^\d{4}-\d{2}-\d{2} \d{2}:\d{2} UTC$");
        persisted.ExpiresAtUtc.Should().BeNull();
        _shareRepositoryMock.Verify(
            r => r.AddAsync(It.Is<UserKinkChecklistShare>(s => s.UserKinkCheclistId == 55), It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Test]
    public async Task GenerateShareTokenAsync_WhenFreeRequestsExpiry_ShouldAllowExpirationPerWave5()
    {
        var entity = new UserKinkCheclist
        {
            Id = 55,
            UserKinkId = 42,
            SchemaVersion = "1.0.0",
            Language = "pt-BR",
            AnswersJsonProtected = "\"KCM1:complete\"",
            Status = ChecklistCompletionStatusType.Completed,
            CompletedAtUtc = DateTime.UtcNow,
            IsActive = true,
            Version = 1
        };

        _repositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(42, It.IsAny<CancellationToken>()))
            .ReturnsAsync(entity);

        var response = await _sut.GenerateShareTokenAsync(
            42,
            new GenerateChecklistShareRequestDto(ExpiresPreset: ChecklistShareExpiresPresets.Days30));

        response.StatusCode.Should().NotBe(403);
    }

    [Test]
    public async Task GenerateShareTokenAsync_WhenPaidWithDays30_ShouldCreateWithExpiresAtUtc()
    {
        _sharePlanLimitServiceMock
            .Setup(p => p.CanEditShareMetadataAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);
        _sharePlanLimitServiceMock
            .Setup(p => p.EvaluateCreateShareAsync(
                It.IsAny<long>(),
                It.IsAny<int>(),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(new ChecklistSharePlanLimitResult(
                true,
                false,
                5,
                0,
                Array.Empty<FluentValidation.Results.ValidationFailure>()));

        var completeAnswers = BuildMinimalCompleteAnswersJson();
        var payloadId = Guid.NewGuid();
        var entity = new UserKinkCheclist
        {
            Id = 55,
            UserKinkId = 42,
            PayloadId = payloadId,
            SchemaVersion = "1.0.0",
            Language = "pt-BR",
            AnswersJsonProtected = ProtectTestAnswers(completeAnswers, 42, payloadId),
            Status = ChecklistCompletionStatusType.Completed,
            CompletedAtUtc = DateTime.UtcNow,
            IsActive = true,
            Version = 1
        };

        _repositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(42, It.IsAny<CancellationToken>()))
            .ReturnsAsync(entity);
        UserKinkChecklistShare? persisted = null;
        _shareRepositoryMock
            .Setup(r => r.AddAsync(It.IsAny<UserKinkChecklistShare>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkChecklistShare share, CancellationToken _) =>
            {
                share.Id = 902;
                persisted = share;
                return share;
            });

        var before = DateTime.UtcNow;
        var response = await _sut.GenerateShareTokenAsync(
            42,
            new GenerateChecklistShareRequestDto(ExpiresPreset: ChecklistShareExpiresPresets.Days30));

        response.Success.Should().BeTrue();
        response.Data!.ExpiresAtUtc.Should().NotBeNull();
        persisted.Should().NotBeNull();
        persisted!.ExpiresAtUtc.Should().NotBeNull();
        persisted.ExpiresAtUtc!.Value.Should().BeAfter(before.AddDays(29));
        persisted.ExpiresAtUtc.Value.Should().BeBefore(before.AddDays(31));
    }

    [Test]
    public async Task UpdateShareMetadataAsync_WhenFreePlan_ShouldReturn403()
    {
        var entity = new UserKinkCheclist
        {
            Id = 55,
            UserKinkId = 42,
            SchemaVersion = "1.0.0",
            Language = "pt-BR",
            AnswersJsonProtected = "\"KCM1:empty\"",
            Status = ChecklistCompletionStatusType.Completed,
            IsActive = true
        };
        var share = new UserKinkChecklistShare
        {
            Id = 9,
            UserKinkCheclistId = 55,
            UserKinkId = 42,
            ShareToken = Guid.NewGuid(),
            Label = "2026-12-05 12:00 UTC",
            IsActive = true
        };

        _repositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(42, It.IsAny<CancellationToken>()))
            .ReturnsAsync(entity);
        _shareRepositoryMock
            .Setup(r => r.GetActiveByChecklistIdAsync(55, It.IsAny<CancellationToken>()))
            .ReturnsAsync(share);

        var response = await _sut.UpdateShareMetadataAsync(
            42,
            new UpdateChecklistShareMetadataRequestDto(Label: "Partner A"));

        response.Success.Should().BeFalse();
        response.StatusCode.Should().Be(403);
        response.MessageKey.Should().Be(ChecklistMessageKeys.ChecklistShareMetadataPaidOnly);
        _shareRepositoryMock.Verify(
            r => r.UpdateMetadataAsync(
                It.IsAny<long>(),
                It.IsAny<bool>(),
                It.IsAny<string?>(),
                It.IsAny<bool>(),
                It.IsAny<DateTime?>(),
                It.IsAny<DateTime>(),
                It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task UpdateShareMetadataAsync_WhenPaidPlan_ShouldUpdateLabelAndExpiresPreset()
    {
        _sharePlanLimitServiceMock
            .Setup(p => p.CanEditShareMetadataAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        var entity = new UserKinkCheclist
        {
            Id = 55,
            UserKinkId = 42,
            SchemaVersion = "1.0.0",
            Language = "pt-BR",
            AnswersJsonProtected = "\"KCM1:empty\"",
            Status = ChecklistCompletionStatusType.Completed,
            IsActive = true
        };
        var share = new UserKinkChecklistShare
        {
            Id = 9,
            UserKinkCheclistId = 55,
            UserKinkId = 42,
            ShareToken = Guid.NewGuid(),
            Label = "2026-12-05 12:00 UTC",
            IsActive = true,
            CreatedAt = DateTime.UtcNow.AddHours(-1)
        };

        _repositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(42, It.IsAny<CancellationToken>()))
            .ReturnsAsync(entity);
        _shareRepositoryMock
            .Setup(r => r.GetActiveByChecklistIdAsync(55, It.IsAny<CancellationToken>()))
            .ReturnsAsync(share);
        UserKinkChecklistShare? updated = null;
        _shareRepositoryMock
            .Setup(r => r.UpdateMetadataAsync(
                share.Id,
                It.IsAny<bool>(),
                It.IsAny<string?>(),
                It.IsAny<bool>(),
                It.IsAny<DateTime?>(),
                It.IsAny<DateTime>(),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((
                long _,
                bool updateLabel,
                string? label,
                bool updateExpiresAt,
                DateTime? expiresAtUtc,
                DateTime updatedAtUtc,
                CancellationToken _) =>
            {
                if (updateLabel)
                {
                    share.Label = label!;
                }

                if (updateExpiresAt)
                {
                    share.ExpiresAtUtc = expiresAtUtc;
                }

                share.UpdatedAt = updatedAtUtc;
                updated = share;
                return share;
            });

        var before = DateTime.UtcNow;
        var response = await _sut.UpdateShareMetadataAsync(
            42,
            new UpdateChecklistShareMetadataRequestDto(
                Label: " Partner A ",
                ExpiresPreset: ChecklistShareExpiresPresets.Days30));

        response.Success.Should().BeTrue();
        response.StatusCode.Should().Be(200);
        response.MessageKey.Should().Be(ChecklistMessageKeys.ChecklistShareMetadataUpdated);
        response.Data!.Label.Should().Be("Partner A");
        response.Data.CanEditShareMetadata.Should().BeTrue();
        updated.Should().NotBeNull();
        updated!.Label.Should().Be("Partner A");
        updated.ExpiresAtUtc.Should().NotBeNull();
        updated.ExpiresAtUtc!.Value.Should().BeAfter(before.AddDays(29));
        updated.ExpiresAtUtc.Value.Should().BeBefore(before.AddDays(31));
    }

    [Test]
    public async Task UpdateShareMetadataAsync_WhenPaidAndNonePreset_ShouldClearExpires()
    {
        _sharePlanLimitServiceMock
            .Setup(p => p.CanEditShareMetadataAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        var entity = new UserKinkCheclist
        {
            Id = 55,
            UserKinkId = 42,
            SchemaVersion = "1.0.0",
            Language = "pt-BR",
            AnswersJsonProtected = "\"KCM1:empty\"",
            Status = ChecklistCompletionStatusType.Completed,
            IsActive = true
        };
        var share = new UserKinkChecklistShare
        {
            Id = 9,
            UserKinkCheclistId = 55,
            UserKinkId = 42,
            ShareToken = Guid.NewGuid(),
            Label = "Link",
            ExpiresAtUtc = DateTime.UtcNow.AddDays(10),
            IsActive = true,
            CreatedAt = DateTime.UtcNow.AddHours(-1)
        };

        _repositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(42, It.IsAny<CancellationToken>()))
            .ReturnsAsync(entity);
        _shareRepositoryMock
            .Setup(r => r.GetActiveByChecklistIdAsync(55, It.IsAny<CancellationToken>()))
            .ReturnsAsync(share);
        _shareRepositoryMock
            .Setup(r => r.UpdateMetadataAsync(
                share.Id,
                It.IsAny<bool>(),
                It.IsAny<string?>(),
                It.IsAny<bool>(),
                It.IsAny<DateTime?>(),
                It.IsAny<DateTime>(),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((
                long _,
                bool updateLabel,
                string? label,
                bool updateExpiresAt,
                DateTime? expiresAtUtc,
                DateTime updatedAtUtc,
                CancellationToken _) =>
            {
                if (updateLabel)
                {
                    share.Label = label!;
                }

                if (updateExpiresAt)
                {
                    share.ExpiresAtUtc = expiresAtUtc;
                }

                share.UpdatedAt = updatedAtUtc;
                return share;
            });

        var response = await _sut.UpdateShareMetadataAsync(
            42,
            new UpdateChecklistShareMetadataRequestDto(ExpiresPreset: ChecklistShareExpiresPresets.None));

        response.Success.Should().BeTrue();
        response.Data!.ExpiresAtUtc.Should().BeNull();
    }

    // ---- Formato v2 de AnswersJson (CD-40/41/43/45) ----

    private const string EdgingLegacyId = "item_edging";
    private const string FormatSchemaVersion = "2.0";
    private const string SensitiveMarker = "segredo-privado-123";
    private static readonly DateTime StoredUpdatedAt = new(2026, 11, 1, 10, 0, 0, DateTimeKind.Utc);
    private static readonly DateTime StoredClientUpdatedAt = new(2026, 11, 2, 11, 0, 0, DateTimeKind.Utc);

    [Test]
    public async Task GetCurrentAsync_WhenStoredV1AndPersistOnRead_ShouldRewriteV2WithoutBumpingVersion()
    {
        // Cenário: Registro v1 (corpus legado) e ChecklistFormat:PersistOnRead ligado.
        // Objetivo: Regravar v2 num único UpdateAsync sem alterar Version, UpdatedAt e ClientUpdatedAtUtc.
        _formatOptions.PersistOnRead = true;
        var corpus = ChecklistTestCorpus.LoadLegacyAnswersV1();
        var entity = CreateStoredChecklist(42, corpus);
        var originalProtected = entity.AnswersJsonProtected;
        ArrangeGetAndUpdate(entity);

        var response = await _sut.GetCurrentAsync(42);

        response.Success.Should().BeTrue();
        entity.Version.Should().Be(5);
        entity.UpdatedAt.Should().Be(StoredUpdatedAt);
        entity.ClientUpdatedAtUtc.Should().Be(StoredClientUpdatedAt);
        entity.AnswersJsonProtected.Should().NotBe(originalProtected);
        ReadStoredPlain(entity).Should().Contain("\"formatVersion\":3");
        _repositoryMock.Verify(
            r => r.UpdateConvertedAnswersAsync(entity, It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Test]
    public async Task GetCurrentAsync_WhenStoredV1AndPersistOnRead_ShouldInvalidateActiveShareCache()
    {
        // Cenário: Registro v1 convertido na leitura enquanto existe um link compartilhado ativo.
        // Objetivo: Invalidar o cache do share ativo depois da gravação (E.5).
        _formatOptions.PersistOnRead = true;
        var entity = CreateStoredChecklist(42, ChecklistTestCorpus.LoadLegacyAnswersV1());
        ArrangeGetAndUpdate(entity);
        var share = new UserKinkChecklistShare { Id = 9, ShareToken = Guid.NewGuid(), IsActive = true };
        _shareRepositoryMock
            .Setup(r => r.GetActiveByChecklistIdAsync(entity.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(share);

        await _sut.GetCurrentAsync(42);

        _sharedChecklistCacheMock.Verify(
            c => c.InvalidateAsync(share.ShareToken, It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Test]
    public async Task GetCurrentAsync_WhenPersistOnReadAndConcurrencyException_ShouldIgnoreAndReturnData()
    {
        // Cenário: Upsert concorrente faz o UpdateAsync da conversão lançar DbUpdateConcurrencyException.
        // Objetivo: Engolir a exceção, devolver 200 com os dados, manter o payload original e não invalidar o cache.
        _formatOptions.PersistOnRead = true;
        var corpus = ChecklistTestCorpus.LoadLegacyAnswersV1();
        var entity = CreateStoredChecklist(42, corpus);
        var originalProtected = entity.AnswersJsonProtected;
        _repositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(42, It.IsAny<CancellationToken>()))
            .ReturnsAsync(entity);
        _repositoryMock
            .Setup(r => r.UpdateConvertedAnswersAsync(entity, It.IsAny<CancellationToken>()))
            .ThrowsAsync(new DbUpdateConcurrencyException());
        var share = new UserKinkChecklistShare { Id = 9, ShareToken = Guid.NewGuid(), IsActive = true };
        _shareRepositoryMock
            .Setup(r => r.GetActiveByChecklistIdAsync(entity.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(share);

        var response = await _sut.GetCurrentAsync(42);

        response.Success.Should().BeTrue();
        response.StatusCode.Should().Be(200);
        JsonNode.DeepEquals(JsonNode.Parse(response.Data!.AnswersJson), JsonNode.Parse(ToV3(corpus))).Should().BeTrue();
        entity.AnswersJsonProtected.Should().Be(originalProtected);
        _sharedChecklistCacheMock.Verify(
            c => c.InvalidateAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>()),
            Times.Never);
        _loggerMock.Verify(
            l => l.LogWarning(It.IsAny<string>(), It.Is<object[]>(a => a.Length == 1 && (long)a[0] == 42L)),
            Times.Once);
    }

    [Test]
    public async Task GetCurrentAsync_WhenPersistOnReadAndGenericDbUpdateException_ShouldRevertAndReturnData()
    {
        // Cenário: A gravação da conversão falha com uma DbUpdateException genérica (não de concorrência).
        // Objetivo: Devolver 200 com os dados lidos, reverter os campos protegidos e não invalidar o cache.
        _formatOptions.PersistOnRead = true;
        var corpus = ChecklistTestCorpus.LoadLegacyAnswersV1();
        var entity = CreateStoredChecklist(42, corpus);
        var originalProtected = entity.AnswersJsonProtected;
        var originalFormat = entity.PayloadFormat;
        var originalKek = entity.KekVersion;
        _repositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(42, It.IsAny<CancellationToken>()))
            .ReturnsAsync(entity);
        _repositoryMock
            .Setup(r => r.UpdateConvertedAnswersAsync(entity, It.IsAny<CancellationToken>()))
            .ThrowsAsync(new DbUpdateException("write failed"));
        _shareRepositoryMock
            .Setup(r => r.GetActiveByChecklistIdAsync(entity.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new UserKinkChecklistShare { Id = 9, ShareToken = Guid.NewGuid(), IsActive = true });

        var response = await _sut.GetCurrentAsync(42);

        response.Success.Should().BeTrue();
        response.StatusCode.Should().Be(200);
        JsonNode.DeepEquals(JsonNode.Parse(response.Data!.AnswersJson), JsonNode.Parse(ToV3(corpus))).Should().BeTrue();
        entity.AnswersJsonProtected.Should().Be(originalProtected);
        entity.PayloadFormat.Should().Be(originalFormat);
        entity.KekVersion.Should().Be(originalKek);
        _sharedChecklistCacheMock.Verify(
            c => c.InvalidateAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task GetCurrentAsync_WhenPersistOnReadFalse_ShouldNotWrite()
    {
        // Cenário: Registro v1 com PersistOnRead desligado (padrão).
        // Objetivo: Converter só em memória, sem nenhum UpdateAsync e sem invalidar cache.
        var entity = CreateStoredChecklist(42, ChecklistTestCorpus.LoadLegacyAnswersV1());
        var originalProtected = entity.AnswersJsonProtected;
        ArrangeGetAndUpdate(entity);

        var response = await _sut.GetCurrentAsync(42);

        response.Success.Should().BeTrue();
        entity.AnswersJsonProtected.Should().Be(originalProtected);
        _repositoryMock.Verify(
            r => r.UpdateConvertedAnswersAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task GetCurrentAsync_WhenStoredV2AndPersistOnRead_ShouldRewriteV3WithoutBumpingVersion()
    {
        // Cenário: Registro v2 (strings) e ChecklistFormat:PersistOnRead ligado.
        // Objetivo: Regravar em v3 numérico sem alterar Version, UpdatedAt e ClientUpdatedAtUtc.
        _formatOptions.PersistOnRead = true;
        var entity = CreateStoredChecklist(42, BuildStoredV2Json());
        ArrangeGetAndUpdate(entity);

        var response = await _sut.GetCurrentAsync(42);

        response.Success.Should().BeTrue();
        entity.Version.Should().Be(5);
        entity.UpdatedAt.Should().Be(StoredUpdatedAt);
        entity.ClientUpdatedAtUtc.Should().Be(StoredClientUpdatedAt);
        ReadStoredPlain(entity).Should().Contain("\"formatVersion\":3").And.Contain("\"primaryScale\":4");
        _repositoryMock.Verify(
            r => r.UpdateConvertedAnswersAsync(entity, It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Test]
    public async Task GetCurrentAsync_WhenStoredV3AndPersistOnRead_ShouldNotRewrite()
    {
        // Cenário: Registro já em v3 com PersistOnRead ligado.
        // Objetivo: Não regravar nada (idempotência).
        _formatOptions.PersistOnRead = true;
        var v3 = BuildStoredV2Json().Replace("\"formatVersion\":2", "\"formatVersion\":3", StringComparison.Ordinal)
            .Replace("\"primaryScale\":\"enjoy\"", "\"primaryScale\":4", StringComparison.Ordinal)
            .Replace("\"origin\":\"base\"", "\"origin\":0", StringComparison.Ordinal)
            .Replace("\"reviewStatus\":\"reviewed\"", "\"reviewStatus\":1", StringComparison.Ordinal);
        var entity = CreateStoredChecklist(42, v3);
        ArrangeGetAndUpdate(entity);

        var response = await _sut.GetCurrentAsync(42);

        response.Success.Should().BeTrue();
        JsonNode.Parse(response.Data!.AnswersJson)!["formatVersion"]!.GetValue<int>().Should().Be(3);
        _repositoryMock.Verify(
            r => r.UpdateConvertedAnswersAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task GetCurrentAsync_WhenStoredHasUnmappedValueAndPersistOnRead_ShouldNotRewrite()
    {
        // Cenário: Registro v2 com escala fora do mapa e PersistOnRead ligado.
        // Objetivo: Não regravar, para preservar o valor bruto; a leitura continua com sucesso.
        _formatOptions.PersistOnRead = true;
        var unmapped = BuildStoredV2Json().Replace("\"primaryScale\":\"enjoy\"", "\"primaryScale\":\"future_scale\"", StringComparison.Ordinal);
        var entity = CreateStoredChecklist(42, unmapped);
        var originalProtected = entity.AnswersJsonProtected;
        ArrangeGetAndUpdate(entity);

        var response = await _sut.GetCurrentAsync(42);

        response.Success.Should().BeTrue();
        entity.AnswersJsonProtected.Should().Be(originalProtected);
        _repositoryMock.Verify(
            r => r.UpdateConvertedAnswersAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task GetCurrentAsync_WhenStoredV2_ShouldAlwaysReturnV3()
    {
        // Cenário: Registro v2 lido pelo dono (sem nenhum parâmetro de formato).
        // Objetivo: Responder sempre o documento v3 numérico, chaveado por questionUid, com origin e reviewStatus.
        var entity = CreateStoredChecklist(42, BuildStoredV2Json());
        ArrangeGetAndUpdate(entity);

        var response = await _sut.GetCurrentAsync(42);

        var root = JsonNode.Parse(response.Data!.AnswersJson)!.AsObject();
        root["formatVersion"]!.GetValue<int>().Should().Be(ChecklistAnswersDocument.NumericFormatVersion);
        var entry = root["answers"]!.AsObject().Single(kv => kv.Value!["legacyId"]!.GetValue<string>() == EdgingLegacyId).Value!.AsObject();
        using (Assert.EnterMultipleScope())
        {
            entry["primaryScale"]!.GetValue<int>().Should().Be((int)ChecklistScaleLevelType.Enjoy);
            entry.ContainsKey("questionUid").Should().BeTrue();
            entry.ContainsKey("origin").Should().BeTrue();
        }
    }

    [Test]
    public async Task GetCurrentAsync_WhenStoredV1_ShouldReturnV3ByUid()
    {
        // Cenário: Registro v1 (mapa por ID legado) lido pelo dono.
        // Objetivo: Responder v3 chaveado por questionUid com o legacyId preservado.
        var entity = CreateStoredChecklist(42, "{\"" + EdgingLegacyId + "\":{\"primaryScale\":\"enjoy\"}}");
        ArrangeGetAndUpdate(entity);

        var response = await _sut.GetCurrentAsync(42);

        var root = JsonNode.Parse(response.Data!.AnswersJson)!.AsObject();
        root["formatVersion"]!.GetValue<int>().Should().Be(ChecklistAnswersDocument.NumericFormatVersion);
        root["answers"]!.AsObject().Should().ContainSingle();
        root["answers"]!.AsObject().First().Value!["legacyId"]!.GetValue<string>().Should().Be(EdgingLegacyId);
    }

    [Test]
    public async Task GetCurrentAsync_WhenV1PersistedThenReadWithoutPersist_ShouldReturnSameV3()
    {
        // Cenário: CD-45 local: v1 gravado, GetCurrent com PersistOnRead (grava v2), depois GetCurrent com PersistOnRead desligado.
        // Objetivo: A resposta v3 final é equivalente (JSON parseado) ao corpus original convertido.
        var corpus = ChecklistTestCorpus.LoadLegacyAnswersV1();
        var entity = CreateStoredChecklist(42, corpus);
        ArrangeGetAndUpdate(entity);

        _formatOptions.PersistOnRead = true;
        await _sut.GetCurrentAsync(42);
        ReadStoredPlain(entity).Should().Contain("\"formatVersion\":3");

        _formatOptions.PersistOnRead = false;
        var response = await _sut.GetCurrentAsync(42);

        JsonNode.DeepEquals(JsonNode.Parse(response.Data!.AnswersJson), JsonNode.Parse(ToV3(corpus))).Should().BeTrue();
    }

    [Test]
    public async Task GetCurrentAsync_WhenStoredJsonIsCorrupted_ShouldReturnStoredPayloadWithoutPersistingOrLoggingContent()
    {
        // Cenário: Payload decifrado que não é JSON válido, com PersistOnRead ligado.
        // Objetivo: Não derrubar a leitura (200), não gravar nada e logar só a categoria do erro.
        _formatOptions.PersistOnRead = true;
        var corrupted = "{broken " + SensitiveMarker;
        var entity = CreateStoredChecklist(42, corrupted);
        ArrangeGetAndUpdate(entity);

        var response = await _sut.GetCurrentAsync(42);

        response.Success.Should().BeTrue();
        response.StatusCode.Should().Be(200);
        response.Data!.AnswersJson.Should().Be(corrupted);
        _repositoryMock.Verify(
            r => r.UpdateConvertedAnswersAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()),
            Times.Never);
        LoggedArguments().Should().NotContain(a => a.Contains(SensitiveMarker, StringComparison.Ordinal));
    }

    [Test]
    public async Task GetCurrentAsync_WhenAnswersContainSensitiveText_ShouldNeverLogAnswerContent()
    {
        // Cenário: Conversão na leitura com chave desconhecida descartada, texto sensível e conflito de concorrência.
        // Objetivo: Nenhum argumento de log contém trechos das respostas, apenas contadores e identificadores.
        _formatOptions.PersistOnRead = true;
        var legacy = "{\"" + EdgingLegacyId + "\":{\"primaryScale\":\"enjoy\",\"otherText\":\"" + SensitiveMarker + "\"},"
            + "\"item_unknown_" + SensitiveMarker + "\":{\"primaryScale\":\"enjoy\"}}";
        var entity = CreateStoredChecklist(42, legacy);
        _repositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(42, It.IsAny<CancellationToken>()))
            .ReturnsAsync(entity);
        _repositoryMock
            .Setup(r => r.UpdateConvertedAnswersAsync(entity, It.IsAny<CancellationToken>()))
            .ThrowsAsync(new DbUpdateConcurrencyException());

        await _sut.GetCurrentAsync(42);

        LoggedArguments().Should().NotBeEmpty();
        LoggedArguments().Should().NotContain(a => a.Contains(SensitiveMarker, StringComparison.Ordinal)
            || a.Contains("primaryScale", StringComparison.Ordinal));
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenLegacyBody_ShouldStoreV3()
    {
        // Cenário: Cliente antigo envia corpo v1 no PUT.
        // Objetivo: Gravar v3 no banco e responder v3 equivalente ao corpo enviado.
        const string legacyBody = "{\"item_edging\":{\"primaryScale\":\"enjoy\",\"otherText\":\"nota\"}}";
        UserKinkCheclist? added = null;
        _repositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(7, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkCheclist?)null);
        _repositoryMock
            .Setup(r => r.AddAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkCheclist entity, CancellationToken _) =>
            {
                entity.Id = 77;
                added = entity;
                return entity;
            });

        var response = await _sut.UpsertCurrentAsync(
            7,
            new UpsertUserKinkChecklistRequestDto(FormatSchemaVersion, "pt-BR", legacyBody, DateTime.UtcNow));

        response.Success.Should().BeTrue();
        added.Should().NotBeNull();
        ReadStoredPlain(added!).Should().Contain("\"formatVersion\":3");
        added!.PayloadFormat.Should().Be(1);
        response.Data!.AnswersJson.Should().Be(ToV3(legacyBody));
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenAcceptLegacyWritesFalseAndLegacyBody_ShouldReject()
    {
        // Cenário: AcceptLegacyWrites desligado e corpo v1 no PUT.
        // Objetivo: Responder 400 com a chave Validation.Checklist.LegacyFormatNotAccepted, sem consultar ou gravar.
        _formatOptions.AcceptLegacyWrites = false;

        var response = await _sut.UpsertCurrentAsync(
            7,
            new UpsertUserKinkChecklistRequestDto(
                FormatSchemaVersion,
                "pt-BR",
                "{\"item_edging\":{\"primaryScale\":\"enjoy\"}}",
                DateTime.UtcNow));

        response.Success.Should().BeFalse();
        response.StatusCode.Should().Be(400);
        response.MessageKey.Should().Be(ValidationMessageKeys.ChecklistLegacyFormatNotAccepted);
        _repositoryMock.Verify(
            r => r.AddAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()),
            Times.Never);
        _repositoryMock.Verify(
            r => r.UpdateAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenAcceptLegacyWritesFalseAndV2Body_ShouldAcceptAndReturnV3()
    {
        // Cenário: AcceptLegacyWrites desligado e corpo v2 no PUT.
        // Objetivo: Aceitar o corpo v2 e responder o documento v3.
        _formatOptions.AcceptLegacyWrites = false;
        _repositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(7, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkCheclist?)null);
        _repositoryMock
            .Setup(r => r.AddAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkCheclist entity, CancellationToken _) => entity);

        var response = await _sut.UpsertCurrentAsync(
            7,
            new UpsertUserKinkChecklistRequestDto(
                FormatSchemaVersion,
                "pt-BR",
                BuildStoredV2Json().Replace(",\"reviewStatus\":\"reviewed\"", string.Empty, StringComparison.Ordinal),
                DateTime.UtcNow));

        response.Success.Should().BeTrue();
        JsonNode.Parse(response.Data!.AnswersJson)!["formatVersion"]!.GetValue<int>().Should().Be(3);
    }

    [Test]
    public async Task StartNewAsync_ShouldStoreEmptyV3()
    {
        // Cenário: Início de nova sessão de checklist.
        // Objetivo: Persistir {"formatVersion":3,"answers":{}} e responder o mesmo v3 vazio.
        UserKinkCheclist? added = null;
        _repositoryMock
            .Setup(r => r.AddAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkCheclist entity, CancellationToken _) =>
            {
                added = entity;
                return entity;
            });

        var response = await _sut.StartNewAsync(42, new StartNewUserKinkChecklistRequestDto());

        ReadStoredPlain(added!).Should().Be("{\"formatVersion\":3,\"answers\":{}}");
        response.Data!.AnswersJson.Should().Be("{\"formatVersion\":3,\"answers\":{}}");
    }

    [Test]
    public async Task StartNewAsync_WhenProfileHasDefaults_ShouldStoreAndReturnPrefilledEntries()
    {
        // Cenário: Perfil com default de texto restrito e de múltipla escolha; início de checklist sem nenhum parâmetro de formato.
        // Objetivo: Gravar e devolver entradas prefilled com origin base e UIDs corretos; o status segue InProgress.
        var schema = _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>().GetSchema("2.0")!;
        var text = schema.Items.First(i => i.ProfileEligible && i.Type == ChecklistQuestionType.RestrictedText);
        var multiple = schema.Items.First(i => i.ProfileEligible && i.Type == ChecklistQuestionType.MultipleChoice);
        ArrangeProfileDefaults(42, new Dictionary<string, ProfileChecklistDefault>
        {
            [text.QuestionUid] = new() { CustomText = SensitiveMarker },
            [multiple.QuestionUid] = new() { SelectedOptionUids = [multiple.Options[0].OptionUid] }
        });
        var added = ArrangeAddCapture();

        var response = await _sut.StartNewAsync(
            42,
            new StartNewUserKinkChecklistRequestDto());

        var returned = JsonNode.Parse(response.Data!.AnswersJson)!["answers"]!.AsObject();
        var stored = JsonNode.Parse(ReadStoredPlain(added.Value!))!["answers"]!.AsObject();
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.Data.Status.Should().Be(ChecklistCompletionStatusType.InProgress);
            returned.Select(kv => kv.Key).Should().BeEquivalentTo([text.QuestionUid, multiple.QuestionUid]);
            returned[text.QuestionUid]!["customText"]!.GetValue<string>().Should().Be(SensitiveMarker);
            returned[multiple.QuestionUid]!["selectedOptionUids"]!.AsArray()[0]!.GetValue<string>().Should().Be(multiple.Options[0].OptionUid);
            returned[multiple.QuestionUid]!["selectedOptions"]!.AsArray()[0]!.GetValue<string>().Should().Be(multiple.Options[0].LegacyId);
            returned.Select(kv => kv.Value!["reviewStatus"]!.GetValue<int>()).Should().OnlyContain(n => n == (int)ChecklistReviewStatusType.Prefilled);
            returned.Select(kv => kv.Value!["origin"]!.GetValue<int>()).Should().OnlyContain(n => n == (int)ChecklistItemOriginType.Base);
            // Armazenamento e resposta são v3 (enumeradores numéricos).
            stored.Select(kv => kv.Key).Should().BeEquivalentTo(returned.Select(kv => kv.Key));
            stored.Select(kv => kv.Value!["reviewStatus"]!.GetValue<int>()).Should().OnlyContain(n => n == (int)ChecklistReviewStatusType.Prefilled);
            stored.Select(kv => kv.Value!["origin"]!.GetValue<int>()).Should().OnlyContain(n => n == (int)ChecklistItemOriginType.Base);
            stored[text.QuestionUid]!["customText"]!.GetValue<string>().Should().Be(SensitiveMarker);
            LoggedArguments().Should().NotContain(a => a.Contains(SensitiveMarker, StringComparison.Ordinal));
        }
    }

    private Mock<IChecklistProfilePrefillService> _prefillSpy = null!;

    /// <summary>Embrulha o pré-preenchimento real num spy: por padrão delega ao real; os testes podem sobrescrever o retorno.</summary>
    private IChecklistProfilePrefillService ArrangePrefillSpy()
    {
        var real = new ChecklistProfilePrefillService(
            _profileRepositoryMock.Object,
            _serviceProvider.GetRequiredService<IProfilePayloadProtector>(),
            _serviceProvider.GetRequiredService<IChecklistAnswerKeyResolver>(),
            _loggerMock.Object);
        _prefillSpy = new Mock<IChecklistProfilePrefillService>();
        _prefillSpy
            .Setup(p => p.BuildAsync(It.IsAny<long>(), It.IsAny<ChecklistSchemaDefinition>(), It.IsAny<CancellationToken>()))
            .Returns((long id, ChecklistSchemaDefinition schema, CancellationToken ct) => real.BuildAsync(id, schema, ct));
        return _prefillSpy.Object;
    }

    private List<ChecklistSchemaItemDefinition> CompleteOnlyScaleQuestions() =>
        _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>()
            .GetSchema(ChecklistVersionType.Complete, FormatSchemaVersion)!.Items
            .Where(i => i.Type == ChecklistQuestionType.ScaleMatrix && i.LegacyId != EdgingLegacyId)
            .Where(i => _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>()
                .GetSchema(ChecklistVersionType.Minimal, FormatSchemaVersion)!.Items.All(m => m.QuestionUid != i.QuestionUid))
            .ToList();

    private static ChecklistAnswerEntry PrefilledScaleEntry(ChecklistSchemaItemDefinition question, ChecklistScaleLevelType scale) =>
        new(question.QuestionUid, question.LegacyId, scale, null, null, null, null, null, null, null,
            ChecklistItemOriginType.Base, ChecklistReviewStatusType.Prefilled);

    private void ArrangePrefillEntries(params ChecklistAnswerEntry[] entries) =>
        _prefillSpy
            .Setup(p => p.BuildAsync(It.IsAny<long>(), It.IsAny<ChecklistSchemaDefinition>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new ChecklistProfilePrefillResult(entries, 0));

    [Test]
    public async Task UpsertCurrentAsync_WhenUpgradingMinimalToComplete_ShouldPrefillOnlyNewUnansweredQuestionsAndKeepExistingAnswers()
    {
        // Cenário: Checklist Mínimo sobe para Completa; o perfil traz padrões para uma pergunta nova sem resposta,
        // para uma pergunta nova que o PUT já respondeu e para uma pergunta da Mínima.
        // Objetivo: Só a nova sem resposta entra como prefilled; as respostas enviadas nunca mudam e a pergunta da Mínima não é tocada.
        var existing = SeedChecklistWithForeignAnswer(ChecklistVersionType.Minimal);
        var newQuestions = CompleteOnlyScaleQuestions();
        var answered = newQuestions[0];
        var unanswered = newQuestions[1];
        var minimal = _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>()
            .GetSchema(FormatSchemaVersion)!.Items.Single(i => i.LegacyId == EdgingLegacyId);
        ArrangePrefillEntries(
            PrefilledScaleEntry(unanswered, ChecklistScaleLevelType.Curious),
            PrefilledScaleEntry(answered, ChecklistScaleLevelType.SoftLimit),
            PrefilledScaleEntry(minimal, ChecklistScaleLevelType.SoftLimit));
        var request = new UpsertUserKinkChecklistRequestDto(
            FormatSchemaVersion,
            "pt-BR",
            "{\"" + EdgingLegacyId + "\":{\"primaryScale\":\"favorite\"},\"" + answered.LegacyId + "\":{\"primaryScale\":\"enjoy\"}}",
            DateTime.UtcNow,
            VersionType: ChecklistVersionType.Complete);

        var response = await _sut.UpsertCurrentAsync(7, request);

        var answers = JsonNode.Parse(ReadStoredPlain(existing))!["answers"]!.AsObject();
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            existing.VersionType.Should().Be(ChecklistVersionType.Complete);
            answers.Count.Should().Be(3);
            answers[minimal.QuestionUid]!["primaryScale"]!.GetValue<int>().Should().Be((int)ChecklistScaleLevelType.Favorite);
            answers[minimal.QuestionUid]!["reviewStatus"].Should().BeNull();
            answers[answered.QuestionUid]!["primaryScale"]!.GetValue<int>().Should().Be((int)ChecklistScaleLevelType.Enjoy);
            answers[unanswered.QuestionUid]!["primaryScale"]!.GetValue<int>().Should().Be((int)ChecklistScaleLevelType.Curious);
            answers[unanswered.QuestionUid]!["reviewStatus"]!.GetValue<int>().Should().Be((int)ChecklistReviewStatusType.Prefilled);
            response.Data!.AnswersJson.Should().Contain(unanswered.QuestionUid);
        }

        _prefillSpy.Verify(
            p => p.BuildAsync(7, It.Is<ChecklistSchemaDefinition>(sc => sc.VersionType == ChecklistVersionType.Complete), It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Test]
    public async Task ApplyUpgradePrefill_WhenComingFromSimplified_ShouldFillQuestionsAlsoInMinimal()
    {
        // Cenário: Checklist Simplificado sobe para Completa; o perfil tem padrão para item_safeword_system
        // (existe na Mínima, mas não na Simplificada) e o PUT já traz uma resposta de escala.
        // Objetivo: O padrão da safeword entra como prefilled; a resposta de escala enviada permanece intacta.
        // Arrange
        var catalog = _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>();
        var simplified = catalog.GetSchema(ChecklistVersionType.Simplified, FormatSchemaVersion)!;
        var scale = simplified.Items.Single(i => i.LegacyId == EdgingLegacyId);
        var safeword = catalog.GetSchema(ChecklistVersionType.Complete, FormatSchemaVersion)!
            .Items.Single(i => i.LegacyId == "item_safeword_system");
        var existing = BuildExistingForVersionType(ChecklistVersionType.Simplified);
        var stored = "{\"formatVersion\":3,\"answers\":{\"" + scale.QuestionUid + "\":{\"questionUid\":\"" + scale.QuestionUid
            + "\",\"legacyId\":\"" + scale.LegacyId + "\",\"primaryScale\":" + (int)ChecklistScaleLevelType.Enjoy + "}}}";
        _serviceProvider.GetRequiredService<IChecklistPayloadProtector>().ProtectAnswers(existing, stored);
        ArrangeGetAndUpdate(existing);
        ArrangeProfileDefaults(7, new Dictionary<string, ProfileChecklistDefault>
        {
            [safeword.QuestionUid] = new() { SelectedOptionUids = [safeword.Options[0].OptionUid] }
        });
        var request = new UpsertUserKinkChecklistRequestDto(
            FormatSchemaVersion,
            "pt-BR",
            stored,
            DateTime.UtcNow,
            VersionType: ChecklistVersionType.Complete);

        // Act
        var response = await _sut.UpsertCurrentAsync(7, request);

        // Assert
        var answers = JsonNode.Parse(ReadStoredPlain(existing))!["answers"]!.AsObject();
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            existing.VersionType.Should().Be(ChecklistVersionType.Complete);
            answers[scale.QuestionUid]!["primaryScale"]!.GetValue<int>().Should().Be((int)ChecklistScaleLevelType.Enjoy);
            answers[scale.QuestionUid]!["reviewStatus"].Should().BeNull();
            answers[safeword.QuestionUid]!["selectedOptionUids"]![0]!.GetValue<string>().Should().Be(safeword.Options[0].OptionUid);
            answers[safeword.QuestionUid]!["reviewStatus"]!.GetValue<int>().Should().Be((int)ChecklistReviewStatusType.Prefilled);
        }
    }

    [Test]
    public async Task ApplyUpgradePrefill_WhenComingFromMinimal_ShouldNotFillQuestionsAlreadyInMinimal()
    {
        // Cenário: Checklist Mínimo sobe para Completa; o perfil tem padrão para item_safeword_system, que já está na Mínima.
        // Objetivo: A regressão 0→1 desconta os UIDs da Mínima: a safeword não é pré-preenchida.
        // Arrange
        var existing = SeedChecklistWithForeignAnswer(ChecklistVersionType.Minimal);
        var safeword = _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>()
            .GetSchema(ChecklistVersionType.Minimal, FormatSchemaVersion)!
            .Items.Single(i => i.LegacyId == "item_safeword_system");
        ArrangeProfileDefaults(7, new Dictionary<string, ProfileChecklistDefault>
        {
            [safeword.QuestionUid] = new() { SelectedOptionUids = [safeword.Options[0].OptionUid] }
        });

        // Act
        var response = await _sut.UpsertCurrentAsync(7, BuildEdgingUpsert(ChecklistVersionType.Complete));

        // Assert
        var answers = JsonNode.Parse(ReadStoredPlain(existing))!["answers"]!.AsObject();
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            existing.VersionType.Should().Be(ChecklistVersionType.Complete);
            answers.ContainsKey(safeword.QuestionUid).Should().BeFalse();
        }
    }

    [Test]
    public async Task ApplyUpgradePrefill_WhenComingFromSimplifiedAndQuestionAlreadyAnswered_ShouldNotOverwrite()
    {
        // Cenário: Subida Simplificada para Completa em que o PUT já traz resposta em item_safeword_system
        // e o perfil tem outro padrão para a mesma pergunta.
        // Objetivo: A resposta existente nunca é sobrescrita pelo pré-preenchimento.
        // Arrange
        var catalog = _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>();
        var simplified = catalog.GetSchema(ChecklistVersionType.Simplified, FormatSchemaVersion)!;
        var scale = simplified.Items.Single(i => i.LegacyId == EdgingLegacyId);
        var safeword = catalog.GetSchema(ChecklistVersionType.Complete, FormatSchemaVersion)!
            .Items.Single(i => i.LegacyId == "item_safeword_system");
        var existingOptionUid = safeword.Options[1].OptionUid;
        var existing = BuildExistingForVersionType(ChecklistVersionType.Simplified);
        var stored = "{\"formatVersion\":3,\"answers\":{\"" + scale.QuestionUid + "\":{\"questionUid\":\"" + scale.QuestionUid
            + "\",\"legacyId\":\"" + scale.LegacyId + "\",\"primaryScale\":" + (int)ChecklistScaleLevelType.Enjoy + "}}}";
        _serviceProvider.GetRequiredService<IChecklistPayloadProtector>().ProtectAnswers(existing, stored);
        ArrangeGetAndUpdate(existing);
        ArrangeProfileDefaults(7, new Dictionary<string, ProfileChecklistDefault>
        {
            [safeword.QuestionUid] = new() { SelectedOptionUids = [safeword.Options[0].OptionUid] }
        });
        var incoming = "{\"formatVersion\":3,\"answers\":{\"" + scale.QuestionUid + "\":{\"questionUid\":\"" + scale.QuestionUid
            + "\",\"legacyId\":\"" + scale.LegacyId + "\",\"primaryScale\":" + (int)ChecklistScaleLevelType.Enjoy + "},\""
            + safeword.QuestionUid + "\":{\"questionUid\":\"" + safeword.QuestionUid + "\",\"legacyId\":\"" + safeword.LegacyId
            + "\",\"selectedOptionUids\":[\"" + existingOptionUid + "\"]}}}";
        var request = new UpsertUserKinkChecklistRequestDto(
            FormatSchemaVersion,
            "pt-BR",
            incoming,
            DateTime.UtcNow,
            VersionType: ChecklistVersionType.Complete);

        // Act
        var response = await _sut.UpsertCurrentAsync(7, request);

        // Assert
        var answer = JsonNode.Parse(ReadStoredPlain(existing))!["answers"]![safeword.QuestionUid]!.AsObject();
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            answer["selectedOptionUids"]![0]!.GetValue<string>().Should().Be(existingOptionUid);
            answer["reviewStatus"].Should().BeNull();
        }
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenUpgradingAndProfileAnswersSaferSexBarriers_ShouldPrefillOnlyThatEmptyQuestionAndKeepExistingAnswers()
    {
        // Cenário: Subida Mínima para Completa; o perfil tem padrão para item_safer_sex_barriers (nova, vazia) e para uma pergunta da Mínima.
        // Objetivo: A nova entra como prefilled com a opção do perfil; a resposta existente da Mínima fica intacta.
        var existing = SeedChecklistWithForeignAnswer(ChecklistVersionType.Minimal);
        var catalog = _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>();
        var saferSex = catalog.GetSchema(ChecklistVersionType.Complete, FormatSchemaVersion)!.Items.Single(i => i.LegacyId == "item_safer_sex_barriers");
        var minimalText = catalog.GetSchema(ChecklistVersionType.Minimal, FormatSchemaVersion)!.Items
            .First(i => i.ProfileEligible && i.Type == ChecklistQuestionType.RestrictedText);
        ArrangeProfileDefaults(7, new Dictionary<string, ProfileChecklistDefault>
        {
            [saferSex.QuestionUid] = new() { SelectedOptionUid = saferSex.Options[1].OptionUid },
            [minimalText.QuestionUid] = new() { CustomText = SensitiveMarker }
        });

        var response = await _sut.UpsertCurrentAsync(7, BuildEdgingUpsert(ChecklistVersionType.Complete));

        var answers = JsonNode.Parse(ReadStoredPlain(existing))!["answers"]!.AsObject();
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            answers.Count.Should().Be(2);
            answers[saferSex.QuestionUid]!["selectedOptionUids"]![0]!.GetValue<string>().Should().Be(saferSex.Options[1].OptionUid);
            answers[saferSex.QuestionUid]!["reviewStatus"]!.GetValue<int>().Should().Be((int)ChecklistReviewStatusType.Prefilled);
            answers.ContainsKey(minimalText.QuestionUid).Should().BeFalse();
        }
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenUpgradingWithAnOptOutAnswer_ShouldNotPrefillOverIt()
    {
        // Cenário: Subida Mínima para Completa em que o PUT traz uma recusa numa pergunta nova com padrão no perfil.
        // Objetivo: O pré-preenchimento não sobrescreve a recusa.
        // Arrange
        var existing = SeedChecklistWithForeignAnswer(ChecklistVersionType.Minimal);
        var saferSex = _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>()
            .GetSchema(ChecklistVersionType.Complete, FormatSchemaVersion)!.Items.Single(i => i.LegacyId == "item_safer_sex_barriers");
        ArrangeProfileDefaults(7, new Dictionary<string, ProfileChecklistDefault>
        {
            [saferSex.QuestionUid] = new() { SelectedOptionUid = saferSex.Options[1].OptionUid }
        });
        var request = new UpsertUserKinkChecklistRequestDto(
            FormatSchemaVersion,
            "pt-BR",
            "{\"formatVersion\":3,\"answers\":{\"" + saferSex.QuestionUid + "\":{\"optOut\":0}}}",
            DateTime.UtcNow,
            VersionType: ChecklistVersionType.Complete);

        // Act
        var response = await _sut.UpsertCurrentAsync(7, request);

        // Assert
        var answer = JsonNode.Parse(ReadStoredPlain(existing))!["answers"]![saferSex.QuestionUid]!.AsObject();
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            answer["optOut"]!.GetValue<int>().Should().Be(0);
            answer["selectedOptionUid"].Should().BeNull();
            answer["reviewStatus"].Should().BeNull();
        }
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenSavingAnAlreadyCompleteChecklist_ShouldNotApplyTheUpgradePrefill()
    {
        // Cenário: Checklist já Completo recebe um PUT comum com versionType Complete.
        // Objetivo: O pré-preenchimento só roda na subida (Mínima salva + Complete pedido), nunca em save comum.
        SeedChecklistWithForeignAnswer(ChecklistVersionType.Complete);
        ArrangePrefillEntries(PrefilledScaleEntry(CompleteOnlyScaleQuestions()[0], ChecklistScaleLevelType.Curious));

        var response = await _sut.UpsertCurrentAsync(7, BuildEdgingUpsert(ChecklistVersionType.Complete));

        response.Success.Should().BeTrue();
        _prefillSpy.Verify(
            p => p.BuildAsync(It.IsAny<long>(), It.IsAny<ChecklistSchemaDefinition>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task StartNewAsync_WhenVersionTypeIsCompleteAndProfileHasNewQuestionDefault_ShouldPrefillItWithTheCompleteEdition()
    {
        // Cenário: start-new com versionType Complete e o pré-preenchimento devolvendo o padrão de uma pergunta só da Completa.
        // Objetivo: O serviço de perfil recebe a edição Completa e a resposta sai prefilled no checklist criado.
        var question = CompleteOnlyScaleQuestions()[0];
        ArrangePrefillEntries(PrefilledScaleEntry(question, ChecklistScaleLevelType.Curious));
        var added = ArrangeAddCapture();

        var response = await _sut.StartNewAsync(
            42,
            new StartNewUserKinkChecklistRequestDto(FormatSchemaVersion, VersionType: ChecklistVersionType.Complete));

        var stored = JsonNode.Parse(ReadStoredPlain(added.Value!))!["answers"]!.AsObject();
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            stored.Select(kv => kv.Key).Should().BeEquivalentTo([question.QuestionUid]);
            stored[question.QuestionUid]!["reviewStatus"]!.GetValue<int>().Should().Be((int)ChecklistReviewStatusType.Prefilled);
        }

        _prefillSpy.Verify(
            p => p.BuildAsync(42, It.Is<ChecklistSchemaDefinition>(sc => sc.VersionType == ChecklistVersionType.Complete), It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Test]
    public async Task StartNewAsync_WhenProfileHasNoDefaults_ShouldReturnEmptyAnswers()
    {
        // Cenário: Perfil existente sem defaults.
        // Objetivo: answers vazio no armazenamento e na resposta.
        ArrangeProfileDefaults(42, new Dictionary<string, ProfileChecklistDefault>());
        var added = ArrangeAddCapture();

        var response = await _sut.StartNewAsync(
            42,
            new StartNewUserKinkChecklistRequestDto());

        using (Assert.EnterMultipleScope())
        {
            response.Data!.AnswersJson.Should().Be("{\"formatVersion\":3,\"answers\":{}}");
            ReadStoredPlain(added.Value!).Should().Be("{\"formatVersion\":3,\"answers\":{}}");
        }
    }

    [Test]
    public async Task StartNewAsync_WhenProfileChangesAfterwards_ShouldNotAlterExistingChecklistAndEditingChecklistShouldNotAlterProfile()
    {
        // Cenário: Checklist iniciado com cópia dos defaults; depois o perfil muda e o checklist é salvo com edição.
        // Objetivo: Semântica de cópia (D-14): o checklist guardado não muda com o perfil e o perfil não muda com o checklist.
        var text = _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>().GetSchema("2.0")!
            .Items.First(i => i.ProfileEligible && i.Type == ChecklistQuestionType.RestrictedText);
        var profile = ArrangeProfileDefaults(42, new Dictionary<string, ProfileChecklistDefault>
        {
            [text.QuestionUid] = new() { CustomText = "original" }
        });
        var added = ArrangeAddCapture();
        await _sut.StartNewAsync(42, new StartNewUserKinkChecklistRequestDto());
        var storedBefore = ReadStoredPlain(added.Value!);
        var profileProtectedBeforeEdit = profile.MetadataProtected;

        profile.MetadataProtected = _serviceProvider.GetRequiredService<IProfilePayloadProtector>().ProtectMetadata(
            new UserKinkProfileMetadata
            {
                ChecklistDefaults = new Dictionary<string, ProfileChecklistDefault>
                {
                    [text.QuestionUid] = new() { CustomText = "alterado no perfil" }
                }
            },
            42,
            out _);
        var storedAfterProfileChange = ReadStoredPlain(added.Value!);
        var profileProtectedBeforeChecklistEdit = profile.MetadataProtected;
        ArrangeGetAndUpdate(added.Value!);
        var edited = new UpsertUserKinkChecklistRequestDto(
            "2.0",
            "pt-BR",
            "{\"formatVersion\":2,\"answers\":{\"" + text.QuestionUid + "\":{\"customText\":\"editado no checklist\","
            + "\"origin\":\"base\",\"reviewStatus\":\"reviewed\"}}}",
            DateTime.UtcNow);
        var upsert = await _sut.UpsertCurrentAsync(42, edited);

        using (Assert.EnterMultipleScope())
        {
            storedBefore.Should().Contain("original").And.Contain("\"reviewStatus\":0");
            storedAfterProfileChange.Should().Be(storedBefore);
            upsert.Success.Should().BeTrue();
            profile.MetadataProtected.Should().Be(profileProtectedBeforeChecklistEdit);
            profileProtectedBeforeEdit.Should().NotBe(profileProtectedBeforeChecklistEdit);
        }

        _profileRepositoryMock.Verify(
            r => r.UpdateAsync(It.IsAny<UserKinkProfile>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task StartNewAsync_WhenAllEligibleQuestionsArePrefilled_ShouldNotCountThemAsAnswered()
    {
        // Cenário: Checklist iniciado com todos os defaults elegíveis pré-preenchidos.
        // Objetivo: A completude ignora entradas prefilled (D-08): nenhuma pergunta respondida e checklist incompleto.
        var schema = _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>().GetSchema("2.0")!;
        var defaults = new Dictionary<string, ProfileChecklistDefault>();
        foreach (var item in schema.Items.Where(i => i.ProfileEligible))
        {
            defaults[item.QuestionUid] = item.Type switch
            {
                ChecklistQuestionType.SingleChoice => new ProfileChecklistDefault { SelectedOptionUid = item.Options[0].OptionUid },
                ChecklistQuestionType.MultipleChoice => new ProfileChecklistDefault { SelectedOptionUids = [item.Options[0].OptionUid] },
                _ => new ProfileChecklistDefault { CustomText = "texto" }
            };
        }

        ArrangeProfileDefaults(42, defaults);
        var added = ArrangeAddCapture();

        await _sut.StartNewAsync(42, new StartNewUserKinkChecklistRequestDto());
        var completion = await _serviceProvider.GetRequiredService<IChecklistCompletionService>()
            .EvaluateAsync("2.0", ReadStoredPlain(added.Value!));

        using (Assert.EnterMultipleScope())
        {
            JsonNode.Parse(ReadStoredPlain(added.Value!))!["answers"]!.AsObject().Count.Should().Be(defaults.Count);
            completion.IsComplete.Should().BeFalse();
            completion.AnsweredQuestions.Should().Be(0);
            completion.MissingItemIds.Should().HaveCount(schema.Items.Count);
        }
    }

    [Test]
    public async Task GetSharedByTokenAsync_ShouldReturnV3PublicViewWithoutOriginAndReviewStatusAndNeverPersist()
    {
        // Cenário: Link público de um registro v2 que guarda origin e reviewStatus.
        // Objetivo: Responder sempre em v3, sem origin/reviewStatus, e nunca gravar nada.
        var token = Guid.NewGuid();
        var entity = CreateStoredChecklist(42, BuildStoredV2Json());
        entity.Status = ChecklistCompletionStatusType.Completed;
        entity.CompletedAtUtc = DateTime.UtcNow;
        entity.Shares = new List<UserKinkChecklistShare>
        {
            new() { Id = 3, ShareToken = token, IsActive = true, UserKinkCheclistId = entity.Id }
        };
        _sharedChecklistCacheMock
            .Setup(c => c.TryGetAsync(token, It.IsAny<CancellationToken>()))
            .ReturnsAsync(entity);

        var response = await _sut.GetSharedByTokenAsync(
            token);

        response.Success.Should().BeTrue();
        var json = response.Data!.AnswersJson;
        json.Should().NotContain("origin").And.NotContain("reviewStatus");
        var root = JsonNode.Parse(json)!.AsObject();
        root["formatVersion"]!.GetValue<int>().Should().Be(ChecklistAnswersDocument.NumericFormatVersion);

        _repositoryMock.Verify(
            r => r.UpdateAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task GetSharedByTokenAsync_WhenUpgradedWithActiveLink_ShouldShowPrefilledAnswersOnlyAfterConfirmation()
    {
        // Cenário: subida para a Completa com link ativo; o perfil pré-preenche a safeword, depois confirmada.
        // Objetivo: a pré-preenchida sai como não respondida no link e aparece só depois da confirmação do dono.
        // Arrange
        var token = Guid.NewGuid();
        var catalog = _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>();
        var scale = catalog.GetSchema(ChecklistVersionType.Simplified, FormatSchemaVersion)!
            .Items.Single(i => i.LegacyId == EdgingLegacyId);
        var safeword = catalog.GetSchema(ChecklistVersionType.Complete, FormatSchemaVersion)!
            .Items.Single(i => i.LegacyId == "item_safeword_system");
        var existing = BuildExistingForVersionType(ChecklistVersionType.Simplified);
        var stored = "{\"formatVersion\":3,\"answers\":{\"" + scale.QuestionUid + "\":{\"questionUid\":\"" + scale.QuestionUid
            + "\",\"legacyId\":\"" + scale.LegacyId + "\",\"primaryScale\":" + (int)ChecklistScaleLevelType.Enjoy + "}}}";
        _serviceProvider.GetRequiredService<IChecklistPayloadProtector>().ProtectAnswers(existing, stored);
        ArrangeGetAndUpdate(existing);
        ArrangeProfileDefaults(7, new Dictionary<string, ProfileChecklistDefault>
        {
            [safeword.QuestionUid] = new() { SelectedOptionUids = [safeword.Options[0].OptionUid] }
        });
        _sharedChecklistCacheMock
            .Setup(c => c.TryGetAsync(token, It.IsAny<CancellationToken>()))
            .ReturnsAsync(existing);
        var share = new UserKinkChecklistShare { Id = 3, ShareToken = token, IsActive = true, UserKinkCheclistId = existing.Id };
        await _sut.UpsertCurrentAsync(7, new UpsertUserKinkChecklistRequestDto(
            FormatSchemaVersion, "pt-BR", stored, DateTime.UtcNow, VersionType: ChecklistVersionType.Complete));
        existing.Shares = new List<UserKinkChecklistShare> { share };

        // Act
        var before = await _sut.GetSharedByTokenAsync(token);
        var confirmed = ReadStoredPlain(existing).Replace("\"reviewStatus\":0", "\"reviewStatus\":1", StringComparison.Ordinal);
        await _sut.UpsertCurrentAsync(7, new UpsertUserKinkChecklistRequestDto(
            FormatSchemaVersion, "pt-BR", confirmed, DateTime.UtcNow, VersionType: ChecklistVersionType.Complete));
        existing.Shares = new List<UserKinkChecklistShare> { share };
        var after = await _sut.GetSharedByTokenAsync(token);

        // Assert
        using (Assert.EnterMultipleScope())
        {
            before.Success.Should().BeTrue();
            before.Data!.AnswersJson.Should().Contain(scale.QuestionUid).And.NotContain(safeword.QuestionUid);
            after.Success.Should().BeTrue();
            after.Data!.AnswersJson.Should().Contain(safeword.QuestionUid).And.NotContain("reviewStatus");
        }
    }

    [TestCase("0")]
    [TestCase("\"prefilled\"")]
    public async Task GetSharedByTokenAsync_WhenOnlyUnconfirmedPrefilledAnswers_ShouldReturn404(string reviewStatus)
    {
        // Cenário: link ativo de checklist em que todas as respostas são pré-preenchidas não confirmadas.
        // Objetivo: conta como link sem respostas (404 uniforme).
        var token = Guid.NewGuid();
        var uid = CompleteOnlyQuestionUid();
        var entity = CreateStoredChecklist(
            42,
            "{\"formatVersion\":3,\"answers\":{\"" + uid + "\":{\"primaryScale\":3,\"reviewStatus\":" + reviewStatus + "}}}");
        entity.VersionType = ChecklistVersionType.Complete;
        entity.Shares = new List<UserKinkChecklistShare>
        {
            new() { Id = 3, ShareToken = token, IsActive = true, UserKinkCheclistId = entity.Id }
        };
        _sharedChecklistCacheMock
            .Setup(c => c.TryGetAsync(token, It.IsAny<CancellationToken>()))
            .ReturnsAsync(entity);

        var response = await _sut.GetSharedByTokenAsync(token);

        response.StatusCode.Should().Be(404);
    }

    [Test]
    public async Task GetSharedByTokenAsync_WhenCompleteChecklistHasANewQuestion_ShouldShowItInThePublicLink()
    {
        // Cenário: Link público de um checklist Complete concluído com resposta de pergunta que só a Completa tem.
        // Objetivo: A visão pública lê pelo catálogo da edição: a pergunta nova aparece, sem origin/reviewStatus.
        var token = Guid.NewGuid();
        var entity = CreateStoredChecklist(42, BuildCompleteOnlyV3Answers((int)ChecklistScaleLevelType.Favorite));
        entity.VersionType = ChecklistVersionType.Complete;
        entity.Status = ChecklistCompletionStatusType.Completed;
        entity.CompletedAtUtc = DateTime.UtcNow;
        entity.Shares = new List<UserKinkChecklistShare>
        {
            new() { Id = 3, ShareToken = token, IsActive = true, UserKinkCheclistId = entity.Id }
        };
        _sharedChecklistCacheMock
            .Setup(c => c.TryGetAsync(token, It.IsAny<CancellationToken>()))
            .ReturnsAsync(entity);

        var response = await _sut.GetSharedByTokenAsync(token);

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.Data!.AnswersJson.Should().Contain(CompleteOnlyQuestionUid());
            response.Data.AnswersJson.Should().NotContain("origin").And.NotContain("reviewStatus");
        }
    }

    [TestCase(ChecklistVersionType.Minimal, true)]
    [TestCase(ChecklistVersionType.Minimal, false)]
    [TestCase(ChecklistVersionType.Complete, true)]
    [TestCase(ChecklistVersionType.Complete, false)]
    public async Task GetSharedByTokenAsync_ShouldReturnTheChecklistVersionTypeFromCacheAndFromDatabase(
        ChecklistVersionType versionType,
        bool resolvedFromCache)
    {
        // Cenário: Link público lido do cache e, depois de um cache invalidado (subida), do banco.
        // Objetivo: O DTO público sempre devolve o VersionType do checklist, para a página escolher o catálogo da edição.
        var token = Guid.NewGuid();
        var answers = versionType == ChecklistVersionType.Complete
            ? BuildCompleteOnlyV3Answers((int)ChecklistScaleLevelType.Favorite)
            : ChecklistTestCorpus.LoadLegacyAnswersV1();
        var entity = CreateStoredChecklist(42, answers);
        entity.VersionType = versionType;
        entity.Status = ChecklistCompletionStatusType.Completed;
        entity.CompletedAtUtc = DateTime.UtcNow;
        var share = new UserKinkChecklistShare { Id = 3, ShareToken = token, IsActive = true, UserKinkCheclistId = entity.Id };
        entity.Shares = new List<UserKinkChecklistShare> { share };
        if (resolvedFromCache)
        {
            _sharedChecklistCacheMock
                .Setup(c => c.TryGetAsync(token, It.IsAny<CancellationToken>()))
                .ReturnsAsync(entity);
        }
        else
        {
            _sharedChecklistCacheMock
                .Setup(c => c.TryGetAsync(token, It.IsAny<CancellationToken>()))
                .ReturnsAsync((UserKinkCheclist?)null);
            _shareRepositoryMock
                .Setup(r => r.GetActiveWithChecklistByTokenAsync(token, It.IsAny<CancellationToken>()))
                .ReturnsAsync((share, entity));
        }

        var response = await _sut.GetSharedByTokenAsync(token);

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.Data!.VersionType.Should().Be(versionType);
        }
    }

    [Test]
    public async Task GetCurrentAsync_WhenCompleteChecklistHasANewQuestion_ShouldReturnItToTheOwner()
    {
        // Cenário: Dono lê o checklist Complete salvo em v3 com resposta de pergunta que só a Completa tem.
        // Objetivo: A leitura usa o catálogo da edição: a resposta nova volta no JSON (e não é tratada como ilegível).
        var entity = CreateStoredChecklist(42, BuildCompleteOnlyV3Answers((int)ChecklistScaleLevelType.Enjoy));
        entity.VersionType = ChecklistVersionType.Complete;
        ArrangeGetAndUpdate(entity);

        var response = await _sut.GetCurrentAsync(42);

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.Data!.VersionType.Should().Be(ChecklistVersionType.Complete);
            response.Data.AnswersJson.Should().Contain(CompleteOnlyQuestionUid());
        }
    }

    [Test]
    public async Task GetSharedByTokenAsync_WhenStoredLegacyV1_ShouldReturnV3WithoutPersisting()
    {
        // Cenário: Registro antigo ainda em v1 acessado pelo link público, com PersistOnRead ligado.
        // Objetivo: Responder v3 legível e nunca persistir a conversão na rota pública (CD-43).
        _formatOptions.PersistOnRead = true;
        var token = Guid.NewGuid();
        var entity = CreateStoredChecklist(42, "{\"" + EdgingLegacyId + "\":{\"primaryScale\":\"enjoy\"}}");
        entity.Status = ChecklistCompletionStatusType.Completed;
        entity.Shares = new List<UserKinkChecklistShare> { new() { Id = 3, ShareToken = token, IsActive = true } };
        _sharedChecklistCacheMock
            .Setup(c => c.TryGetAsync(token, It.IsAny<CancellationToken>()))
            .ReturnsAsync(entity);

        var response = await _sut.GetSharedByTokenAsync(token);

        response.Success.Should().BeTrue();
        JsonNode.Parse(response.Data!.AnswersJson)!["answers"]!.AsObject().Single().Value!["primaryScale"]!.GetValue<int>().Should().Be((int)ChecklistScaleLevelType.Enjoy);
        _repositoryMock.Verify(
            r => r.UpdateConvertedAnswersAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task GetSharedByTokenAsync_WhenStoredJsonIsCorrupted_ShouldReturnUniform404WithoutLeakingPayload()
    {
        // Cenário: Payload decifrado ilegível em um link público.
        // Objetivo: Responder o 404 uniforme (sem 500 e sem expor o texto bruto) e não logar conteúdo.
        var token = Guid.NewGuid();
        var entity = CreateStoredChecklist(42, "{broken " + SensitiveMarker);
        entity.Status = ChecklistCompletionStatusType.Completed;
        entity.Shares = new List<UserKinkChecklistShare> { new() { Id = 3, ShareToken = token, IsActive = true } };
        _sharedChecklistCacheMock
            .Setup(c => c.TryGetAsync(token, It.IsAny<CancellationToken>()))
            .ReturnsAsync(entity);

        var response = await _sut.GetSharedByTokenAsync(token);

        response.Success.Should().BeFalse();
        response.StatusCode.Should().Be(404);
        response.MessageKey.Should().Be(ChecklistMessageKeys.ChecklistSharedNotFound);
        LoggedArguments().Should().NotContain(a => a.Contains(SensitiveMarker, StringComparison.Ordinal));
    }

    private const string RemovedQuestionUid = "question_0609eec6-567b-40e4-8c84-214e77d9b9ca";

    /// <summary>Documento chaveado com a pergunta removida (como um app antigo gravou) e uma resposta válida da Completa.</summary>
    private string BuildAnswersWithRemoved(int formatVersion)
    {
        var uid = CompleteOnlyQuestionUid();
        return "{\"formatVersion\":" + formatVersion + ",\"answers\":{\"" + RemovedQuestionUid + "\":{\"questionUid\":\"" + RemovedQuestionUid
            + "\",\"legacyId\":\"item_attraction_amputees\",\"selectedOption\":\"opt_aam_curious\"},\"" + uid + "\":{\"questionUid\":\"" + uid
            + "\",\"legacyId\":\"" + CompleteOnlyLegacyId + "\",\"primaryScale\":" + (int)ChecklistScaleLevelType.Favorite + "}}}";
    }

    [TestCase(2, false)]
    [TestCase(2, true)]
    [TestCase(3, false)]
    [TestCase(3, true)]
    public async Task GetCurrentAsync_WhenStoredHasRemovedQuestion_ShouldOmitItWithoutBumpingVersion(int formatVersion, bool persistOnRead)
    {
        // Cenário: Checklist Complete v2/v3 gravado com a pergunta removida e outra válida.
        // Objetivo: GET em v3 sem a removida; Version intacta; a leitura não regrava por causa do descarte.
        // Arrange
        _formatOptions.PersistOnRead = persistOnRead;
        var entity = CreateStoredChecklist(42, BuildAnswersWithRemoved(formatVersion));
        entity.VersionType = ChecklistVersionType.Complete;
        ArrangeGetAndUpdate(entity);

        // Act
        var response = await _sut.GetCurrentAsync(42);

        // Assert
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.Data!.AnswersJson.Should().Contain(CompleteOnlyQuestionUid()).And.NotContain(RemovedQuestionUid);
            entity.Version.Should().Be(5);
            _repositoryMock.Verify(
                r => r.UpdateConvertedAnswersAsync(entity, It.IsAny<CancellationToken>()),
                Times.Never());
            LoggedArguments().Should().Contain(a => a.Contains("discarded unknown entries", StringComparison.Ordinal))
                .And.NotContain(a => a.Contains("opt_aam", StringComparison.Ordinal));
            _loggerMock.Verify(l => l.LogDebug(It.IsAny<string>(), It.IsAny<object[]>()), Times.Once);
        }
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenBodyHasRemovedQuestion_ShouldSaveWithoutIt()
    {
        // Cenário: App antigo em cache faz PUT com versionType Complete e ainda envia a pergunta removida.
        // Objetivo: PUT aceito e salvo só com a resposta válida, sem registrar conteúdo.
        // Arrange
        UserKinkCheclist? added = null;
        ArrangeFirstSave(e => added = e);
        var request = new UpsertUserKinkChecklistRequestDto(
            FormatSchemaVersion, "pt-BR", BuildAnswersWithRemoved(2), DateTime.UtcNow,
            VersionType: ChecklistVersionType.Complete);

        // Act
        var response = await _sut.UpsertCurrentAsync(7, request);

        // Assert
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            JsonNode.Parse(ReadStoredPlain(added!))!["answers"]!.AsObject().Select(p => p.Key)
                .Should().Equal(CompleteOnlyQuestionUid());
            response.Data!.AnswersJson.Should().NotContain(RemovedQuestionUid);
            LoggedArguments().Should().NotContain(a => a.Contains("opt_aam", StringComparison.Ordinal));
        }
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenLegacyClientOnCompleteWithStoredRemovedAnswer_ShouldNotMergeItBack()
    {
        // Cenário: App antigo (sem versionType) faz PUT em checklist Complete que guarda a pergunta removida.
        // Objetivo: A mescla RC-61 mantém a resposta válida da Completa e descarta a removida, sem conflito de versão.
        // Arrange
        var existing = BuildExistingForVersionType(ChecklistVersionType.Complete);
        _serviceProvider.GetRequiredService<IChecklistPayloadProtector>()
            .ProtectAnswers(existing, BuildAnswersWithRemoved(3));
        ArrangeGetAndUpdate(existing);

        // Act
        var response = await _sut.UpsertCurrentAsync(7, BuildEdgingUpsert(null));

        // Assert
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            ReadStoredPlain(existing).Should().Contain(CompleteOnlyQuestionUid()).And.NotContain(RemovedQuestionUid);
            response.Data!.AnswersJson.Should().NotContain(RemovedQuestionUid);
        }
    }

    [TestCase(2)]
    [TestCase(3)]
    public async Task GetSharedByTokenAsync_WhenStoredHasRemovedQuestion_ShouldOmitItFromThePublicLink(int formatVersion)
    {
        // Cenário: Link público (entidade vinda do cache) de um checklist com a pergunta removida.
        // Objetivo: A visão pública responde com as demais respostas e sem a removida.
        // Arrange
        var token = Guid.NewGuid();
        var entity = CreateStoredChecklist(42, BuildAnswersWithRemoved(formatVersion));
        entity.VersionType = ChecklistVersionType.Complete;
        entity.Status = ChecklistCompletionStatusType.Completed;
        entity.CompletedAtUtc = DateTime.UtcNow;
        entity.Shares = new List<UserKinkChecklistShare>
        {
            new() { Id = 3, ShareToken = token, IsActive = true, UserKinkCheclistId = entity.Id }
        };
        _sharedChecklistCacheMock
            .Setup(c => c.TryGetAsync(token, It.IsAny<CancellationToken>()))
            .ReturnsAsync(entity);

        // Act
        var response = await _sut.GetSharedByTokenAsync(token);

        // Assert
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.Data!.AnswersJson.Should().Contain(CompleteOnlyQuestionUid()).And.NotContain(RemovedQuestionUid);
        }
    }

    /// <summary>Converte o JSON (v1, v2 ou v3) para o v3 esperado na resposta, usando o mesmo catálogo do serviço.</summary>
    private string ToV3(string json, string schemaVersion = FormatSchemaVersion) =>
        ChecklistAnswersDocument.Parse(
            json,
            schemaVersion,
            _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>(),
            _serviceProvider.GetRequiredService<IChecklistAnswerKeyResolver>()).ToJson();

    private UserKinkCheclist CreateStoredChecklist(long userKinkId, string plainAnswersJson)
    {
        var payloadId = Guid.NewGuid();
        return new UserKinkCheclist
        {
            Id = 15,
            UserKinkId = userKinkId,
            PayloadId = payloadId,
            SchemaVersion = FormatSchemaVersion,
            Language = "pt-BR",
            AnswersJsonProtected = ProtectTestAnswers(plainAnswersJson, userKinkId, payloadId),
            ClientUpdatedAtUtc = StoredClientUpdatedAt,
            Version = 5,
            IsActive = true,
            UpdatedAt = StoredUpdatedAt
        };
    }

    private UserKinkProfile ArrangeProfileDefaults(long userKinkId, Dictionary<string, ProfileChecklistDefault> defaults)
    {
        var profile = new UserKinkProfile
        {
            Id = 9,
            UserKinkId = userKinkId,
            MetadataProtected = _serviceProvider.GetRequiredService<IProfilePayloadProtector>().ProtectMetadata(
                new UserKinkProfileMetadata { ChecklistDefaults = defaults },
                userKinkId,
                out _),
            IsActive = true
        };
        _profileRepositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(userKinkId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(profile);
        return profile;
    }

    private StartNewCapture ArrangeAddCapture()
    {
        var capture = new StartNewCapture();
        _repositoryMock
            .Setup(r => r.AddAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkCheclist entity, CancellationToken _) =>
            {
                capture.Value = entity;
                return entity;
            });
        return capture;
    }

    private sealed class StartNewCapture
    {
        public UserKinkCheclist? Value { get; set; }
    }

    private void ArrangeGetAndUpdate(UserKinkCheclist entity)
    {
        _repositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(entity.UserKinkId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(entity);
        _repositoryMock
            .Setup(r => r.UpdateAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkCheclist e, CancellationToken _) => e);
    }

    private string ReadStoredPlain(UserKinkCheclist entity) =>
        _serviceProvider.GetRequiredService<IChecklistPayloadProtector>()
            .Unprotect(
                entity.AnswersJsonProtected,
                EnvelopeAadContext.Create(KcmCryptoConventions.ChecklistKind, entity.PayloadId, entity.UserKinkId));

    /// <summary>Documento v2 com origin e reviewStatus, para provar que eles não saem na visão pública nem na legada.</summary>
    private string BuildStoredV2Json()
    {
        var catalog = _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>();
        var question = catalog.GetSchema(FormatSchemaVersion)!.Items.Single(i => i.LegacyId == EdgingLegacyId);
        return "{\"formatVersion\":2,\"answers\":{\"" + question.QuestionUid + "\":{\"questionUid\":\"" + question.QuestionUid
            + "\",\"legacyId\":\"" + EdgingLegacyId + "\",\"primaryScale\":\"enjoy\",\"origin\":\"base\",\"reviewStatus\":\"reviewed\"}}}";
    }

    /// <summary>Todos os argumentos de todas as chamadas ao logger, como texto.</summary>
    private List<string> LoggedArguments()
    {
        var result = new List<string>();
        foreach (var invocation in _loggerMock.Invocations)
        {
            foreach (var argument in invocation.Arguments)
            {
                if (argument is object[] values)
                {
                    result.AddRange(values.Select(v => Convert.ToString(v, CultureInfo.InvariantCulture) ?? string.Empty));
                }
                else
                {
                    result.Add(Convert.ToString(argument, CultureInfo.InvariantCulture) ?? string.Empty);
                }
            }
        }

        return result;
    }

    private string ProtectTestAnswers(string plainAnswersJson, long userKinkId, Guid payloadId) =>
        _serviceProvider.GetRequiredService<IChecklistPayloadProtector>()
            .ProtectEnvelope(plainAnswersJson, EnvelopeAadContext.Create(KcmCryptoConventions.ChecklistKind, payloadId, userKinkId), out _);

    private string BuildMinimalCompleteAnswersJson()
    {
        var catalog = _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>();
        var schema = catalog.GetSchema("1.0.0")!;
        var map = new Dictionary<string, object>(StringComparer.Ordinal);
        foreach (var item in schema.Items)
        {
            map[item.Id] = item.Type switch
            {
                ChecklistQuestionType.ScaleMatrix => new { primaryScale = "enjoy" },
                ChecklistQuestionType.SingleChoice => new { selectedOption = item.Options[0].LegacyId },
                ChecklistQuestionType.MultipleChoice => new { selectedOptions = new[] { item.Options[0].LegacyId } },
                ChecklistQuestionType.RestrictedText => new { customText = "Safety note" },
                _ => new { primaryScale = "not_applicable" }
            };
        }

        return System.Text.Json.JsonSerializer.Serialize(map);
    }

    private static readonly DateTime SavedModeAt = new(2026, 6, 1, 0, 0, 0, DateTimeKind.Utc);

    private static string ModeAnswers(int? mode, DateTime? at = null)
    {
        var pair = mode is null
            ? string.Empty
            : ",\"viewMode\":" + mode + ",\"viewModeUpdatedAt\":\"" + at!.Value.ToString("O", CultureInfo.InvariantCulture) + "\"";
        return "{\"formatVersion\":3,\"answers\":{}" + pair + "}";
    }

    private UserKinkCheclist SeedChecklistWithViewMode(string storedPlain)
    {
        var entity = BuildExistingForVersionType(ChecklistVersionType.Minimal);
        _serviceProvider.GetRequiredService<IChecklistPayloadProtector>().ProtectAnswers(entity, storedPlain);
        ArrangeGetAndUpdate(entity);
        return entity;
    }

    private Task<SmartCoreHub.Core.SDK.Domain.DTOs.Common.ServiceResponse<UserKinkChecklistDto>> PutAnswersAsync(string answersJson, ChecklistVersionType? versionType = ChecklistVersionType.Minimal) =>
        _sut.UpsertCurrentAsync(7, new UpsertUserKinkChecklistRequestDto(
            FormatSchemaVersion, "pt-BR", answersJson, DateTime.UtcNow, VersionType: versionType));

    [TestCase(null, 0, 2, TestName = "incoming missing keeps saved")]
    [TestCase(1, 1, 1, TestName = "newer incoming wins")]
    [TestCase(1, 0, 1, TestName = "same instant incoming wins")]
    [TestCase(1, -1, 2, TestName = "older incoming keeps saved")]
    public async Task UpsertCurrentAsync_WhenViewModeIsDisputed_ShouldKeepTheMostRecent(int? incoming, int daysFromSaved, int expected)
    {
        // Cenário: PUT sobre checklist existente com o modo salvo "Guiado".
        // Objetivo: Vale o modo escolhido mais recentemente, mesmo com sobrescrita forçada (sem expectedVersion).
        // Arrange
        var existing = SeedChecklistWithViewMode(ModeAnswers(2, SavedModeAt));

        // Act
        var response = await PutAnswersAsync(ModeAnswers(incoming, SavedModeAt.AddDays(daysFromSaved)));

        // Assert
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            ChecklistAnswersDocument.TryReadViewMode(ReadStoredPlain(existing))!.Mode.Should().Be((ChecklistViewModeType)expected);
        }
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenViewModeDateIsInTheFuture_ShouldClampItToTheServerClock()
    {
        // Cenário: Aparelho com relógio adiantado em um ano.
        // Objetivo: Limitar a data para não travar as próximas escolhas.
        // Arrange
        var existing = SeedChecklistWithViewMode(ModeAnswers(null));

        // Act
        await PutAnswersAsync(ModeAnswers(0, DateTime.UtcNow.AddYears(1)));

        // Assert
        var stored = ChecklistAnswersDocument.TryReadViewMode(ReadStoredPlain(existing))!;
        using (Assert.EnterMultipleScope())
        {
            stored.Mode.Should().Be(ChecklistViewModeType.Classic);
            stored.UpdatedAtUtc.Should().BeCloseTo(DateTime.UtcNow, TimeSpan.FromMinutes(1));
        }
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenStoredViewModeCannotBeRead_ShouldStillSaveAndLogOnlyTheErrorType()
    {
        // Cenário: Envelope salvo cifrado para outro dono: a decifragem falha de verdade na autenticação.
        // Objetivo: Salvar as respostas enviadas e avisar uma única vez, só com o tipo do erro (LGPD).
        // Arrange
        var existing = BuildExistingForVersionType(ChecklistVersionType.Minimal);
        existing.PayloadId = Guid.NewGuid();
        var storedPlain = ModeAnswers(2, SavedModeAt);
        existing.AnswersJsonProtected = ProtectTestAnswers(storedPlain, existing.UserKinkId + 1, existing.PayloadId);
        ArrangeGetAndUpdate(existing);
        var readingStored = () => ReadStoredPlain(existing);
        readingStored.Should().Throw<PayloadUnreadableException>();
        var sent = BuildEdgingUpsert(ChecklistVersionType.Minimal);

        // Act
        var response = await _sut.UpsertCurrentAsync(existing.UserKinkId, sent);

        // Assert
        var saved = ReadStoredPlain(existing);
        var warning = _loggerMock.Invocations.Single(i => i.Method.Name == nameof(IAppLogger.LogWarning));
        var warningArguments = (object?[])warning.Arguments[1]!;
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            saved.Should().Contain(EdgingLegacyId).And.Contain("\"primaryScale\":" + (int)ChecklistScaleLevelType.Favorite);
            warningArguments.Should().Equal(existing.UserKinkId, nameof(PayloadUnreadableException));
            LoggedArguments().Should().NotContain(a =>
                a.Contains("formatVersion", StringComparison.Ordinal)
                || a.Contains("viewMode", StringComparison.Ordinal)
                || a.Contains("primaryScale", StringComparison.Ordinal)
                || a.Contains(EdgingLegacyId, StringComparison.Ordinal)
                || a.Contains(nameof(ChecklistViewModeType.Stepper), StringComparison.Ordinal));
        }
    }

    [TestCase(null, ChecklistVersionType.Complete, TestName = "upgrade to Complete keeps the mode")]
    [TestCase(ChecklistVersionType.Complete, null, TestName = "legacy client merge keeps the mode")]
    public async Task UpsertCurrentAsync_WhenAnswersAreRebuilt_ShouldKeepTheSavedViewMode(
        ChecklistVersionType? savedEdition,
        ChecklistVersionType? requestedEdition)
    {
        // Cenário: Subida de edição e mesclagem de app antigo (sem versionType) sem modo no envio.
        // Objetivo: O modo salvo sobrevive à reconstrução do documento.
        // Arrange
        var existing = SeedChecklistWithViewMode(ModeAnswers(0, SavedModeAt));
        existing.VersionType = savedEdition ?? ChecklistVersionType.Minimal;

        // Act
        var response = await PutAnswersAsync(ModeAnswers(null), requestedEdition);

        // Assert
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            ChecklistAnswersDocument.TryReadViewMode(ReadStoredPlain(existing))!.Mode.Should().Be(ChecklistViewModeType.Classic);
        }
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenViewModeIsSent_ShouldNotChangeTheCompletion()
    {
        // Cenário: Mesmo documento com e sem modo.
        // Objetivo: O modo não altera status nem conclusão.
        // Arrange
        SeedChecklistWithViewMode(ModeAnswers(null));
        var without = await PutAnswersAsync(ModeAnswers(null));

        // Act
        var with = await PutAnswersAsync(ModeAnswers(3, SavedModeAt));

        // Assert
        using (Assert.EnterMultipleScope())
        {
            with.Data!.Status.Should().Be(without.Data!.Status);
            with.Data.IsComplete.Should().Be(without.Data.IsComplete);
        }
    }

    [TestCase(0)]
    [TestCase(1)]
    public async Task UpsertCurrentAsync_WhenTheChecklistOnlyHasOptOuts_ShouldKeepTheShare(int optOut)
    {
        // Cenário: PUT só com uma recusa (inclusive o valor 0) em checklist com link ativo.
        // Objetivo: Recusa é conteúdo; o link não é revogado.
        // Arrange
        var existing = SeedChecklistWithViewMode(ModeAnswers(null));
        ArrangeActiveShare(existing.Id);
        var item = _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>()
            .GetSchema(FormatSchemaVersion)!.Items.First(i => i.Type == ChecklistQuestionType.RestrictedText);

        // Act
        var response = await PutAnswersAsync(
            "{\"formatVersion\":3,\"answers\":{\"" + item.QuestionUid + "\":{\"optOut\":" + optOut + "}}}");

        // Assert
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.Data!.IsShareEnabled.Should().BeTrue();
            ReadStoredPlain(existing).Should().Contain("\"optOut\":" + optOut);
        }

        _shareRepositoryMock.Verify(r => r.RevokeActiveByChecklistIdAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    private UserKinkChecklistShare ArrangeActiveShare(long checklistId)
    {
        var share = new UserKinkChecklistShare
        {
            Id = 1,
            UserKinkCheclistId = checklistId,
            ShareToken = Guid.NewGuid(),
            IsActive = true
        };
        _shareRepositoryMock
            .Setup(r => r.GetActiveByChecklistIdAsync(checklistId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(share);
        return share;
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenChecklistIsEmptied_ShouldRevokeTheShareAndInvalidateItsCache()
    {
        // Cenário: PUT sem nenhuma resposta em checklist com link ativo.
        // Objetivo: Revogar o link, invalidar o cache e devolver o checklist sem compartilhamento.
        // Arrange
        var existing = SeedChecklistWithViewMode(ModeAnswers(null));
        var share = ArrangeActiveShare(existing.Id);

        // Act
        var response = await PutAnswersAsync(ModeAnswers(null));

        // Assert
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.Data!.IsShareEnabled.Should().BeFalse();
            response.Data.ShareToken.Should().BeNull();
        }

        _shareRepositoryMock.Verify(r => r.RevokeActiveByChecklistIdAsync(existing.Id, It.IsAny<CancellationToken>()), Times.Once);
        _sharedChecklistCacheMock.Verify(c => c.InvalidateAsync(share.ShareToken, It.IsAny<CancellationToken>()), Times.Once);
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenChecklistKeepsAnswers_ShouldKeepTheShare()
    {
        // Cenário: PUT com resposta em checklist com link ativo.
        // Objetivo: Não revogar; só invalidar o cache.
        // Arrange
        var existing = SeedChecklistWithViewMode(ModeAnswers(null));
        var share = ArrangeActiveShare(existing.Id);

        // Act
        var response = await _sut.UpsertCurrentAsync(7, BuildEdgingUpsert(ChecklistVersionType.Minimal));

        // Assert
        response.Data!.IsShareEnabled.Should().BeTrue();
        _shareRepositoryMock.Verify(r => r.RevokeActiveByChecklistIdAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()), Times.Never);
        _sharedChecklistCacheMock.Verify(c => c.InvalidateAsync(share.ShareToken, It.IsAny<CancellationToken>()), Times.Once);
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenEmptyPutConflicts_ShouldNotRevokeTheShare()
    {
        // Cenário: PUT vazio com versão esperada desatualizada.
        // Objetivo: Nada é gravado nem revogado.
        // Arrange
        var existing = SeedChecklistWithViewMode(ModeAnswers(null));
        ArrangeActiveShare(existing.Id);

        // Act
        var response = await _sut.UpsertCurrentAsync(7, new UpsertUserKinkChecklistRequestDto(
            FormatSchemaVersion, "pt-BR", ModeAnswers(null), DateTime.UtcNow, ExpectedVersion: 99));

        // Assert
        response.StatusCode.Should().Be(409);
        _shareRepositoryMock.Verify(r => r.RevokeActiveByChecklistIdAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [TestCase(typeof(DbUpdateConcurrencyException))]
    [TestCase(typeof(InvalidOperationException))]
    public async Task UpsertCurrentAsync_WhenShareRevocationFails_ShouldReportTheSaveAndStillInvalidateTheCache(Type failure)
    {
        // Cenário: A gravação é confirmada e só a revogação do link falha.
        // Objetivo: Sucesso (nunca conflito de versão), link mantido na resposta, cache invalidado e log só com o tipo.
        // Arrange
        var existing = SeedChecklistWithViewMode(ModeAnswers(null));
        var share = ArrangeActiveShare(existing.Id);
        _shareRepositoryMock
            .Setup(r => r.RevokeActiveByChecklistIdAsync(existing.Id, It.IsAny<CancellationToken>()))
            .ThrowsAsync((Exception)Activator.CreateInstance(failure, "sensitive detail")!);

        using var requestAborted = new CancellationTokenSource();

        // Act
        var response = await _sut.UpsertCurrentAsync(
            7,
            new UpsertUserKinkChecklistRequestDto(
                FormatSchemaVersion, "pt-BR", ModeAnswers(null), DateTime.UtcNow, VersionType: ChecklistVersionType.Minimal),
            requestAborted.Token);

        // Assert
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.StatusCode.Should().Be(200);
            response.Data!.IsShareEnabled.Should().BeTrue();
            LoggedArguments().Should().Contain(failure.Name)
                .And.NotContain(a => a.Contains("sensitive detail", StringComparison.Ordinal));
        }

        // A invalidação não pode depender do token da requisição.
        _sharedChecklistCacheMock.Verify(
            c => c.InvalidateAsync(share.ShareToken, It.Is<CancellationToken>(t => !t.CanBeCanceled)),
            Times.Once);
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenLegacyMergeKeepsAnswersOfAnEmptyPut_ShouldKeepTheShare()
    {
        // Cenário: App antigo envia vazio para um checklist Completo que tem resposta fora da Mínima.
        // Objetivo: A decisão de revogar olha o que foi gravado, não o documento enviado.
        // Arrange
        var existing = SeedChecklistWithForeignAnswer(ChecklistVersionType.Complete);
        var share = ArrangeActiveShare(existing.Id);

        // Act
        var response = await PutAnswersAsync(ModeAnswers(null), null);

        // Assert
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.Data!.IsShareEnabled.Should().BeTrue();
            ReadStoredPlain(existing).Should().Contain(ForeignQuestionUid);
        }

        _shareRepositoryMock.Verify(r => r.RevokeActiveByChecklistIdAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()), Times.Never);
        _sharedChecklistCacheMock.Verify(c => c.InvalidateAsync(share.ShareToken, It.IsAny<CancellationToken>()), Times.Once);
    }

    private const string RetiredPhoneSexUid = "question_f70ab8e7-a6dc-4d04-b022-800fca250f0d";

    private static string RetiredPhoneSexAnswers() =>
        "{\"formatVersion\":3,\"answers\":{\"" + RetiredPhoneSexUid + "\":{\"questionUid\":\"" + RetiredPhoneSexUid
        + "\",\"legacyId\":\"item_phone_sex_partner\",\"primaryScale\":0}}}";

    private string PhoneSexUid() =>
        _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>()
            .GetSchema(ChecklistVersionType.Complete, FormatSchemaVersion)!
            .Items.Single(i => i.LegacyId == "item_phone_sex_others").QuestionUid;

    private UserKinkCheclist SeedRetiredPhoneSexAnswer(ChecklistVersionType versionType)
    {
        var entity = BuildExistingForVersionType(versionType);
        _serviceProvider.GetRequiredService<IChecklistPayloadProtector>().ProtectAnswers(entity, RetiredPhoneSexAnswers());
        ArrangeGetAndUpdate(entity);
        return entity;
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenLegacyClientAndStoredAnswerIsOfARetiredQuestion_ShouldKeepItAsTheRemainingOne()
    {
        // Cenário: PUT sem versionType sobre um checklist Completo que guarda a pergunta aposentada.
        // Objetivo: A resposta salva sobrevive na pergunta que permanece, inclusive o valor 0.
        // Arrange
        var existing = SeedRetiredPhoneSexAnswer(ChecklistVersionType.Complete);

        // Act
        var response = await _sut.UpsertCurrentAsync(7, BuildEdgingUpsert(null));

        // Assert
        var answers = JsonNode.Parse(ReadStoredPlain(existing))!["answers"]!.AsObject();
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            answers.ContainsKey(RetiredPhoneSexUid).Should().BeFalse();
            answers[PhoneSexUid()]!["primaryScale"]!.GetValue<int>().Should().Be(0);
        }
    }

    [Test]
    public async Task UpsertCurrentAsync_WhenUpgradingFromSimplifiedWithARetiredAnswer_ShouldSaveItAsTheRemainingOne()
    {
        // Cenário: Troca da Simplificada para a Completa enviando a resposta com o id aposentado.
        // Objetivo: A resposta é gravada na pergunta que permanece.
        // Arrange
        var existing = SeedRetiredPhoneSexAnswer(ChecklistVersionType.Simplified);
        var request = new UpsertUserKinkChecklistRequestDto(
            FormatSchemaVersion, "pt-BR", RetiredPhoneSexAnswers(), DateTime.UtcNow,
            VersionType: ChecklistVersionType.Complete);

        // Act
        var response = await _sut.UpsertCurrentAsync(7, request);

        // Assert
        var answers = JsonNode.Parse(ReadStoredPlain(existing))!["answers"]!.AsObject();
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            existing.VersionType.Should().Be(ChecklistVersionType.Complete);
            answers[PhoneSexUid()]!["primaryScale"]!.GetValue<int>().Should().Be(0);
        }
    }

    [Test]
    public async Task GetSharedByTokenAsync_WhenStoredAnswerIsOfARetiredQuestion_ShouldShowTheRemainingOne()
    {
        // Cenário: Link público de um checklist salvo antes da unificação.
        // Objetivo: A visão pública mostra a resposta na pergunta que permanece.
        // Arrange
        var token = Guid.NewGuid();
        var entity = CreateStoredChecklist(42, RetiredPhoneSexAnswers());
        entity.VersionType = ChecklistVersionType.Complete;
        entity.Status = ChecklistCompletionStatusType.Completed;
        entity.CompletedAtUtc = DateTime.UtcNow;
        entity.Shares = new List<UserKinkChecklistShare>
        {
            new() { Id = 3, ShareToken = token, IsActive = true, UserKinkCheclistId = entity.Id }
        };
        _sharedChecklistCacheMock
            .Setup(c => c.TryGetAsync(token, It.IsAny<CancellationToken>()))
            .ReturnsAsync(entity);

        // Act
        var response = await _sut.GetSharedByTokenAsync(token);

        // Assert
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.Data!.AnswersJson.Should().Contain(PhoneSexUid()).And.NotContain(RetiredPhoneSexUid);
        }
    }
}
