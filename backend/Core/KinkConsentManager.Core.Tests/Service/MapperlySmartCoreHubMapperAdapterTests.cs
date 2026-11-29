using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Service.Mappings;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Mapping;

namespace KinkConsentManager.Core.Tests.Service;

[TestFixture]
public sealed class MapperlySmartCoreHubMapperAdapterTests
{
    private ServiceProvider _provider = null!;
    private ISmartCoreHubMapper _mapper = null!;

    [SetUp]
    public void SetUp()
    {
        var services = new ServiceCollection();
        services.AddKinkConsentManagerMapper();
        _provider = services.BuildServiceProvider();
        _mapper = _provider.GetRequiredService<ISmartCoreHubMapper>();
    }

    [TearDown]
    public void TearDown()
    {
        _provider.Dispose();
    }

    [Test]
    public void AddKinkConsentManagerMapper_ShouldResolveBothISmartCoreHubMapperAndIAppMapper()
    {
        // Cenário: Registro DI do adaptador Mapperly sem AutoMapper.
        // Objetivo: Garantir que ISmartCoreHubMapper e IAppMapper resolvam a mesma instância desacoplada.
        var appMapper = _provider.GetRequiredService<IAppMapper>();

        appMapper.Should().BeSameAs(_mapper);
        _mapper.Should().BeOfType<MapperlySmartCoreHubMapperAdapter>();
    }

    [Test]
    public void Map_UserKinkToUserKinkDto_ShouldMapAllFields()
    {
        // Cenário: Mapeamento de entidade UserKink para UserKinkDto via adapter Mapperly.
        // Objetivo: Garantir paridade total de campos sem reflection nem AutoMapper.
        var now = DateTime.UtcNow;
        var user = new UserKink
        {
            Id = 42,
            LastLoginAt = now,
            CreatedAt = now.AddDays(-1),
            IsActive = true
        };
        user.SetLogin("alice_kcm");

        var dto = _mapper.Map<UserKinkDto>(user);
        var typedDto = _mapper.Map<UserKink, UserKinkDto>(user);

        dto.Id.Should().Be(42);
        dto.Login.Should().Be("alice_kcm");
        dto.LastLoginAt.Should().Be(now);
        typedDto.Should().Be(dto);
    }

    [TestCase(ChecklistCompletionStatus.InProgress, false)]
    [TestCase(ChecklistCompletionStatus.Completed, true)]
    public void Map_UserKinkCheclistToDto_ShouldComputeIsCompleteCorrectly(
        ChecklistCompletionStatus status,
        bool expectedIsComplete)
    {
        // Cenário: Mapeamento de UserKinkCheclist em andamento e completo para UserKinkChecklistDto.
        // Objetivo: Validar propriedade derivada IsComplete e campos de compartilhamento.
        var shareToken = Guid.NewGuid();
        var now = DateTime.UtcNow;
        var entity = new UserKinkCheclist
        {
            Id = 10,
            UserKinkId = 42,
            SchemaVersion = "1.0.0",
            Language = "pt-BR",
            AnswersJson = "{\"item_rope\":{\"primaryScale\":\"enjoy\"}}",
            ClientUpdatedAtUtc = now,
            Version = 3,
            Status = status,
            CompletedAtUtc = expectedIsComplete ? now : null,
            IsShareEnabled = expectedIsComplete,
            ShareToken = expectedIsComplete ? shareToken : null,
            SharedAtUtc = expectedIsComplete ? now : null,
            CreatedAt = now.AddHours(-2),
            UpdatedAt = now
        };

        var dto = _mapper.Map<UserKinkChecklistDto>(entity);

        dto.Id.Should().Be(10);
        dto.SchemaVersion.Should().Be("1.0.0");
        dto.Language.Should().Be("pt-BR");
        dto.Version.Should().Be(3);
        dto.Status.Should().Be(status);
        dto.IsComplete.Should().Be(expectedIsComplete);
        dto.ShareToken.Should().Be(expectedIsComplete ? shareToken : null);
    }

    [Test]
    public void Map_WhenSourceIsNullOrUnsupported_ShouldThrowExpectedException()
    {
        // Cenário: Chamadas com origem nula ou par de tipos não registrado no Mapperly.
        // Objetivo: Garantir falha explícita e segura em tempo de execução.
        Action nullAction = () => _mapper.Map<UserKinkDto>(null!);
        Action unsupportedAction = () => _mapper.Map<UserKinkDto>("unsupported");

        nullAction.Should().Throw<ArgumentNullException>();
        unsupportedAction.Should().Throw<NotSupportedException>();
    }
}
