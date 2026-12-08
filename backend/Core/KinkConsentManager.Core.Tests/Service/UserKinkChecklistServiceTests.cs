using System.Globalization;
using System.Security.Cryptography;
using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Security;
using KinkConsentManager.Core.Domain.Validators.Checklists;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Infrastructure.Schemas;
using KinkConsentManager.Core.Service.API.DI;
using KinkConsentManager.Core.Service.Localization;
using KinkConsentManager.Core.Service.Mappings;
using KinkConsentManager.Core.Service.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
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
        services.AddSingleton<IChecklistSchemaCatalog, EmbeddedChecklistSchemaCatalog>();
        services.AddSingleton<IAppLogger>(_ => _loggerMock.Object);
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
            _sharePlanLimitServiceMock.Object);
        var validation = new UserKinkChecklistValidationDependencies(
            _serviceProvider.GetRequiredService<IValidator<UpsertUserKinkChecklistRequestDto>>(),
            _serviceProvider.GetRequiredService<IValidator<GenerateChecklistShareRequestDto>>(),
            _serviceProvider.GetRequiredService<IValidator<UpdateChecklistShareMetadataRequestDto>>(),
            _serviceProvider.GetRequiredService<IValidationMessageService>(),
            _serviceProvider.GetRequiredService<IErrorGetLocalizationService>());

        _sut = new UserKinkChecklistService(
            persistence,
            policy,
            validation,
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
        const string plainAnswers = "{\"item_rope\":{\"primaryScale\":\"enjoy\"}}";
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
        const string sensitiveAnswers = "{\"item_safeword\":{\"otherText\":\"segredo-privado-123\"}}";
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
            "{\"item_rope\":{\"primaryScale\":\"favorite\"}}",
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
            "{\"item_rope\":{\"primaryScale\":\"enjoy\"}}",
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
            "{\"item_rope\":{\"primaryScale\":\"enjoy\"}}",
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
                "scale_matrix" => new { primaryScale = "enjoy" },
                "single_choice" => new { selectedOption = "opt_sw_traffic_light" },
                "multiple_choice" => new { selectedOptions = new[] { "opt_a" } },
                "restricted_text" => new { customText = "Safety note" },
                _ => new { primaryScale = "not_applicable" }
            };
        }

        return System.Text.Json.JsonSerializer.Serialize(map);
    }
}
