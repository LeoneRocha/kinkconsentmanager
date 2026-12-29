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
using KinkConsentManager.Core.Domain.Models.Checklists;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Domain.Security;
using KinkConsentManager.Core.Domain.Validators.Checklists;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Infrastructure.Repositories;
using KinkConsentManager.Core.Infrastructure.Schemas;
using KinkConsentManager.Core.Service.API.DI;
using KinkConsentManager.Core.Service.Localization;
using KinkConsentManager.Core.Service.Services;
using KinkConsentManager.Core.Tests.Infrastructure;
using Microsoft.EntityFrameworkCore;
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
public sealed class UserKinkChecklistShareCacheLifecycleTests
{
    private ServiceProvider _serviceProvider = null!;
    private Mock<IUserKinkChecklistRepository> _checklistRepoMock = null!;
    private Mock<IUserKinkChecklistShareRepository> _shareRepoMock = null!;
    private Mock<IUserKinkProfileRepository> _profileRepoMock = null!;
    private Mock<IChecklistPlanLimitService> _planLimitMock = null!;
    private Mock<IChecklistSharePlanLimitService> _shareLimitMock = null!;
    private Mock<ISharedChecklistCacheService> _cacheMock = null!;
    private Mock<IAppLogger> _loggerMock = null!;
    private IChecklistPayloadProtector _payloadProtector = null!;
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
        _loggerMock = new Mock<IAppLogger>();

        _shareLimitMock
            .Setup(s => s.CanEditShareMetadataAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);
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
        services.AddSingleton<IChecklistSchemaCatalog>(ChecklistCatalogTestFactory.Create());
        services.AddSingleton<IChecklistAnswerKeyResolver, ChecklistAnswerKeyResolver>();
        services.AddScoped<IChecklistCompletionService, ChecklistCompletionService>();
        services.AddValidatorsFromAssemblyContaining<UpsertUserKinkChecklistRequestValidator>();
        services.AddApplicationCompression(configuration);
        services.AddKcmCrypto(configuration);

        _serviceProvider = services.BuildServiceProvider();
        _payloadProtector = _serviceProvider.GetRequiredService<IChecklistPayloadProtector>();
        _schemaCatalog = _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>();

