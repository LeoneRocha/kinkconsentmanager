using System.Diagnostics;
using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using KinkConsentManager.Core.Domain.DTOs.Contact;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Service.Security;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.API.Tests.Integration;

[TestFixture]
public sealed class ContactApiIntegrationTests
{
    [Test]
    public void ServiceProvider_ShouldResolveAllContactSupportDependencies()
    {
        // Cenário: Inicialização completa da API em ambiente Testing.
        // Objetivo: Garantir que AddKcmContactSupport está conectado e sem dependências de armazenamento de imagens.
        using var factory = new CustomWebApplicationFactory(configureSettings: settings =>
        {
            settings["ContactSupport:RecipientEmail"] = "support@kinkconsentmanager.local";
            settings["ContactSupport:ChallengeMaxNumber"] = "50";
            settings["ContactSupport:MinSubmitElapsedSeconds"] = "0";
        });

        using var scope = factory.Services.CreateScope();
        var sp = scope.ServiceProvider;

        sp.GetRequiredService<IContactChallengeService>().Should().NotBeNull();
        sp.GetRequiredService<IContactSubmissionGuard>().Should().NotBeNull();
        sp.GetRequiredService<IContactFingerprintService>().Should().NotBeNull();
        sp.GetRequiredService<IContactMarkdownRenderer>().Should().NotBeNull();
        sp.GetRequiredService<IContactImageProcessor>().Should().NotBeNull();
        sp.GetRequiredService<IContactEmailDispatchService>().Should().NotBeNull();
    }

    [Test]
    public async Task ContactFlow_ShouldIssueChallengeAcceptThreeAndBlockFourthWithCorsRetryAfter()
    {
        // Cenário: Visitante anônimo obtém desafio, envia 3 mensagens iguais e tenta a 4ª com Origin permitida.
        // Objetivo: GET challenge retorna no-store; 3 POSTs retornam 202 (3 despachos); 4º retorna 429 com Retry-After exposto no CORS.
        using var factory = new CustomWebApplicationFactory(configureSettings: settings =>
        {
            settings["ContactSupport:RecipientEmail"] = "support@kinkconsentmanager.local";
            settings["ContactSupport:ChallengeMaxNumber"] = "50";
            settings["ContactSupport:MinSubmitElapsedSeconds"] = "0";
            settings["RateLimiting:Policies:2:Policy"] = "ContactSubmit";
            settings["RateLimiting:Policies:2:Enabled"] = "true";
            settings["RateLimiting:Policies:2:PermitLimit"] = "100";
            settings["RateLimiting:Policies:2:WindowSeconds"] = "60";
        });

        using var client = factory.CreateClient();
        client.DefaultRequestHeaders.Add("Origin", "http://localhost:4200");

        for (var i = 1; i <= 3; i++)
        {
            var challenge = await GetAndSolveChallengeAsync(client);
            using var content = BuildMultipartPayload(challenge);
            var response = await client.PostAsync("/api/v1/contact", content);
            response.StatusCode.Should().Be(HttpStatusCode.Accepted, $"attempt {i} should be accepted");
        }

        var fourthChallenge = await GetAndSolveChallengeAsync(client);
        using var fourthContent = BuildMultipartPayload(fourthChallenge);
        var fourthResponse = await client.PostAsync("/api/v1/contact", fourthContent);

        fourthResponse.StatusCode.Should().Be(HttpStatusCode.TooManyRequests);
        fourthResponse.Headers.TryGetValues("Retry-After", out var retryValues).Should().BeTrue();
        int.Parse(retryValues!.Single()).Should().BeInRange(1, 60);
        fourthResponse.Headers.TryGetValues("Access-Control-Expose-Headers", out var exposeValues).Should().BeTrue();
        string.Join(",", exposeValues!).Should().Contain("Retry-After");

        var jsonOptions = new JsonSerializerOptions(JsonSerializerDefaults.Web);
        jsonOptions.Converters.Add(new JsonStringEnumConverter());
        var body = await fourthResponse.Content.ReadFromJsonAsync<ServiceResponse<ContactSubmissionResultDto>>(jsonOptions);
        body!.Data!.RetryAfterSeconds.Should().BeInRange(1, 60);
        factory.Notifications.Calls.Count(c => c.TemplateKey == "kcm_ContactSupportMessage").Should().Be(3);
    }

