using KinkConsentManager.Core.Infrastructure.Logging;
using NUnit.Framework;
using Serilog;
using Serilog.Core;
using Serilog.Events;
using SmartCoreHub.Core.SDK.Domain.Helpers;

namespace KinkConsentManager.Core.Tests.Infrastructure.Logging;

[TestFixture]
public sealed class SensitiveDataRedactionEnricherTests
{
    // O SDK usa marcadores específicos por tipo (ex.: ***REDACTED_EMAIL***); todos começam com este prefixo.
    private const string RedactionMarkerPrefix = "***REDACTED";

    [Test]
    public void Enrich_WhenLogEventHasAnswersProperty_ShouldRedactAnswersContent()
    {
        // Cenário: Evento de log com a propriedade estruturada Answers carregando conteúdo de respostas do checklist.
        // Objetivo: Garantir defesa em profundidade: o conteúdo nunca aparece em texto claro.
        var sink = new CapturingSink();
        using var logger = new LoggerConfiguration()
            .MinimumLevel.Debug()
            .Enrich.With(KcmLogRedaction.CreateEnricher())
            .WriteTo.Sink(sink)
            .CreateLogger();

        logger.Information("Checklist {Answers}", "segredo-privado-123");

        var logEvent = sink.Events.Should().ContainSingle().Subject;
        logEvent.Properties["Answers"].ToString().Should().Be($"\"{SensitiveDataLogSanitizer.RedactedValue}\"");
    }

    [Test]
    public void Enrich_WhenLogEventHasSharedChecklistsUrl_ShouldMaskTokenInPath()
    {
        // Cenário: Evento de log com RequestPath e URL completa contendo token em /shared-checklists/{token}.
        // Objetivo: Garantir que o GUID/token nunca apareça em texto claro nas propriedades nem na mensagem renderizada.
        var token = Guid.NewGuid().ToString();
        var sink = new CapturingSink();
        using var logger = new LoggerConfiguration()
            .MinimumLevel.Debug()
            .Enrich.With(KcmLogRedaction.CreateEnricher())
            .WriteTo.Sink(sink)
            .CreateLogger();

        logger.Information(
            "HTTP {RequestMethod} {RequestPath} responded {StatusCode}",
            "GET",
            $"/api/v1/shared-checklists/{token}?culture=pt-BR",
            200);

        var logEvent = sink.Events.Should().ContainSingle().Subject;
        var rendered = logEvent.RenderMessage();

        using (Assert.EnterMultipleScope())
        {
            rendered.Should().NotContain(token);
            rendered.Should().Contain($"/api/v1/shared-checklists/{SensitiveDataLogSanitizer.RedactedValue}?culture=pt-BR");
            logEvent.Properties["RequestMethod"].ToString().Should().Be("\"GET\"");
            logEvent.Properties["StatusCode"].ToString().Should().Be("200");
        }
    }

    [TestCase("ShareToken")]
    [TestCase("sharetoken")]
    [TestCase("Subject")]
    [TestCase("AnswersJson")]
    [TestCase("Metadata")]
    [TestCase("ChecklistDefaults")]
    [TestCase("OtherText")]
    [TestCase("CustomText")]
    [TestCase("QuestionUid")]
    [TestCase("Email")]
    [TestCase("Login")]
    [TestCase("RefreshToken")]
    [TestCase("Cookie")]
    [TestCase("SetCookie")]
    [TestCase("kcm_refresh_token")]
    public void Enrich_WhenLogEventHasSensitiveProperty_ShouldRedactValueCaseInsensitively(string propertyName)
    {
        // Cenário: Propriedade sensível registrada no nível raiz do evento (independente de maiúsculas/minúsculas).
        // Objetivo: Substituir o valor pelo marcador de redação do SDK sem alterar propriedades não sensíveis.
        const string secretValue = "sensitive-secret-payload-value";
        var sink = new CapturingSink();
        using var logger = new LoggerConfiguration()
            .MinimumLevel.Debug()
            .Enrich.With(KcmLogRedaction.CreateEnricher())
            .WriteTo.Sink(sink)
            .CreateLogger();

        logger.Information(
            "Processing {Operation} with {" + propertyName + "}",
            "ChecklistSync",
            secretValue);

        var logEvent = sink.Events.Should().ContainSingle().Subject;
        var rendered = logEvent.RenderMessage();

        using (Assert.EnterMultipleScope())
        {
            rendered.Should().NotContain(secretValue);
            rendered.Should().Contain(RedactionMarkerPrefix);
            logEvent.Properties["Operation"].ToString().Should().Be("\"ChecklistSync\"");
        }
    }