        _sut = new UserKinkChecklistService(
            new UserKinkChecklistPersistenceDependencies(
                _checklistRepoMock.Object,
                _shareRepoMock.Object,
                _cacheMock.Object,
                _profileRepoMock.Object),
            new UserKinkChecklistPolicyDependencies(
                _payloadProtector,
                _serviceProvider.GetRequiredService<IChecklistCompletionService>(),
                _planLimitMock.Object,
                _shareLimitMock.Object,
                new ChecklistProfilePrefillService(
                    _profileRepoMock.Object,
                    _serviceProvider.GetRequiredService<IProfilePayloadProtector>(),
                    _serviceProvider.GetRequiredService<IChecklistAnswerKeyResolver>(),
                    _loggerMock.Object)),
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
            _loggerMock.Object,
            _serviceProvider.GetRequiredService<IProfilePayloadProtector>());
    }

    [TearDown]
    public void TearDown() => _serviceProvider.Dispose();

    [Test]
    public async Task GenerateShareTokenAsync_WhenCreatingNewShare_ShouldNeverCallSetAsync()
    {
        // Cenário: BE-T10 / RN-02 — Criação de novo link compartilhado.
        // Objetivo: Escrita nunca chama SetAsync; somente a leitura pública grava no cache.
        var checklist = CreateCompletedChecklist(userKinkId: 10, out _);
        _checklistRepoMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(checklist);
        _shareRepoMock.Setup(r => r.GetActiveByChecklistIdAsync(checklist.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkChecklistShare?)null);
        _shareRepoMock.Setup(r => r.AddAsync(It.IsAny<UserKinkChecklistShare>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkChecklistShare s, CancellationToken _) => s);

        var response = await _sut.GenerateShareTokenAsync(10, new GenerateChecklistShareRequestDto(ExpiresPreset: "30"));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            _cacheMock.Verify(
                c => c.SetAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<Guid>(), It.IsAny<CancellationToken>()),
                Times.Never);
        }
    }

    [Test]
    public async Task GenerateShareTokenAsync_WhenRegenerating_ShouldInvalidateOldAfterPersistAndNeverSet()
    {
        // Cenário: BE-T05 / BE-T10 — Regeneração com commit confirmado.
        // Objetivo: Gravar no banco primeiro, depois invalidar o token anterior com CancellationToken.None, sem SetAsync.
        var checklist = CreateCompletedChecklist(userKinkId: 10, out _);
        var oldToken = Guid.NewGuid();
        var activeShare = new UserKinkChecklistShare
        {
            Id = 1,
            UserKinkCheclistId = checklist.Id,
            UserKinkId = 10,
            ShareToken = oldToken,
            IsActive = true
        };
        var events = new List<string>();

        _checklistRepoMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(checklist);
        _shareRepoMock.Setup(r => r.GetActiveByChecklistIdAsync(checklist.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(activeShare);
        _shareRepoMock.Setup(r => r.UpdateAsync(It.IsAny<UserKinkChecklistShare>(), It.IsAny<CancellationToken>()))
            .Callback(() => events.Add("update-db"))
            .ReturnsAsync((UserKinkChecklistShare s, CancellationToken _) => s);
        _cacheMock.Setup(c => c.InvalidateAsync(oldToken, CancellationToken.None))
            .Callback(() => events.Add("invalidate-old"))
            .Returns(Task.CompletedTask);

        var response = await _sut.GenerateShareTokenAsync(10, new GenerateChecklistShareRequestDto(Regenerate: true));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            events.Should().Equal("update-db", "invalidate-old");
            _cacheMock.Verify(
                c => c.SetAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<Guid>(), It.IsAny<CancellationToken>()),
                Times.Never);
        }
    }

    [Test]
    public async Task UpdateShareMetadataAsync_ShouldInvalidateAfterUpdateWithNonCancelableToken()
    {
        // Cenário: BE-T04 / BE-T05 — PATCH alterando label e expiração.
        // Objetivo: Invalidar depois do UpdateAsync usando CancellationToken.None, mesmo se o token da requisição estiver cancelado.
        var checklist = CreateCompletedChecklist(userKinkId: 10, out _);
        var token = Guid.NewGuid();
        var activeShare = new UserKinkChecklistShare
        {
            Id = 6,
            UserKinkCheclistId = checklist.Id,
            UserKinkId = 10,
            ShareToken = token,
            Label = "old",
            IsActive = true
        };
        var events = new List<string>();
        using var cts = new CancellationTokenSource();

        _checklistRepoMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(checklist);
        _shareRepoMock.Setup(r => r.GetActiveByChecklistIdAsync(checklist.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(activeShare);
        _shareRepoMock.Setup(r => r.UpdateMetadataAsync(
                activeShare.Id,
                It.IsAny<bool>(),
                It.IsAny<string?>(),
                It.IsAny<bool>(),
                It.IsAny<DateTime?>(),
                It.IsAny<DateTime>(),
                It.IsAny<CancellationToken>()))
            .Callback(() =>
            {
                events.Add("update-db");
                cts.Cancel();
            })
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
                    activeShare.Label = label!;
                }

                if (updateExpiresAt)
                {
                    activeShare.ExpiresAtUtc = expiresAtUtc;
                }

                activeShare.UpdatedAt = updatedAtUtc;
                return activeShare;
            });
        _cacheMock.Setup(c => c.InvalidateAsync(token, It.Is<CancellationToken>(t => !t.CanBeCanceled)))
            .Callback(() => events.Add("invalidate"))
            .Returns(Task.CompletedTask);

        var response = await _sut.UpdateShareMetadataAsync(
            10,
            new UpdateChecklistShareMetadataRequestDto(Label: "new-label", ExpiresPreset: "30"),
            cts.Token);

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            events.Should().Equal("update-db", "invalidate");
            _cacheMock.Verify(
                c => c.SetAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<Guid>(), It.IsAny<CancellationToken>()),
                Times.Never);
        }
    }

    [Test]
    public async Task RevokeAndDeleteCurrent_ShouldInvalidateExpiredAndActiveTokensWithIsolatedFailures()
    {
        // Cenário: BE-T06 / BE-T09 — DELETE de link/checklist com token vencido e falha no primeiro token.
        // Objetivo: Invalidar todos os tokens; falha no 1º não impede o 2º nem derruba a operação.
        var checklist = CreateCompletedChecklist(userKinkId: 10, out _);
        var expiredToken = Guid.NewGuid();
        var activeToken = Guid.NewGuid();

        _checklistRepoMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(checklist);
        _shareRepoMock.Setup(r => r.ListAllTokensByChecklistIdAsync(checklist.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync([expiredToken, activeToken]);
        _shareRepoMock.Setup(r => r.RevokeActiveByChecklistIdAsync(checklist.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(activeToken);
        _cacheMock.Setup(c => c.InvalidateAsync(expiredToken, CancellationToken.None))
            .ThrowsAsync(new InvalidOperationException("cache error"));

        var response = await _sut.RevokeShareTokenAsync(10);

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            _cacheMock.Verify(c => c.InvalidateAsync(expiredToken, CancellationToken.None), Times.Once);
            _cacheMock.Verify(c => c.InvalidateAsync(activeToken, CancellationToken.None), Times.Once);
        }
    }

    [Test]
    public async Task GenerateShareTokenAsync_WhenIncompleteWithoutShare_ShouldReturn422()
    {
        // Cenário: RN-13 — Checklist incompleto e ainda sem link ativo.
        // Objetivo: Recusar o primeiro link com 422 e não criar registro de compartilhamento.
        var checklist = CreateIncompleteChecklist(userKinkId: 10, out _);

        _checklistRepoMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(checklist);
        _checklistRepoMock.Setup(r => r.UpdateAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkCheclist e, CancellationToken _) => e);
        _shareRepoMock.Setup(r => r.GetActiveByChecklistIdAsync(checklist.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkChecklistShare?)null);

        var response = await _sut.GenerateShareTokenAsync(10, new GenerateChecklistShareRequestDto());

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeFalse();
            response.StatusCode.Should().Be(422);
            response.MessageKey.Should().Be(ChecklistMessageKeys.ChecklistIncompleteForShare);
            _shareRepoMock.Verify(
                r => r.AddAsync(It.IsAny<UserKinkChecklistShare>(), It.IsAny<CancellationToken>()),
                Times.Never);
        }
    }

    [Test]
    public async Task GenerateShareTokenAsync_WhenIncompleteWithActiveShare_ShouldUpdateOptions()
    {
        // Cenário: RN-12 — Checklist incompleto com link ativo; o dono altera a permissão de exportação.
        // Objetivo: Atualizar as opções sem exigir completude e sem criar um token novo.
        var checklist = CreateIncompleteChecklist(userKinkId: 10, out _);
        var token = Guid.NewGuid();
        var activeShare = new UserKinkChecklistShare
        {
            Id = 1,
            UserKinkCheclistId = checklist.Id,
            UserKinkId = 10,
            ShareToken = token,
            AllowPartnerExport = true,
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
            new GenerateChecklistShareRequestDto(AllowPartnerExport: false));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.StatusCode.Should().Be(200);
            response.Data!.ShareToken.Should().Be(token);
            response.Data.AllowPartnerExport.Should().BeFalse();
            _shareRepoMock.Verify(
                r => r.UpdateAsync(It.IsAny<UserKinkChecklistShare>(), It.IsAny<CancellationToken>()),
                Times.Once);
            _cacheMock.Verify(
                c => c.SetAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<Guid>(), It.IsAny<CancellationToken>()),
                Times.Never);
        }
    }

    [Test]
    public async Task GenerateShareTokenAsync_WhenIncompleteWithActiveShare_ShouldRegenerate()
    {
        // Cenário: RN-12 — Checklist incompleto com link ativo; o dono pede regeneração.
        // Objetivo: Trocar o token sem exigir completude e invalidar o token anterior.
        var checklist = CreateIncompleteChecklist(userKinkId: 10, out _);
        var oldToken = Guid.NewGuid();
        var activeShare = new UserKinkChecklistShare
        {
            Id = 1,
            UserKinkCheclistId = checklist.Id,
            UserKinkId = 10,
            ShareToken = oldToken,
            IsActive = true
        };

        _checklistRepoMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(checklist);
        _shareRepoMock.Setup(r => r.GetActiveByChecklistIdAsync(checklist.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(activeShare);
        _shareRepoMock.Setup(r => r.UpdateAsync(It.IsAny<UserKinkChecklistShare>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkChecklistShare s, CancellationToken _) => s);

        var response = await _sut.GenerateShareTokenAsync(10, new GenerateChecklistShareRequestDto(Regenerate: true));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.StatusCode.Should().Be(200);
            response.Data!.ShareToken.Should().NotBe(oldToken);
            _cacheMock.Verify(c => c.InvalidateAsync(oldToken, CancellationToken.None), Times.Once);
            _cacheMock.Verify(
                c => c.SetAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<Guid>(), It.IsAny<CancellationToken>()),
                Times.Never);
        }
    }

    [Test]
    public async Task GetSharedByTokenAsync_WhenRevokedOrMissingInDb_ShouldReturn404AndNotCallSetAsync()
    {
        // Cenário: BE-T14 — Link revogado/vencido ausente no cache e não retornado pelo banco.
        // Objetivo: Retornar 404 e não gravar nada no cache.
        var token = Guid.NewGuid();
        _cacheMock.Setup(c => c.TryGetAsync(token, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkCheclist?)null);
        _shareRepoMock.Setup(r => r.GetActiveWithChecklistByTokenAsync(token, It.IsAny<CancellationToken>()))
            .ReturnsAsync(((UserKinkChecklistShare, UserKinkCheclist)?)null);

        var response = await _sut.GetSharedByTokenAsync(token);

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeFalse();
            response.StatusCode.Should().Be(404);
            _cacheMock.Verify(
                c => c.SetAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<Guid>(), It.IsAny<CancellationToken>()),
                Times.Never);
        }
    }

    [TestCase("missing")]
    [TestCase("expired")]
    [TestCase("revoked")]
    [TestCase("empty")]
    [TestCase("deleted")]
    public async Task GetSharedByTokenAsync_WhenUnavailableWithoutCache_ShouldReturnIdentical404(string scenario)
    {
        // Cenário: BE-T11 — Casos indisponíveis sem entrada no cache: ausente, vencido, revogado, vazio e excluído.
        // Objetivo: Responder exatamente o mesmo 404 (status, MessageKey e Message). Checklist incompleto com respostas não entra aqui (RN-11).
        var token = Guid.NewGuid();
        _cacheMock.Setup(c => c.TryGetAsync(token, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkCheclist?)null);

        if (scenario is "empty")
        {
            var checklist = CreateCompletedChecklist(userKinkId: 10, out _);
            checklist.Status = ChecklistCompletionStatusType.InProgress;
            checklist.CompletedAtUtc = null;
            checklist.AnswersJsonProtected = _payloadProtector.ProtectEnvelope(
                "{\"formatVersion\":3,\"answers\":{}}",
                EnvelopeAadContext.Create(KcmCryptoConventions.ChecklistKind, checklist.PayloadId, 10),
                out var kekVersion);
            checklist.KekVersion = kekVersion;

            _shareRepoMock.Setup(r => r.GetActiveWithChecklistByTokenAsync(token, It.IsAny<CancellationToken>()))
                .ReturnsAsync((new UserKinkChecklistShare { ShareToken = token, IsActive = true }, checklist));
        }
        else
        {
            _shareRepoMock.Setup(r => r.GetActiveWithChecklistByTokenAsync(token, It.IsAny<CancellationToken>()))
                .ReturnsAsync(((UserKinkChecklistShare, UserKinkCheclist)?)null);
        }

        var response = await _sut.GetSharedByTokenAsync(token);

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeFalse();
            response.StatusCode.Should().Be(404);
            response.MessageKey.Should().Be(ChecklistMessageKeys.ChecklistSharedNotFound);
            response.Message.Should().NotBeNullOrWhiteSpace();
        }
    }

    [Test]
    public async Task GetSharedByTokenAsync_WhenChecklistIsIncomplete_ShouldReturnAnswers()
    {
        // Cenário: RN-11 — Link ativo de checklist incompleto, ainda com alguma resposta, sem entrada no cache.
        // Objetivo: Abrir o link com 200 e devolver as respostas, mesmo com Status InProgress e CompletedAtUtc nulo.
        var token = Guid.NewGuid();
        var checklist = CreateIncompleteChecklist(userKinkId: 10, out var plainAnswersJson);
        _cacheMock.Setup(c => c.TryGetAsync(token, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkCheclist?)null);
        _shareRepoMock.Setup(r => r.GetActiveWithChecklistByTokenAsync(token, It.IsAny<CancellationToken>()))
            .ReturnsAsync((new UserKinkChecklistShare { ShareToken = token, IsActive = true }, checklist));
        _profileRepoMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkProfile?)null);

        var response = await _sut.GetSharedByTokenAsync(token);

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.StatusCode.Should().Be(200);
            response.Data!.CompletedAtUtc.Should().BeNull();
            response.Data.AnswersJson.Should().Contain("answers");
            JsonDocument.Parse(plainAnswersJson).RootElement.EnumerateObject().Should().NotBeEmpty();
            _cacheMock.Verify(
                c => c.SetAsync(checklist, token, It.IsAny<CancellationToken>()),
                Times.Once);
        }
    }

    [Test]
    public async Task GetSharedByTokenAsync_WhenTokenIsEmpty_ShouldReturn404WithoutReadingCacheOrDatabase()
    {
        // Cenário: token vazio no link público.
        // Objetivo: Responder 404 sem consultar o cache nem o banco.
        var response = await _sut.GetSharedByTokenAsync(Guid.Empty);

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeFalse();
            response.StatusCode.Should().Be(404);
            response.MessageKey.Should().Be(ChecklistMessageKeys.ChecklistSharedNotFound);
            _cacheMock.Verify(c => c.TryGetAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>()), Times.Never);
            _shareRepoMock.Verify(
                r => r.GetActiveWithChecklistByTokenAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>()),
                Times.Never);
        }
    }

    [Test]
    public async Task GetSharedByTokenAsync_WhenCachedEntryLacksTheShare_ShouldReturn404WithoutReadingTheDatabase()
    {
        // Cenário: entrada em cache sem o link do token pedido.
        // Objetivo: Responder 404 sem consultar o banco nem regravar o cache.
        var token = Guid.NewGuid();
        var checklist = CreateCompletedChecklist(userKinkId: 10, out _);
        _cacheMock.Setup(c => c.TryGetAsync(token, It.IsAny<CancellationToken>()))
            .ReturnsAsync(checklist);

        var response = await _sut.GetSharedByTokenAsync(token);

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(404);
            response.MessageKey.Should().Be(ChecklistMessageKeys.ChecklistSharedNotFound);
            _shareRepoMock.Verify(
                r => r.GetActiveWithChecklistByTokenAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>()),
                Times.Never);
            _cacheMock.Verify(
                c => c.SetAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<Guid>(), It.IsAny<CancellationToken>()),
                Times.Never);
        }
    }

    [Test]
    public async Task GetSharedByTokenAsync_WhenThereIsNoProfile_ShouldUseTheOwnerLoginAsName()
    {
        // Cenário: link sem perfil incluído e dono sem perfil salvo.
        // Objetivo: Usar o login do dono como nome público.
        var token = Guid.NewGuid();
        var checklist = CreateCompletedChecklist(userKinkId: 10, out _);
        _shareRepoMock.Setup(r => r.GetActiveWithChecklistByTokenAsync(token, It.IsAny<CancellationToken>()))
            .ReturnsAsync((new UserKinkChecklistShare { ShareToken = token, IsActive = true }, checklist));

        var response = await _sut.GetSharedByTokenAsync(token);

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(200);
            response.Data!.Owner.Should().Be("login_10");
            response.Data.Profile.Should().BeNull();
        }
    }

    [Test]
    public async Task UpdateShareMetadataAsync_WhenCacheInvalidationThrows_ShouldStillReturnOkAndLogError()
    {
        // Cenário: BE-T13 / RN-04 — PATCH confirma no banco, mas InvalidateAsync falha (L2 offline/exceção).
        // Objetivo: Operação do dono conclui com 200 OK e erro é registrado sem expor a mensagem da exceção.
        var checklist = CreateCompletedChecklist(userKinkId: 10, out _);
        var token = Guid.NewGuid();
        var activeShare = new UserKinkChecklistShare
        {
            Id = 9,
            UserKinkCheclistId = checklist.Id,
            UserKinkId = 10,
            ShareToken = token,
            Label = "before",
            IsActive = true
        };

        _checklistRepoMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(checklist);
        _shareRepoMock.Setup(r => r.GetActiveByChecklistIdAsync(checklist.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(activeShare);
        _shareRepoMock.Setup(r => r.UpdateMetadataAsync(
                activeShare.Id,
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
                    activeShare.Label = label!;
                }

                if (updateExpiresAt)
                {
                    activeShare.ExpiresAtUtc = expiresAtUtc;
                }

                activeShare.UpdatedAt = updatedAtUtc;
                return activeShare;
            });
        _cacheMock.Setup(c => c.InvalidateAsync(token, CancellationToken.None))
            .ThrowsAsync(new TimeoutException("l2-timeout-secret"));

        var response = await _sut.UpdateShareMetadataAsync(
            10,
            new UpdateChecklistShareMetadataRequestDto(Label: "after"));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.StatusCode.Should().Be(200);
            _loggerMock.Verify(l => l.LogError(It.IsAny<string>(), It.IsAny<object[]>()), Times.Once);
            _loggerMock.FlattenInvocations().Should().NotContain("l2-timeout-secret");
        }
    }

    [Test]
    public async Task PatchMetadata_WhenConcurrentWithRegenerate_ShouldPreserveNewShareToken()
    {
        // Cenário: CRC-14 — Correção da corrida PATCH x regeneração via escrita por coluna (UpdateMetadataAsync).
        // Objetivo: Mesmo quando o contexto do PATCH carregou o registro com tokenA antes da regeneração gravar tokenB,
        //           a atualização de metadados altera apenas Label/UpdatedAt e preserva ShareToken = tokenB.
        var dbName = $"share-race-fix-{Guid.NewGuid():N}";
        var tokenA = Guid.NewGuid();
        var tokenB = Guid.NewGuid();
        long shareId;

        var options = new DbContextOptionsBuilder<KinkConsentManagerDbContext>()
            .UseInMemoryDatabase(dbName)
            .Options;

        await using (var seedCtx = new KinkConsentManagerDbContext(options))
        {
            var share = new UserKinkChecklistShare
            {
                UserKinkCheclistId = 100,
                UserKinkId = 10,
                ShareToken = tokenA,
                Label = "initial",
                IsActive = true
            };
            seedCtx.UserKinkChecklistShares.Add(share);
            await seedCtx.SaveChangesAsync();
            shareId = share.Id;
        }

        await using (var patchCtx = new KinkConsentManagerDbContext(options))
        await using (var regenCtx = new KinkConsentManagerDbContext(options))
        {
            var patchRepo = new UserKinkChecklistShareRepository(new KinkConsentManagerDbContextScope(patchCtx, options: options), _loggerMock.Object);
            var regenRepo = new UserKinkChecklistShareRepository(new KinkConsentManagerDbContextScope(regenCtx, options: options), _loggerMock.Object);

            _ = (await patchRepo.GetByIdAsync(shareId))!;
            var forRegen = (await regenRepo.GetByIdAsync(shareId))!;

            forRegen.ShareToken = tokenB;
            await regenRepo.UpdateAsync(forRegen);

            var updated = await patchRepo.UpdateMetadataAsync(
                shareId,
                updateLabel: true,
                label: "updated-label",
                updateExpiresAt: false,
                expiresAtUtc: null,
                updatedAtUtc: DateTime.UtcNow);

            updated.Should().NotBeNull();
            updated!.ShareToken.Should().Be(tokenB);
        }

        await using var verifyCtx = new KinkConsentManagerDbContext(options);
        var persisted = await verifyCtx.UserKinkChecklistShares.AsNoTracking().SingleAsync(s => s.Id == shareId);

        using (Assert.EnterMultipleScope())
        {
            persisted.Label.Should().Be("updated-label");
            persisted.ShareToken.Should().Be(tokenB);
        }
    }

    [TestCase("free-reuse")]
    [TestCase("regenerate")]
    [TestCase("options")]
    [TestCase("delete-link")]
    [TestCase("delete-checklist")]
    [TestCase("replace")]
    public async Task ShareWriteFlows_WhenRequestIsCanceledAfterCommit_ShouldStillInvalidate(string flow)
    {
        // Cenário: BE-T05 — Fluxos 3, 5, 6, 13, 14 (exclusão concluída) e 15 com o token cancelado logo após o commit.
        // Objetivo: A invalidação acontece mesmo assim, com token não cancelável.
        var checklist = CreateCompletedChecklist(userKinkId: 10, out _);
        var token = Guid.NewGuid();
        var deletedToken = Guid.NewGuid();
        Guid[] expectedTokens = flow == "replace" ? [token, deletedToken] : [token];
        var share = new UserKinkChecklistShare
        {
            Id = 1,
            UserKinkCheclistId = checklist.Id,
            UserKinkId = 10,
            ShareToken = token,
            IsActive = true
        };
        using var cts = new CancellationTokenSource();

        _checklistRepoMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(checklist);
        _shareRepoMock.Setup(r => r.UpdateAsync(It.IsAny<UserKinkChecklistShare>(), It.IsAny<CancellationToken>()))
            .Callback(() => cts.Cancel())
            .ReturnsAsync((UserKinkChecklistShare s, CancellationToken _) => s);

        Func<Task> act;
        switch (flow)
        {
            case "free-reuse":
                _shareRepoMock.Setup(r => r.GetLatestByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
                    .ReturnsAsync(share);
                act = () => _sut.GenerateShareTokenAsync(10, new GenerateChecklistShareRequestDto(), cts.Token);
                break;
            case "regenerate":
            case "options":
                _shareRepoMock.Setup(r => r.GetActiveByChecklistIdAsync(checklist.Id, It.IsAny<CancellationToken>()))
                    .ReturnsAsync(share);
                var request = flow == "regenerate"
                    ? new GenerateChecklistShareRequestDto(Regenerate: true)
                    : new GenerateChecklistShareRequestDto(AllowPartnerExport: false);
                act = () => _sut.GenerateShareTokenAsync(10, request, cts.Token);
                break;
            case "delete-link":
                _shareRepoMock.Setup(r => r.RevokeActiveByChecklistIdAsync(checklist.Id, It.IsAny<CancellationToken>()))
                    .Callback(() => cts.Cancel())
                    .ReturnsAsync(token);
                act = () => _sut.RevokeShareTokenAsync(10, cts.Token);
                break;
            case "delete-checklist":
                _shareRepoMock.Setup(r => r.ListAllTokensByChecklistIdAsync(checklist.Id, It.IsAny<CancellationToken>()))
                    .ReturnsAsync([token]);
                _checklistRepoMock.Setup(r => r.DeleteByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
                    .Callback(() => cts.Cancel())
                    .ReturnsAsync((true, (Guid?)token));
                act = () => _sut.DeleteCurrentAsync(10, cts.Token);
                break;
            default:
                _planLimitMock.Setup(p => p.EvaluateStartNewAsync(10, It.IsAny<int>(), It.IsAny<CancellationToken>()))
                    .ReturnsAsync(new ChecklistPlanLimitResult(true, true, 1, 1, Array.Empty<FluentValidation.Results.ValidationFailure>()));
                _shareRepoMock.Setup(r => r.RevokeAllActiveByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
                    .Callback(() => cts.Cancel())
                    .ReturnsAsync([token]);
                _checklistRepoMock.Setup(r => r.DeleteAllByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
                    .ReturnsAsync([deletedToken]);
                act = () => _sut.StartNewAsync(10, new StartNewUserKinkChecklistRequestDto(), cts.Token);
                break;
        }

        try
        {
            await act();
        }
        catch (OperationCanceledException)
        {
            // Etapas posteriores ao commit podem observar o cancelamento; a invalidação já precisa ter ocorrido.
        }

        using (Assert.EnterMultipleScope())
        {
            cts.IsCancellationRequested.Should().BeTrue();
            foreach (var expected in expectedTokens)
            {
                _cacheMock.Verify(
                    c => c.InvalidateAsync(expected, It.Is<CancellationToken>(t => !t.CanBeCanceled)),
                    Times.AtLeastOnce);
            }
        }
    }

    [Test]
    public async Task DeleteCurrentAsync_WhenShareIsExpiredAndDeletionSucceeds_ShouldInvalidateEveryToken()
    {
        // Cenário: BE-T09 — Exclusão do checklist atual com link vencido (sem link ativo).
        // Objetivo: Invalidar todos os tokens do checklist quando a exclusão conclui.
        var checklist = CreateCompletedChecklist(userKinkId: 10, out _);
        var expiredToken = Guid.NewGuid();
        var otherToken = Guid.NewGuid();
        _checklistRepoMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(checklist);
        _shareRepoMock.Setup(r => r.ListAllTokensByChecklistIdAsync(checklist.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync([expiredToken, otherToken]);
        _checklistRepoMock.Setup(r => r.DeleteByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync((true, (Guid?)null));

        var response = await _sut.DeleteCurrentAsync(10);

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            _cacheMock.Verify(c => c.InvalidateAsync(expiredToken, CancellationToken.None), Times.Once);
            _cacheMock.Verify(c => c.InvalidateAsync(otherToken, CancellationToken.None), Times.Once);
        }
    }

    [Test]
    public async Task DeleteCurrentAsync_WhenDeletionFails_ShouldKeepCacheEntries()
    {
        // Cenário: DeleteByUserKinkIdAsync falha (decisão do PO em 25/12/2026).
        // Objetivo: Só remove do cache quando a exclusão conclui; a entrada fica até expirar.
        var checklist = CreateCompletedChecklist(userKinkId: 10, out _);
        _checklistRepoMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(checklist);
        _shareRepoMock.Setup(r => r.ListAllTokensByChecklistIdAsync(checklist.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync([Guid.NewGuid()]);
        _checklistRepoMock.Setup(r => r.DeleteByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ThrowsAsync(new InvalidOperationException("db down"));

        var response = await _sut.DeleteCurrentAsync(10);

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeFalse();
            _cacheMock.Verify(c => c.InvalidateAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>()), Times.Never);
        }
    }

    private UserKinkCheclist CreateCompletedChecklist(long userKinkId, out string plainAnswersJson)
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

        plainAnswersJson = JsonSerializer.Serialize(map);
        var payloadId = Guid.NewGuid();
        var protectedAnswers = _payloadProtector.ProtectEnvelope(
            plainAnswersJson,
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

    private UserKinkCheclist CreateIncompleteChecklist(long userKinkId, out string plainAnswersJson)
    {
        var checklist = CreateCompletedChecklist(userKinkId, out _);
        var schema = _schemaCatalog.GetSchema("1.0.0")!;
        var firstItem = schema.Items[0];
        var map = new Dictionary<string, object>(StringComparer.Ordinal)
        {
            [firstItem.Id] = firstItem.Type switch
            {
                ChecklistQuestionType.ScaleMatrix => new { primaryScale = "enjoy" },
                ChecklistQuestionType.SingleChoice => new { selectedOption = firstItem.Options[0].LegacyId },
                ChecklistQuestionType.MultipleChoice => new { selectedOptions = new[] { firstItem.Options[0].LegacyId } },
                ChecklistQuestionType.RestrictedText => new { customText = "Safe" },
                _ => new { primaryScale = "not_applicable" }
            }
        };

        plainAnswersJson = JsonSerializer.Serialize(map);
        checklist.AnswersJsonProtected = _payloadProtector.ProtectEnvelope(
            plainAnswersJson,
            EnvelopeAadContext.Create(KcmCryptoConventions.ChecklistKind, checklist.PayloadId, userKinkId),
            out var kekVersion);
        checklist.KekVersion = kekVersion;
        checklist.Status = ChecklistCompletionStatusType.InProgress;
        checklist.CompletedAtUtc = null;
        return checklist;
    }
}