    [Test]
    public async Task Submit_WhenCategoryIsNumericZero_ShouldReturn400()
    {
        // Cenário: Cliente envia "category": 0 (valor numérico) no payload JSON.
        // Objetivo: Rejeitar com 400 em vez de converter silenciosamente para Suggestion.
        using var factory = new CustomWebApplicationFactory(configureSettings: settings =>
        {
            settings["ContactSupport:RecipientEmail"] = "support@kinkconsentmanager.local";
        });

        using var client = factory.CreateClient();
        var json = JsonSerializer.Serialize(new
        {
            category = 0,
            subject = "Assunto válido",
            descriptionMarkdown = "Descrição válida com mais de vinte caracteres."
        });
        using var form = new MultipartFormDataContent();
        form.Add(new StringContent(json, Encoding.UTF8, "application/json"), "payload");

        var response = await client.PostAsync("/api/v1/contact", form);

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Test]
    public async Task Submit_WhenBodyExceedsOneMegabyte_ShouldReturn413()
    {
        // Cenário: Requisição multipart acima do limite de 1 MB.
        // Objetivo: Rejeitar com HTTP 413 Payload Too Large.
        using var factory = new CustomWebApplicationFactory(configureSettings: settings =>
        {
            settings["ContactSupport:RecipientEmail"] = "support@kinkconsentmanager.local";
        });

        using var client = factory.CreateClient();
        using var form = new MultipartFormDataContent();
        form.Add(new StringContent("{}"), "payload");
        form.Add(new ByteArrayContent(new byte[1_200_000]), "images", "big.png");

        var response = await client.PostAsync("/api/v1/contact", form);

        response.StatusCode.Should().Be(HttpStatusCode.RequestEntityTooLarge);
    }

    [Test]
    public async Task ImagesEndpoint_ShouldNotExistAndReturn404()
    {
        // Cenário: Endpoint GET /api/v1/contact/images/{token} foi removido (sem armazenamento de imagens).
        // Objetivo: Retornar sempre 404.
        using var factory = new CustomWebApplicationFactory();
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/v1/contact/images/any-token");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    private const string NestedMarkdownCase = "nested";
    private const string WideTableCase = "table";
    private const string SymbolsCase = "symbols";
    private const string HtmlLikeCase = "html";

    [TestCase(NestedMarkdownCase)]
    [TestCase(WideTableCase)]
    [TestCase(SymbolsCase)]
    [TestCase(HtmlLikeCase)]
    public async Task Submit_WhenTextIsAdversarial_ShouldAcceptQuicklyAsPlainText(string scenario)
    {
        // Cenário: Markdown muito aninhado, tabela larga, 10.000 símbolos ou marcação com acentos e CRLF.
        // Objetivo: Aceitar como texto, sem codificação e sem 500.
        var description = scenario switch
        {
            NestedMarkdownCase => string.Concat(Enumerable.Repeat("> ", 4_000)) + "fim do texto aninhado",
            WideTableCase => new string('|', 3_999) + "\n" + string.Concat(Enumerable.Repeat("|-", 3_000)),
            SymbolsCase => string.Concat(Enumerable.Repeat("&<>\"'", 2_000)),
            _ => "Ação & <script>alert(1)</script>\r\nsegunda linha > fim"
        };
        using var factory = CreateContactFactory();
        using var client = factory.CreateClient();
        var challenge = await GetAndSolveChallengeAsync(client);
        using var content = BuildMultipartPayload(challenge, description);
        var stopwatch = Stopwatch.StartNew();

        var response = await client.PostAsync("/api/v1/contact", content);

        stopwatch.Stop();
        response.StatusCode.Should().Be(HttpStatusCode.Accepted);
        stopwatch.Elapsed.Should().BeLessThan(TimeSpan.FromSeconds(3));
        var variables = factory.Notifications.Calls.Single(c => c.TemplateKey == "kcm_ContactSupportMessage").Variables;
        variables["MessageText"].Should().Be(description.Replace("\r\n", "\n", StringComparison.Ordinal));
    }

    [Test]
    public async Task Submit_WhenDescriptionExceedsMaximum_ShouldReturn400TooLong()
    {
        // Cenário: Descrição com 10.001 caracteres.
        // Objetivo: 400 CONTACT_DESCRIPTION_TOO_LONG, sem envio.
        using var factory = CreateContactFactory();
        using var client = factory.CreateClient();
        var challenge = await GetAndSolveChallengeAsync(client);
        using var content = BuildMultipartPayload(challenge, new string('z', 10_001));

        var response = await client.PostAsync("/api/v1/contact", content);

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await response.Content.ReadAsStringAsync()).Should().Contain(ContactErrorCodes.DescriptionTooLong);
        factory.Notifications.Calls.Should().BeEmpty();
    }