    [Test]
    public void Enrich_WhenLogEventHasNestedStructuresAndDictionaries_ShouldRedactRecursively()
    {
        // Cenário: Propriedades sensíveis e URL com token aninhadas em StructureValue, DictionaryValue e SequenceValue.
        // Objetivo: Garantir sanitização recursiva preservando campos seguros adjacentes.
        var token = Guid.NewGuid().ToString();
        var sink = new CapturingSink();
        using var logger = new LoggerConfiguration()
            .MinimumLevel.Debug()
            .Enrich.With(KcmLogRedaction.CreateEnricher())
            .WriteTo.Sink(sink)
            .CreateLogger();

        var payload = new
        {
            CorrelationId = "corr-123",
            Email = "alice@example.com",
            Login = "alice",
            Links = new[] { $"https://app.local/shared-checklists/{token}" },
            Extras = new Dictionary<string, string>
            {
                ["AnswersJson"] = "{\"q1\":\"enjoy\"}",
                ["Set-Cookie"] = "kcm_refresh_token=secret-cookie",
                ["Culture"] = "pt-BR"
            }
        };

        logger.Information("Audit {@Payload}", payload);

        var logEvent = sink.Events.Should().ContainSingle().Subject;
        var rendered = logEvent.RenderMessage();

        using (Assert.EnterMultipleScope())
        {
            rendered.Should().NotContain("alice@example.com");
            rendered.Should().NotContain("\"alice\"");
            rendered.Should().NotContain("secret-cookie");
            rendered.Should().NotContain(token);
            rendered.Should().NotContain("enjoy");
            rendered.Should().Contain("corr-123");
            rendered.Should().Contain("pt-BR");
            rendered.Should().Contain(SensitiveDataLogSanitizer.RedactedValue);
        }
    }

    [Test]
    public void Enrich_WhenProfileMetadataIsDestructured_ShouldRedactChecklistDefaults()
    {
        // Cenário: Metadata do perfil (com respostas padrão sensíveis, como alergias) destruturada acidentalmente num log.
        // Objetivo: Garantir que o conteúdo de ChecklistDefaults nunca apareça, preservando campos não sensíveis.
        var sink = new CapturingSink();
        using var logger = new LoggerConfiguration()
            .MinimumLevel.Debug()
            .Enrich.With(KcmLogRedaction.CreateEnricher())
            .WriteTo.Sink(sink)
            .CreateLogger();

        var payload = new
        {
            CorrelationId = "corr-456",
            ChecklistDefaults = new Dictionary<string, string> { ["question_x"] = "alergia-a-latex" }
        };

        logger.Information("Profile {@Payload}", payload);

        var rendered = sink.Events.Should().ContainSingle().Subject.RenderMessage();
        using (Assert.EnterMultipleScope())
        {
            rendered.Should().NotContain("alergia-a-latex");
            rendered.Should().Contain("corr-456");
            rendered.Should().Contain(SensitiveDataLogSanitizer.RedactedValue);
        }
    }

    [Test]
    public void SanitizeText_ShouldHandleNullEmptyAndMultipleTokens()
    {
        var token1 = Guid.NewGuid().ToString();
        var token2 = Guid.NewGuid().ToString();
        var enricher = KcmLogRedaction.CreateEnricher();

        using (Assert.EnterMultipleScope())
        {
            enricher.SanitizeText(null).Should().BeEmpty();
            enricher.SanitizeText(string.Empty).Should().BeEmpty();
            enricher.SanitizeText("/health").Should().Be("/health");

            var sanitized = enricher.SanitizeText(
                $"a=/api/v1/shared-checklists/{token1} b=/api/v1/shared-checklists/{token2}");
            sanitized.Should().NotContain(token1);
            sanitized.Should().NotContain(token2);
            sanitized.Should().Be($"a=/api/v1/shared-checklists/{SensitiveDataLogSanitizer.RedactedValue} b=/api/v1/shared-checklists/{SensitiveDataLogSanitizer.RedactedValue}");

            var sanitizedCookie = enricher.SanitizeText(
                "Cookie: other=1; kcm_refresh_token=super-secret-refresh-123; Path=/api/v1");
            sanitizedCookie.Should().NotContain("super-secret-refresh-123");
            sanitizedCookie.Should().Be($"Cookie: other=1; kcm_refresh_token={SensitiveDataLogSanitizer.RedactedValue}; Path=/api/v1");
        }
    }

    private sealed class CapturingSink : ILogEventSink
    {
        public List<LogEvent> Events { get; } = [];

        public void Emit(LogEvent logEvent)
        {
            Events.Add(logEvent);
        }
    }
}
