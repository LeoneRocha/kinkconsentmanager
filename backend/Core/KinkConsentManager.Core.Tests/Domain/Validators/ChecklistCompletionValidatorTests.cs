using System.Globalization;
using System.Text.Json;
using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Validators.Checklists;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Infrastructure.Schemas;
using KinkConsentManager.Core.Service.Localization;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Infrastructure.DependencyInjection;

namespace KinkConsentManager.Core.Tests.Domain.Validators;

[TestFixture]
public sealed class ChecklistCompletionValidatorTests
{
    private ServiceProvider _provider = null!;
    private IChecklistSchemaCatalog _catalog = null!;
    private IValidator<ChecklistCompletionValidationInput> _validator = null!;

    [SetUp]
    public void SetUp()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddSmartCoreHubFunctionalMessages(
            options =>
            {
                options.DefaultCulture = new CultureInfo("en-US");
                options.SupportedCultures = new List<CultureInfo> { new("en-US"), new("pt-BR") };
            },
            typeof(KinkConsentManagerDbContext).Assembly,
            "KinkConsentManager.Core.Infrastructure.Localization.Resources");
        services.AddScoped<IValidationMessageService, ValidationMessageService>();
        services.AddValidatorsFromAssemblyContaining<ChecklistCompletionValidator>();
        services.AddSingleton<IChecklistSchemaCatalog, EmbeddedChecklistSchemaCatalog>();
        _provider = services.BuildServiceProvider();
        _catalog = _provider.GetRequiredService<IChecklistSchemaCatalog>();
        _validator = _provider.GetRequiredService<IValidator<ChecklistCompletionValidationInput>>();
    }

    [TearDown]
    public void TearDown() => _provider.Dispose();

    [Test]
    public async Task Validate_WhenAllItemsAnswered_ShouldBeValid()
    {
        var schema = _catalog.GetSchema("1.0.0")!;
        var answers = BuildCompleteAnswers(schema);
        var result = await _validator.ValidateAsync(CreateInput(schema, answers));
        result.IsValid.Should().BeTrue();
    }

    [Test]
    public async Task Validate_WhenOneScaleMatrixMissing_ShouldFailWithItemId()
    {
        var schema = _catalog.GetSchema("1.0.0")!;
        var answers = BuildCompleteAnswers(schema);
        var missing = schema.Items.First(i => i.Type == "scale_matrix").Id;
        answers.Remove(missing);

        var result = await _validator.ValidateAsync(CreateInput(schema, answers));

        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == missing);
    }

    [Test]
    public async Task Validate_WhenSingleChoiceOtherWithoutText_ShouldFail()
    {
        var schema = _catalog.GetSchema("1.0.0")!;
        var answers = BuildCompleteAnswers(schema);
        var single = schema.Items.First(i => i.Type == "single_choice").Id;
        answers[single] = new Dictionary<string, object?>
        {
            ["selectedOption"] = "other"
        };

        var result = await _validator.ValidateAsync(CreateInput(schema, answers));
        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == single);
    }

    [Test]
    public async Task Validate_WhenSingleChoiceOtherWithText_ShouldPassItem()
    {
        var schema = _catalog.GetSchema("1.0.0")!;
        var answers = BuildCompleteAnswers(schema);
        var single = schema.Items.First(i => i.Type == "single_choice").Id;
        answers[single] = new Dictionary<string, object?>
        {
            ["selectedOption"] = "other",
            ["otherText"] = "custom safeword"
        };

        var result = await _validator.ValidateAsync(CreateInput(schema, answers));
        result.IsValid.Should().BeTrue();
    }

    [Test]
    public async Task Validate_WhenMultipleChoiceOnlyOtherWithoutText_ShouldFail()
    {
        var schema = _catalog.GetSchema("1.0.0")!;
        var answers = BuildCompleteAnswers(schema);
        var multi = schema.Items.First(i => i.Type == "multiple_choice").Id;
        answers[multi] = new Dictionary<string, object?>
        {
            ["selectedOptions"] = new[] { "other" }
        };

        var result = await _validator.ValidateAsync(CreateInput(schema, answers));
        result.IsValid.Should().BeFalse();
    }

    [Test]
    public async Task Validate_WhenRestrictedTextIsWhitespace_ShouldFail()
    {
        var schema = _catalog.GetSchema("1.0.0")!;
        var answers = BuildCompleteAnswers(schema);
        var textItem = schema.Items.First(i => i.Type == "restricted_text").Id;
        answers[textItem] = new Dictionary<string, object?> { ["customText"] = "   " };

        var result = await _validator.ValidateAsync(CreateInput(schema, answers));
        result.IsValid.Should().BeFalse();
    }

    [Test]
    public async Task Validate_WhenSchemaUnsupported_ShouldUseLocalizedKey()
    {
        CultureInfo.CurrentUICulture = new CultureInfo("pt-BR");
        var answersRoot = JsonDocument.Parse("{}").RootElement.Clone();
        var input = new ChecklistCompletionValidationInput("9.9.9", null, answersRoot);

        var result = await _validator.ValidateAsync(input);

        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e =>
            e.ErrorMessage.Contains("schema", StringComparison.OrdinalIgnoreCase)
            || e.ErrorMessage.Contains("não suportada", StringComparison.OrdinalIgnoreCase));
        _ = ValidationMessageKeys.ChecklistUnsupportedSchema;
    }

    private static ChecklistCompletionValidationInput CreateInput(
        ChecklistSchemaDefinition schema,
        Dictionary<string, object?> answers)
    {
        var json = JsonSerializer.Serialize(answers);
        using var doc = JsonDocument.Parse(json);
        return new ChecklistCompletionValidationInput(schema.SchemaVersion, schema, doc.RootElement.Clone());
    }

    private static Dictionary<string, object?> BuildCompleteAnswers(ChecklistSchemaDefinition schema)
    {
        var answers = new Dictionary<string, object?>(StringComparer.Ordinal);
        foreach (var item in schema.Items)
        {
            answers[item.Id] = item.Type switch
            {
                "scale_matrix" => new Dictionary<string, object?> { ["primaryScale"] = "enjoy" },
                "single_choice" => new Dictionary<string, object?> { ["selectedOption"] = "opt_sw_traffic_light" },
                "multiple_choice" => new Dictionary<string, object?>
                {
                    ["selectedOptions"] = new[] { "opt_aftercare_cuddles" }
                },
                "restricted_text" => new Dictionary<string, object?> { ["customText"] = "ok" },
                _ => new Dictionary<string, object?>()
            };
        }

        return answers;
    }
}