    [Test]
    public async Task Submit_WhenFieldsAreInvalid_ShouldNameEachFieldInTheErrors()
    {
        // Cenário: assunto curto e e-mail inválido, barrados pelo validador do comando.
        // Objetivo: fixar o contrato `errors[].name`, usado pela tela para marcar os campos.
        // Arrange
        using var factory = CreateContactFactory();
        using var client = factory.CreateClient();
        var json = JsonSerializer.Serialize(new
        {
            category = "suggestion",
            subject = "a",
            replyEmail = "invalido",
            descriptionMarkdown = "Descrição válida com mais de vinte caracteres."
        });
        using var form = new MultipartFormDataContent();
        form.Add(new StringContent(json, Encoding.UTF8, "application/json"), "payload");

        // Act
        var response = await client.PostAsync("/api/v1/contact", form);

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var names = body.RootElement.GetProperty("errors").EnumerateArray()
            .Select(error => error.GetProperty("name").GetString());
        names.Should().Contain(["Subject", "ReplyEmail", "Challenge"]);
    }

    [TestCase(true)]
    [TestCase(false)]
    public async Task Submit_WhenImageIsSentWhileDisabled_ShouldReturn400ImagesDisabled(bool sendFile)
    {
        // Cenário: Arquivo (mesmo inválido) ou referência kcm-image com a configuração padrão.
        // Objetivo: 400 CONTACT_IMAGES_DISABLED, sem envio.
        using var factory = CreateContactFactory();
        using var client = factory.CreateClient();
        var challenge = await GetAndSolveChallengeAsync(client);
        using var content = BuildMultipartPayload(
            challenge,
            sendFile ? "Mensagem com arquivo anexado indevido." : "Mensagem com ![print](kcm-image:1) citado.");
        if (sendFile)
        {
            content.Add(new ByteArrayContent([1, 2, 3]), "images", "print.png");
        }

        var response = await client.PostAsync("/api/v1/contact", content);

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await response.Content.ReadAsStringAsync()).Should().Contain(ContactErrorCodes.ImagesDisabled);
        factory.Notifications.Calls.Should().BeEmpty();
    }

    private static CustomWebApplicationFactory CreateContactFactory() =>
        new(configureSettings: settings =>
        {
            settings["ContactSupport:RecipientEmail"] = "support@kinkconsentmanager.local";
            settings["ContactSupport:ChallengeMaxNumber"] = "50";
            settings["ContactSupport:MinSubmitElapsedSeconds"] = "0";
        });

    private static async Task<ContactChallengeSolutionDto> GetAndSolveChallengeAsync(HttpClient client)
    {
        var response = await client.GetAsync("/api/v1/contact/challenge");
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        response.Headers.CacheControl!.NoStore.Should().BeTrue();

        var envelope = await response.Content.ReadFromJsonAsync<ServiceResponse<ContactChallengeResponseDto>>();
        var challenge = envelope!.Data!;

        for (var n = 1; n <= challenge.MaxNumber; n++)
        {
            if (ContactChallengeService.ComputeChallengeHash(challenge.Salt, n) == challenge.Challenge)
            {
                return new ContactChallengeSolutionDto
                {
                    Algorithm = challenge.Algorithm,
                    Challenge = challenge.Challenge,
                    Salt = challenge.Salt,
                    MaxNumber = challenge.MaxNumber,
                    Number = n,
                    IssuedAtUtc = challenge.IssuedAtUtc,
                    ExpiresAtUtc = challenge.ExpiresAtUtc,
                    PepperVersion = challenge.PepperVersion,
                    Signature = challenge.Signature
                };
            }
        }

        throw new InvalidOperationException("Failed to solve challenge in integration test.");
    }

    private static MultipartFormDataContent BuildMultipartPayload(
        ContactChallengeSolutionDto solution,
        string description = "Mensagem detalhada de integração com mais de vinte caracteres.")
    {
        var json = JsonSerializer.Serialize(new
        {
            category = "suggestion",
            subject = "Teste de integração de contato",
            senderIdentity = "usuario_integracao",
            replyEmail = "integracao@example.com",
            descriptionMarkdown = description,
            website = "",
            challenge = new
            {
                algorithm = solution.Algorithm,
                challenge = solution.Challenge,
                salt = solution.Salt,
                maxNumber = solution.MaxNumber,
                number = solution.Number,
                issuedAtUtc = solution.IssuedAtUtc,
                expiresAtUtc = solution.ExpiresAtUtc,
                pepperVersion = solution.PepperVersion,
                signature = solution.Signature
            }
        });

        var form = new MultipartFormDataContent();
        form.Add(new StringContent(json, Encoding.UTF8, "application/json"), "payload");
        return form;
    }
}
