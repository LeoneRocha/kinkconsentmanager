using System.Globalization;
using System.Security.Cryptography;
using System.Text.Json.Nodes;
using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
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
            new ChecklistProfilePrefillService(
                _profileRepositoryMock.Object,
                _serviceProvider.GetRequiredService<IProfilePayloadProtector>(),
                _serviceProvider.GetRequiredService<IChecklistAnswerKeyResolver>(),
                _loggerMock.Object));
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
        response.Data.AnswersJson.Should().Be(plainAnswers);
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
        response.Data.AnswersJson.Should().Be(plainAnswers);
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
        response.Data.AnswersJson.Should().Contain("favorite");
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
    public async Task StartNewAsync_WhenUnderLimit_ShouldClearCurrentFlagsAndCreateEmptyCurrent()
    {
        // Cenário: Conta sem checklist ativo (count=0) inicia nova sessão.
        // Objetivo: Criar current vazio Version=1 com AnswersJson="{}" e MessageKey Checklist.Started.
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
        response.Data.AnswersJson.Should().Be("{}");
        response.Data.IsCurrent.Should().BeTrue();
        response.Data.SchemaVersion.Should().Be("3.0");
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
        response.Data.AnswersJson.Should().Be("{}");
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
            Status = ChecklistCompletionStatus.Completed,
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
            Status = ChecklistCompletionStatus.Completed,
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
            Status = ChecklistCompletionStatus.Completed,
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
            Status = ChecklistCompletionStatus.Completed,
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
            r => r.UpdateAsync(It.IsAny<UserKinkChecklistShare>(), It.IsAny<CancellationToken>()),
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
            Status = ChecklistCompletionStatus.Completed,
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
            .Setup(r => r.UpdateAsync(It.IsAny<UserKinkChecklistShare>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkChecklistShare s, CancellationToken _) =>
            {
                updated = s;
                return s;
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
            Status = ChecklistCompletionStatus.Completed,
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
            .Setup(r => r.UpdateAsync(It.IsAny<UserKinkChecklistShare>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkChecklistShare s, CancellationToken _) => s);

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
        var corpus = ChecklistAnswersDocumentTests.LoadCorpus();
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
        var entity = CreateStoredChecklist(42, ChecklistAnswersDocumentTests.LoadCorpus());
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
        var corpus = ChecklistAnswersDocumentTests.LoadCorpus();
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
        JsonNode.DeepEquals(JsonNode.Parse(response.Data!.AnswersJson), JsonNode.Parse(corpus)).Should().BeTrue();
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
        var corpus = ChecklistAnswersDocumentTests.LoadCorpus();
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
        JsonNode.DeepEquals(JsonNode.Parse(response.Data!.AnswersJson), JsonNode.Parse(corpus)).Should().BeTrue();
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
        var entity = CreateStoredChecklist(42, ChecklistAnswersDocumentTests.LoadCorpus());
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

        var response = await _sut.GetCurrentAsync(42, default, ChecklistAnswersFormat.Numeric);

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

        var response = await _sut.GetCurrentAsync(42, default, ChecklistAnswersFormat.Current);

        response.Success.Should().BeTrue();
        entity.AnswersJsonProtected.Should().Be(originalProtected);
        _repositoryMock.Verify(
            r => r.UpdateConvertedAnswersAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task GetCurrentAsync_WithoutHeader_ShouldReturnLegacyView()
    {
        // Cenário: Registro v2 lido sem o cabeçalho X-KCM-Answers-Format (formato padrão Legacy).
        // Objetivo: Responder o mapa v1 por ID legado, sem formatVersion, UIDs, origin e reviewStatus.
        var entity = CreateStoredChecklist(42, BuildStoredV2Json());
        ArrangeGetAndUpdate(entity);

        var response = await _sut.GetCurrentAsync(42);

        var root = JsonNode.Parse(response.Data!.AnswersJson)!.AsObject();
        root.ContainsKey("formatVersion").Should().BeFalse();
        var entry = root[EdgingLegacyId]!.AsObject();
        entry["primaryScale"]!.GetValue<string>().Should().Be("enjoy");
        entry.ContainsKey("questionUid").Should().BeFalse();
        entry.ContainsKey("origin").Should().BeFalse();
        entry.ContainsKey("reviewStatus").Should().BeFalse();
    }

    [Test]
    public async Task GetCurrentAsync_WithHeader2_ShouldReturnV2()
    {
        // Cenário: Registro v1 lido com o cabeçalho X-KCM-Answers-Format: 2 (AnswersFormat.Current).
        // Objetivo: Responder o documento v2 chaveado por questionUid.
        var entity = CreateStoredChecklist(42, "{\"" + EdgingLegacyId + "\":{\"primaryScale\":\"enjoy\"}}");
        ArrangeGetAndUpdate(entity);

        var response = await _sut.GetCurrentAsync(42, default, ChecklistAnswersFormat.Current);

        var root = JsonNode.Parse(response.Data!.AnswersJson)!.AsObject();
        root["formatVersion"]!.GetValue<int>().Should().Be(2);
        root["answers"]!.AsObject().Should().ContainSingle();
        root["answers"]!.AsObject().First().Value!["legacyId"]!.GetValue<string>().Should().Be(EdgingLegacyId);
    }

    [Test]
    public async Task GetCurrentAsync_WhenV1PersistedThenReadWithoutPersistAndHeader_ShouldReturnEquivalentOriginal()
    {
        // Cenário: CD-45 local: v1 gravado, GetCurrent com PersistOnRead (grava v2), depois GetCurrent com PersistOnRead desligado e sem cabeçalho.
        // Objetivo: A resposta v1 final é equivalente (JSON parseado) ao corpus original.
        var corpus = ChecklistAnswersDocumentTests.LoadCorpus();
        var entity = CreateStoredChecklist(42, corpus);
        ArrangeGetAndUpdate(entity);

        _formatOptions.PersistOnRead = true;
        await _sut.GetCurrentAsync(42);
        ReadStoredPlain(entity).Should().Contain("\"formatVersion\":3");

        _formatOptions.PersistOnRead = false;
        var response = await _sut.GetCurrentAsync(42);

        JsonNode.DeepEquals(JsonNode.Parse(response.Data!.AnswersJson), JsonNode.Parse(corpus)).Should().BeTrue();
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
        // Objetivo: Gravar v3 no banco e responder v1 (sem cabeçalho) equivalente ao corpo enviado.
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
        JsonNode.DeepEquals(JsonNode.Parse(response.Data!.AnswersJson), JsonNode.Parse(legacyBody)).Should().BeTrue();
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
    public async Task UpsertCurrentAsync_WhenAcceptLegacyWritesFalseAndV2Body_ShouldAcceptAndReturnV2WithHeader()
    {
        // Cenário: AcceptLegacyWrites desligado e corpo v2 no PUT, pedindo resposta v2.
        // Objetivo: Aceitar o corpo v2 e responder o documento v2.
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
                DateTime.UtcNow),
            default,
            ChecklistAnswersFormat.Current);

        response.Success.Should().BeTrue();
        JsonNode.Parse(response.Data!.AnswersJson)!["formatVersion"]!.GetValue<int>().Should().Be(2);
    }

    [Test]
    public async Task StartNewAsync_ShouldStoreEmptyV3()
    {
        // Cenário: Início de nova sessão de checklist.
        // Objetivo: Persistir {"formatVersion":3,"answers":{}} e responder "{}" no formato v1 padrão e v2 com o cabeçalho.
        UserKinkCheclist? added = null;
        _repositoryMock
            .Setup(r => r.AddAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkCheclist entity, CancellationToken _) =>
            {
                added = entity;
                return entity;
            });

        var legacyResponse = await _sut.StartNewAsync(42, new StartNewUserKinkChecklistRequestDto());
        var currentResponse = await _sut.StartNewAsync(
            42,
            new StartNewUserKinkChecklistRequestDto(),
            default,
            ChecklistAnswersFormat.Current);

        ReadStoredPlain(added!).Should().Be("{\"formatVersion\":3,\"answers\":{}}");
        legacyResponse.Data!.AnswersJson.Should().Be("{}");
        currentResponse.Data!.AnswersJson.Should().Be("{\"formatVersion\":2,\"answers\":{}}");
    }

    [Test]
    public async Task StartNewAsync_WhenProfileHasDefaultsAndV2Requested_ShouldStoreAndReturnPrefilledEntries()
    {
        // Cenário: Perfil com default de texto restrito e de múltipla escolha; início de checklist com X-KCM-Answers-Format: 2.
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
            new StartNewUserKinkChecklistRequestDto(),
            default,
            ChecklistAnswersFormat.Current);

        var returned = JsonNode.Parse(response.Data!.AnswersJson)!["answers"]!.AsObject();
        var stored = JsonNode.Parse(ReadStoredPlain(added.Value!))!["answers"]!.AsObject();
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.Data.Status.Should().Be(ChecklistCompletionStatus.InProgress);
            returned.Select(kv => kv.Key).Should().BeEquivalentTo([text.QuestionUid, multiple.QuestionUid]);
            returned[text.QuestionUid]!["customText"]!.GetValue<string>().Should().Be(SensitiveMarker);
            returned[multiple.QuestionUid]!["selectedOptionUids"]!.AsArray()[0]!.GetValue<string>().Should().Be(multiple.Options[0].OptionUid);
            returned[multiple.QuestionUid]!["selectedOptions"]!.AsArray()[0]!.GetValue<string>().Should().Be(multiple.Options[0].LegacyId);
            returned.Select(kv => kv.Value!["reviewStatus"]!.GetValue<string>()).Should().OnlyContain(s => s == "prefilled");
            returned.Select(kv => kv.Value!["origin"]!.GetValue<string>()).Should().OnlyContain(s => s == "base");
            // O armazenamento é v3 (enumeradores numéricos); a resposta v2 traz as strings equivalentes.
            stored.Select(kv => kv.Key).Should().BeEquivalentTo(returned.Select(kv => kv.Key));
            stored.Select(kv => kv.Value!["reviewStatus"]!.GetValue<int>()).Should().OnlyContain(n => n == (int)ChecklistReviewStatus.Prefilled);
            stored.Select(kv => kv.Value!["origin"]!.GetValue<int>()).Should().OnlyContain(n => n == (int)ChecklistItemOrigin.Base);
            stored[text.QuestionUid]!["customText"]!.GetValue<string>().Should().Be(SensitiveMarker);
            LoggedArguments().Should().NotContain(a => a.Contains(SensitiveMarker, StringComparison.Ordinal));
        }
    }

    [Test]
    public async Task StartNewAsync_WhenProfileHasDefaultsButClientIsLegacy_ShouldKeepAnswersEmptyAndSkipProfile()
    {
        // Cenário: Perfil com defaults, mas a requisição não envia X-KCM-Answers-Format (cliente legado).
        // Objetivo: Manter o comportamento atual (answers vazio, resposta "{}") sem nem ler o perfil.
        var text = _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>().GetSchema("2.0")!
            .Items.First(i => i.ProfileEligible && i.Type == ChecklistQuestionType.RestrictedText);
        ArrangeProfileDefaults(42, new Dictionary<string, ProfileChecklistDefault>
        {
            [text.QuestionUid] = new() { CustomText = SensitiveMarker }
        });
        var added = ArrangeAddCapture();

        var response = await _sut.StartNewAsync(42, new StartNewUserKinkChecklistRequestDto());

        using (Assert.EnterMultipleScope())
        {
            response.Data!.AnswersJson.Should().Be("{}");
            ReadStoredPlain(added.Value!).Should().Be("{\"formatVersion\":3,\"answers\":{}}");
        }

        _profileRepositoryMock.Verify(
            r => r.GetByUserKinkIdAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task StartNewAsync_WhenProfileHasNoDefaultsAndV2Requested_ShouldReturnEmptyAnswers()
    {
        // Cenário: Perfil existente sem defaults e cabeçalho 2.
        // Objetivo: answers vazio no armazenamento e na resposta.
        ArrangeProfileDefaults(42, new Dictionary<string, ProfileChecklistDefault>());
        var added = ArrangeAddCapture();

        var response = await _sut.StartNewAsync(
            42,
            new StartNewUserKinkChecklistRequestDto(),
            default,
            ChecklistAnswersFormat.Current);

        using (Assert.EnterMultipleScope())
        {
            response.Data!.AnswersJson.Should().Be("{\"formatVersion\":2,\"answers\":{}}");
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
        await _sut.StartNewAsync(42, new StartNewUserKinkChecklistRequestDto(), default, ChecklistAnswersFormat.Current);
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
        var upsert = await _sut.UpsertCurrentAsync(42, edited, default, ChecklistAnswersFormat.Current);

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

        await _sut.StartNewAsync(42, new StartNewUserKinkChecklistRequestDto(), default, ChecklistAnswersFormat.Current);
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

    [TestCase(false)]
    [TestCase(true)]
    public async Task GetSharedByTokenAsync_ShouldReturnPublicViewWithoutOriginAndReviewStatusAndNeverPersist(bool v2Requested)
    {
        // Cenário: Link público de um registro v2 que guarda origin e reviewStatus, em v1 e em v2.
        // Objetivo: Responder sem origin/reviewStatus no formato pedido e nunca gravar nada.
        var token = Guid.NewGuid();
        var entity = CreateStoredChecklist(42, BuildStoredV2Json());
        entity.Status = ChecklistCompletionStatus.Completed;
        entity.CompletedAtUtc = DateTime.UtcNow;
        entity.Shares = new List<UserKinkChecklistShare>
        {
            new() { Id = 3, ShareToken = token, IsActive = true, UserKinkCheclistId = entity.Id }
        };
        _sharedChecklistCacheMock
            .Setup(c => c.TryGetAsync(token, It.IsAny<CancellationToken>()))
            .ReturnsAsync(entity);

        var response = await _sut.GetSharedByTokenAsync(
            token,
            default,
            v2Requested ? ChecklistAnswersFormat.Current : ChecklistAnswersFormat.Legacy);

        response.Success.Should().BeTrue();
        var json = response.Data!.AnswersJson;
        json.Should().NotContain("origin").And.NotContain("reviewStatus");
        var root = JsonNode.Parse(json)!.AsObject();
        root.ContainsKey("formatVersion").Should().Be(v2Requested);
        if (!v2Requested)
        {
            root.ContainsKey(EdgingLegacyId).Should().BeTrue();
        }

        _repositoryMock.Verify(
            r => r.UpdateAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task GetSharedByTokenAsync_WhenStoredLegacyV1_ShouldStayReadableWithoutPersisting()
    {
        // Cenário: Registro antigo ainda em v1 acessado pelo link público, com PersistOnRead ligado.
        // Objetivo: Continuar legível em v1 e nunca persistir a conversão na rota pública (CD-43).
        _formatOptions.PersistOnRead = true;
        var token = Guid.NewGuid();
        var entity = CreateStoredChecklist(42, "{\"" + EdgingLegacyId + "\":{\"primaryScale\":\"enjoy\"}}");
        entity.Status = ChecklistCompletionStatus.Completed;
        entity.Shares = new List<UserKinkChecklistShare> { new() { Id = 3, ShareToken = token, IsActive = true } };
        _sharedChecklistCacheMock
            .Setup(c => c.TryGetAsync(token, It.IsAny<CancellationToken>()))
            .ReturnsAsync(entity);

        var response = await _sut.GetSharedByTokenAsync(token);

        response.Success.Should().BeTrue();
        JsonNode.Parse(response.Data!.AnswersJson)![EdgingLegacyId]!["primaryScale"]!.GetValue<string>().Should().Be("enjoy");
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
        entity.Status = ChecklistCompletionStatus.Completed;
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
                new PayloadContext(PayloadContext.ChecklistKind, entity.PayloadId, entity.UserKinkId));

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
            .ProtectEnvelope(plainAnswersJson, new PayloadContext(PayloadContext.ChecklistKind, payloadId, userKinkId), out _);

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
}
