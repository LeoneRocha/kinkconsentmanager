using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.API.Tests.Integration;

[TestFixture]
public sealed class ChecklistsApiIntegrationTests
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    private const string SchemaVersion = "1.0.0";
    private const string ChecklistCurrentUri = "/api/v1/checklists/current";
    private const string ChecklistShareUri = "/api/v1/checklists/current/share";
    private const string StrongPassword = "Str0ng!Password1";

    private CustomWebApplicationFactory _factory = null!;
    private HttpClient _client = null!;

    [OneTimeSetUp]
    public void OneTimeSetUp()
    {
        _factory = new CustomWebApplicationFactory();
        _client = _factory.CreateClient();
    }

    [OneTimeTearDown]
    public void OneTimeTearDown()
    {
        _client.Dispose();
        _factory.Dispose();
    }

    [Test]
    public async Task Endpoints_WhenUnauthenticated_ShouldAllReturn401Unauthorized()
    {
        // Cenário: Chamadas anônimas aos endpoints GET/PUT/DELETE /current e POST /checklists.
        // Objetivo: Garantir que toda a API de checklist on-line exija autenticação JWT Bearer.
        var getResponse = await _client.GetAsync("/api/v1/checklists/current");
        var putResponse = await _client.PutAsJsonAsync(
            "/api/v1/checklists/current",
            new UpsertUserKinkChecklistRequestDto("1.0.0", "pt-BR", "{}", DateTime.UtcNow));
        var deleteResponse = await _client.DeleteAsync("/api/v1/checklists/current");
        var startNewResponse = await _client.PostAsJsonAsync(
            "/api/v1/checklists",
            new StartNewUserKinkChecklistRequestDto());

        getResponse.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        putResponse.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        deleteResponse.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        startNewResponse.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [TestCase("9.9.9")]
    [TestCase("4.0")]
    public async Task PutCurrent_WhenSchemaVersionIsNotSupported_ShouldReturn400AndNotPersist(string unsupportedVersion)
    {
        // Cenário: PUT /current com SchemaVersion de formato válido, mas fora do catálogo (2.0, 1.0.0 e 1.1.0).
        // Objetivo: Rejeitar com 400 e não gravar checklist em andamento.
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var tokens = await RegisterAndLoginAsync($"unsup_{suffix}", $"unsup_{suffix}@example.com", "Str0ng!Password1");

        var put = await SendAuthorizedAsync(
            HttpMethod.Put,
            "/api/v1/checklists/current",
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto(unsupportedVersion, "pt-BR", "{}", DateTime.UtcNow));
        var getCurrent = await SendAuthorizedAsync(HttpMethod.Get, "/api/v1/checklists/current", tokens.AccessToken);

        put.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        getCurrent.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Test]
    public async Task StartNew_WhenSchemaVersionIsNotSupported_ShouldReturn400AndNotPersist()
    {
        // Cenário: POST /checklists com SchemaVersion de formato válido, mas fora do catálogo.
        // Objetivo: Rejeitar com 400 e não criar checklist.
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var tokens = await RegisterAndLoginAsync($"startbad_{suffix}", $"startbad_{suffix}@example.com", "Str0ng!Password1");

        var post = await SendAuthorizedAsync(
            HttpMethod.Post,
            "/api/v1/checklists",
            tokens.AccessToken,
            new StartNewUserKinkChecklistRequestDto("9.9.9"));
        var getCurrent = await SendAuthorizedAsync(HttpMethod.Get, "/api/v1/checklists/current", tokens.AccessToken);

        post.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        getCurrent.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Test]
    public async Task PutCurrent_WhenVersionTypeIsNotRegistered_ShouldReturn400AndNotPersist()
    {
        // Cenário: PUT /current com versionType 99 (fora do enum), seguido de PUT com 0 explícito.
        // Objetivo: Recusar o 99 com 400 e nada gravado; o 0 (Minimal) explícito continua aceito e devolve versionType 0.
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var tokens = await RegisterAndLoginAsync($"vt_{suffix}", $"vt_{suffix}@example.com", "Str0ng!Password1");

        var putInvalid = await SendAuthorizedAsync(
            HttpMethod.Put,
            "/api/v1/checklists/current",
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto(
                SchemaVersion, "pt-BR", "{\"item_rope_shibari\":{\"primaryScale\":\"enjoy\"}}", DateTime.UtcNow,
                VersionType: (ChecklistVersionType)99));
        var putMinimal = await SendAuthorizedAsync(
            HttpMethod.Put,
            "/api/v1/checklists/current",
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto(
                SchemaVersion, "pt-BR", "{\"item_rope_shibari\":{\"primaryScale\":\"enjoy\"}}", DateTime.UtcNow,
                VersionType: ChecklistVersionType.Minimal));
        var minimalRaw = await putMinimal.Content.ReadAsStringAsync();

        using (Assert.EnterMultipleScope())
        {
            putInvalid.StatusCode.Should().Be(HttpStatusCode.BadRequest);
            putMinimal.StatusCode.Should().Be(HttpStatusCode.OK);
            minimalRaw.Should().Contain("\"versionType\":0");
        }
    }

    [Test]
    public async Task StartNew_FreePlan_ShouldReplaceCurrentAndPointGetCurrentToNewest()
    {
        // Cenário: Conta free (limite 1) com checklist preenchido inicia novo com replace;
        // segundo create sem replace falha; GET current aponta para o mais novo (vazio).
        // Objetivo: Validar POST /api/v1/checklists + IsCurrent + política de substituição.
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var tokens = await RegisterAndLoginAsync($"new_{suffix}", $"new_{suffix}@example.com", "Str0ng!Password1");

        var putExisting = await SendAuthorizedAsync(
            HttpMethod.Put,
            "/api/v1/checklists/current",
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto(
                "1.0.0",
                "pt-BR",
                "{\"item_rope_shibari\":{\"primaryScale\":\"enjoy\"}}",
                DateTime.UtcNow));
        var putBody = await putExisting.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);
        putExisting.StatusCode.Should().Be(HttpStatusCode.OK);
        var previousId = putBody!.Data!.Id;

        var startNew = await SendAuthorizedAsync(
            HttpMethod.Post,
            "/api/v1/checklists",
            tokens.AccessToken,
            new StartNewUserKinkChecklistRequestDto());
        var startBody = await startNew.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);

        startNew.StatusCode.Should().Be(HttpStatusCode.OK);
        startBody!.Success.Should().BeTrue();
        startBody.MessageKey.Should().Be(ChecklistMessageKeys.ChecklistStarted);
        startBody.Data!.Id.Should().NotBe(previousId);
        startBody.Data.AnswersJson.Should().Be("{\"formatVersion\":3,\"answers\":{}}");
        startBody.Data.IsCurrent.Should().BeTrue();
        startBody.Data.Version.Should().Be(1);

        var getCurrent = await SendAuthorizedAsync(HttpMethod.Get, "/api/v1/checklists/current", tokens.AccessToken);
        var getBody = await getCurrent.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);
        getCurrent.StatusCode.Should().Be(HttpStatusCode.OK);
        getBody!.Data!.Id.Should().Be(startBody.Data.Id);
        getBody.Data.AnswersJson.Should().Be("{\"formatVersion\":3,\"answers\":{}}");

        // Free no teto: segundo start-new substitui de novo (política interna; sem flag no body).
        var secondStart = await SendAuthorizedAsync(
            HttpMethod.Post,
            "/api/v1/checklists",
            tokens.AccessToken,
            new StartNewUserKinkChecklistRequestDto());
        var secondBody = await secondStart.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);

        secondStart.StatusCode.Should().Be(HttpStatusCode.OK);
        secondBody!.Success.Should().BeTrue();
        secondBody.Data!.Id.Should().NotBe(startBody.Data.Id);
        secondBody.Data.AnswersJson.Should().Be("{\"formatVersion\":3,\"answers\":{}}");
        secondBody.Data.IsCurrent.Should().BeTrue();
    }

    [Test]
    public async Task ChecklistLifecycle_GetPutConflictDelete_ShouldFollowFullContract()
    {
        // Cenário: Ciclo completo autenticado: GET (404) -> PUT (200, v1) -> GET (200) -> PUT (200, v2)
        // -> PUT com ExpectedVersion obsoleto (409) -> PUT force (200, v3) -> DELETE (200) -> GET (404).
        // Objetivo: Validar integração ponta-a-ponta de ChecklistsController, CQRS, serviço, EF Core e concorrência otimista.
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var login = $"chk_{suffix}";
        const string password = "Str0ng!Password1";
        var tokens = await RegisterAndLoginAsync(login, $"chk_{suffix}@example.com", password);

        // 1. GET inicial -> 404
        var initialGet = await SendAuthorizedAsync(HttpMethod.Get, "/api/v1/checklists/current", tokens.AccessToken);
        initialGet.StatusCode.Should().Be(HttpStatusCode.NotFound);

        // 2. PUT inicial -> 200 (Version = 1)
        var put1 = await SendAuthorizedAsync(
            HttpMethod.Put,
            "/api/v1/checklists/current",
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto(
                "1.0.0",
                "pt-BR",
                "{\"item_rope_shibari\":{\"primaryScale\":\"enjoy\"}}",
                DateTime.UtcNow));
        var put1Body = await put1.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);

        put1.StatusCode.Should().Be(HttpStatusCode.OK);
        put1Body!.Success.Should().BeTrue();
        put1Body.MessageKey.Should().Be(ChecklistMessageKeys.ChecklistSaved);
        put1Body.Data!.Version.Should().Be(1);
        put1Body.Data.AnswersJson.Should().Contain("item_rope_shibari");

        // 2b. Verifica privacidade em repouso no banco: AnswersJsonProtected gravado como envelope KCM1 (sem texto claro)
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
            var stored = await db.UserKinkCheclists.AsNoTracking().SingleAsync(c => c.Id == put1Body.Data.Id);
            using var storedDoc = JsonDocument.Parse(stored.AnswersJsonProtected);
            storedDoc.RootElement.ValueKind.Should().Be(JsonValueKind.String);
            storedDoc.RootElement.GetString().Should().StartWith("KCM1:");
            stored.AnswersJsonProtected.Should().NotContain("__kcmProtected");
            stored.AnswersJsonProtected.Should().NotContain("item_rope_shibari");
        }

        // 3. GET -> 200
        var getAfterPut1 = await SendAuthorizedAsync(HttpMethod.Get, "/api/v1/checklists/current", tokens.AccessToken);
        var getBody = await getAfterPut1.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);

        getAfterPut1.StatusCode.Should().Be(HttpStatusCode.OK);
        getBody!.Data!.Version.Should().Be(1);
        getBody.Data.AnswersJson.Should().Contain("item_rope_shibari");

        // 4. PUT atualização com ExpectedVersion=1 -> 200 (Version = 2)
        var put2 = await SendAuthorizedAsync(
            HttpMethod.Put,
            "/api/v1/checklists/current",
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto(
                "1.0.0",
                "en-US",
                "{\"item_rope_shibari\":{\"primaryScale\":\"favorite\"}}",
                DateTime.UtcNow,
                ExpectedVersion: 1));
        var put2Body = await put2.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);

        put2.StatusCode.Should().Be(HttpStatusCode.OK);
        put2Body!.Data!.Version.Should().Be(2);
        put2Body.Data.Language.Should().Be("en-US");

        // 5. PUT com ExpectedVersion=1 desatualizada -> 409 Conflict
        var conflictPut = await SendAuthorizedAsync(
            HttpMethod.Put,
            "/api/v1/checklists/current",
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto(
                "1.0.0",
                "en-US",
                "{\"item_rope_shibari\":{\"primaryScale\":\"curious\"}}",
                DateTime.UtcNow,
                ExpectedVersion: 1));
        var conflictBody = await conflictPut.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);

        conflictPut.StatusCode.Should().Be(HttpStatusCode.Conflict);
        conflictBody!.Success.Should().BeFalse();
        conflictBody.MessageKey.Should().Be(ChecklistMessageKeys.ChecklistVersionConflict);

        // 6. PUT com ExpectedVersion=null (sobrescrita explícita) -> 200 (Version = 3)
        var forcePut = await SendAuthorizedAsync(
            HttpMethod.Put,
            "/api/v1/checklists/current",
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto(
                "1.0.0",
                "pt-BR",
                "{\"item_cuffs_light\":{\"primaryScale\":\"enjoy\"}}",
                DateTime.UtcNow,
                ExpectedVersion: null));
        var forceBody = await forcePut.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);

        forcePut.StatusCode.Should().Be(HttpStatusCode.OK);
        forceBody!.Data!.Version.Should().Be(3);

        // 7. DELETE -> 200 e GET -> 404
        var deleteRes = await SendAuthorizedAsync(HttpMethod.Delete, "/api/v1/checklists/current", tokens.AccessToken);
        var deleteBody = await deleteRes.Content.ReadFromJsonAsync<ServiceResponse<bool>>(JsonOptions);

        deleteRes.StatusCode.Should().Be(HttpStatusCode.OK);
        deleteBody!.Data.Should().BeTrue();
        deleteBody.MessageKey.Should().Be(ChecklistMessageKeys.ChecklistDeleted);

        var getAfterDelete = await SendAuthorizedAsync(HttpMethod.Get, "/api/v1/checklists/current", tokens.AccessToken);
        getAfterDelete.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Test]
    public async Task PutCurrent_InvalidPayloadWithAcceptLanguage_ShouldLocalizeValidationErrors()
    {
        // Cenário: Envio de PUT inválido (JSON malformado e idioma não suportado) em pt-BR, en-US e es-ES.
        // Objetivo: Comprovar retorno 400 Bad Request com mensagens localizadas pelo header Accept-Language.
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var tokens = await RegisterAndLoginAsync($"val_{suffix}", $"val_{suffix}@example.com", "Str0ng!Password1");
        var invalidPayload = new UpsertUserKinkChecklistRequestDto("1.0.0", "nl-NL", "[1,2]", DateTime.UtcNow);

        var ptRes = await SendAuthorizedAsync(HttpMethod.Put, "/api/v1/checklists/current", tokens.AccessToken, invalidPayload, "pt-BR");
        var enRes = await SendAuthorizedAsync(HttpMethod.Put, "/api/v1/checklists/current", tokens.AccessToken, invalidPayload, "en-US");
        var esRes = await SendAuthorizedAsync(HttpMethod.Put, "/api/v1/checklists/current", tokens.AccessToken, invalidPayload, "es-ES");

        ptRes.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        enRes.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        esRes.StatusCode.Should().Be(HttpStatusCode.BadRequest);

        var ptBody = await ptRes.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);
        var enBody = await enRes.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);
        var esBody = await esRes.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);

        ptBody!.Errors.Select(e => e.Description).Should().Contain(d => d != null && d.Contains("idiomas suportados", StringComparison.OrdinalIgnoreCase));
        enBody!.Errors.Select(e => e.Description).Should().Contain(d => d != null && d.Contains("Supported languages", StringComparison.OrdinalIgnoreCase));
        esBody!.Errors.Select(e => e.Description).Should().Contain(d => d != null && d.Contains("idiomas soportados", StringComparison.OrdinalIgnoreCase));
    }

    [Test]
    public async Task ChecklistEndpoints_ShouldIsolateDataBetweenDistinctUsers()
    {
        // Cenário: Dois usuários distintos A e B utilizando o mesmo banco de teste.
        // Objetivo: Garantir isolamento estrito (anti-IDOR): usuário B nunca vê nem altera o checklist do usuário A.
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var tokensA = await RegisterAndLoginAsync($"usera_{suffix}", $"usera_{suffix}@example.com", "Str0ng!Password1");
        var tokensB = await RegisterAndLoginAsync($"userb_{suffix}", $"userb_{suffix}@example.com", "Str0ng!Password1");

        var putA = await SendAuthorizedAsync(
            HttpMethod.Put,
            "/api/v1/checklists/current",
            tokensA.AccessToken,
            new UpsertUserKinkChecklistRequestDto(
                "1.0.0",
                "pt-BR",
                "{\"item_rope_shibari\":{\"primaryScale\":\"hard_limit\"}}",
                DateTime.UtcNow));
        putA.StatusCode.Should().Be(HttpStatusCode.OK);

        var getB = await SendAuthorizedAsync(HttpMethod.Get, "/api/v1/checklists/current", tokensB.AccessToken);
        getB.StatusCode.Should().Be(HttpStatusCode.NotFound);

        var putB = await SendAuthorizedAsync(
            HttpMethod.Put,
            "/api/v1/checklists/current",
            tokensB.AccessToken,
            new UpsertUserKinkChecklistRequestDto(
                "1.0.0",
                "en-US",
                "{\"item_cuffs_light\":{\"primaryScale\":\"favorite\"}}",
                DateTime.UtcNow));
        putB.StatusCode.Should().Be(HttpStatusCode.OK);

        var getA = await SendAuthorizedAsync(HttpMethod.Get, "/api/v1/checklists/current", tokensA.AccessToken);
        var bodyA = await getA.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);
        bodyA!.Data!.AnswersJson.Should().Contain("item_rope_shibari").And.NotContain("item_cuffs_light");
    }

    [Test]
    public async Task ShareLifecycle_IncompleteToCompletePublicAndRevoke_ShouldFollowFullContract()
    {
        // Cenário: PUT parcial (InProgress) -> POST /share (422) -> PUT 51/51 (Completed) -> POST /share (200 GUID)
        // -> GET /api/v1/shared-checklists/{token} sem Authorization (200 Zero-PII) -> Regenerate (novo GUID, antigo 404)
        // -> DELETE /share (200) -> GET público (404).
        // Objetivo: Validar integração completa de completude, compartilhamento e rota pública [AllowAnonymous].
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var tokens = await RegisterAndLoginAsync($"shr_{suffix}", $"shr_{suffix}@example.com", "Str0ng!Password1");

        // 1. PUT parcial -> Status = InProgress
        var partialPut = await SendAuthorizedAsync(
            HttpMethod.Put,
            "/api/v1/checklists/current",
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto("1.0.0", "pt-BR", "{\"item_rope_shibari\":{\"primaryScale\":\"enjoy\"}}", DateTime.UtcNow));
        var partialBody = await partialPut.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);
        partialPut.StatusCode.Should().Be(HttpStatusCode.OK);
        partialBody!.Data!.Status.Should().Be(ChecklistCompletionStatusType.InProgress);
        partialBody.Data.IsComplete.Should().BeFalse();

        // 2. POST /share com checklist incompleto -> 422
        var incompleteShare = await SendAuthorizedAsync(
            HttpMethod.Post,
            "/api/v1/checklists/current/share",
            tokens.AccessToken,
            new GenerateChecklistShareRequestDto(false));
        incompleteShare.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);

        // 3. PUT completo (51/51) -> Status = Completed
        var completeAnswers = BuildCompleteAnswersJson();
        var completePut = await SendAuthorizedAsync(
            HttpMethod.Put,
            "/api/v1/checklists/current",
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto("1.0.0", "pt-BR", completeAnswers, DateTime.UtcNow, ExpectedVersion: 1));
        var completeBody = await completePut.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);
        completePut.StatusCode.Should().Be(HttpStatusCode.OK);
        completeBody!.Data!.Status.Should().Be(ChecklistCompletionStatusType.Completed);
        completeBody.Data.IsComplete.Should().BeTrue();
        completeBody.Data.CompletedAtUtc.Should().NotBeNull();
        completeBody.Data.VersionType.Should().Be(ChecklistVersionType.Minimal);

        // 4. POST /share -> 200 com ShareToken GUID
        var shareRes = await SendAuthorizedAsync(
            HttpMethod.Post,
            "/api/v1/checklists/current/share",
            tokens.AccessToken,
            new GenerateChecklistShareRequestDto(false));
        var shareBody = await shareRes.Content.ReadFromJsonAsync<ServiceResponse<ChecklistShareDto>>(JsonOptions);
        shareRes.StatusCode.Should().Be(HttpStatusCode.OK);
        shareBody!.Data!.ShareToken.Should().NotBe(Guid.Empty);
        shareBody.Data.Label.Should().NotBeNullOrWhiteSpace();
        shareBody.Data.CanEditShareMetadata.Should().BeFalse();
        var firstToken = shareBody.Data.ShareToken;

        // 4b. PATCH metadata no free -> 403
        var patchFree = await SendAuthorizedAsync(
            HttpMethod.Patch,
            "/api/v1/checklists/current/share",
            tokens.AccessToken,
            new UpdateChecklistShareMetadataRequestDto(Label: "Partner A"));
        patchFree.StatusCode.Should().Be(HttpStatusCode.Forbidden);

        // 5. GET público sem Authorization -> 200 Zero-PII
        var publicRes = await _client.GetAsync($"/api/v1/shared-checklists/{firstToken}");
        var publicRaw = await publicRes.Content.ReadAsStringAsync();
        var publicBody = JsonSerializer.Deserialize<ServiceResponse<SharedChecklistPublicDto>>(publicRaw, JsonOptions);
        publicRes.StatusCode.Should().Be(HttpStatusCode.OK);
        publicBody!.Data!.SchemaVersion.Should().Be("1.0.0");
        publicBody.Data.VersionType.Should().Be(ChecklistVersionType.Minimal);
        publicRaw.Should().Contain("\"versionType\":0");
        publicBody.Data.AnswersJson.Should().Contain("item_safeword_system");
        publicBody.Data.Owner.Should().Be($"shr_{suffix}");
        publicRaw.Should().NotContain($"shr_{suffix}@example.com");
        publicRaw.Should().NotContain("userKinkId");
        publicRaw.Should().NotContain("emailHash");

        // 6. Regenerate -> novo GUID e token antigo retorna 404
        var regenRes = await SendAuthorizedAsync(
            HttpMethod.Post,
            "/api/v1/checklists/current/share",
            tokens.AccessToken,
            new GenerateChecklistShareRequestDto(Regenerate: true));
        var regenBody = await regenRes.Content.ReadFromJsonAsync<ServiceResponse<ChecklistShareDto>>(JsonOptions);
        regenRes.StatusCode.Should().Be(HttpStatusCode.OK);
        var secondToken = regenBody!.Data!.ShareToken;
        secondToken.Should().NotBe(firstToken);

        var oldPublicRes = await _client.GetAsync($"/api/v1/shared-checklists/{firstToken}");
        oldPublicRes.StatusCode.Should().Be(HttpStatusCode.NotFound);

        var newPublicRes = await _client.GetAsync($"/api/v1/shared-checklists/{secondToken}");
        newPublicRes.StatusCode.Should().Be(HttpStatusCode.OK);

        // 7. DELETE /share -> 200 e token novo retorna 404
        var revokeRes = await SendAuthorizedAsync(HttpMethod.Delete, "/api/v1/checklists/current/share", tokens.AccessToken);
        revokeRes.StatusCode.Should().Be(HttpStatusCode.OK);

        var afterRevokeRes = await _client.GetAsync($"/api/v1/shared-checklists/{secondToken}");
        afterRevokeRes.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Test]
    public async Task AnswersFormatLifecycle_V1CorpusToV3EditShareAndRevoke_ShouldAlwaysRespondV3()
    {
        // Cenário: PUT v1 com o corpus legado de 51 perguntas -> GET v3 -> PUT v3 editado -> PUT com versão antiga (409)
        // -> share (200) -> GET público v3 -> revogação (404).
        // Objetivo: Validar de ponta a ponta a resposta sempre v3, o controle otimista e o Zero-PII do link público.
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var tokens = await RegisterAndLoginAsync($"fmt_{suffix}", $"fmt_{suffix}@example.com", StrongPassword);
        var corpusJson = await File.ReadAllTextAsync(
            Path.Combine(TestContext.CurrentContext.TestDirectory, "Fixtures", "legacy-answers-v1.json"));
        var corpus = JsonNode.Parse(corpusJson)!;
        corpus.AsObject().Count.Should().Be(51);

        // 1. PUT v1 com o corpus completo
        var put1 = await SendAuthorizedAsync(
            HttpMethod.Put,
            ChecklistCurrentUri,
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto(SchemaVersion, "pt-BR", corpusJson, DateTime.UtcNow));
        var put1Body = await put1.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);
        put1.StatusCode.Should().Be(HttpStatusCode.OK);
        put1Body!.Data!.Version.Should().Be(1);
        put1Body.Data.IsComplete.Should().BeTrue();

        // 2. GET -> v3 por UID com legacyId
        var getV3 = await GetCurrentAsync(tokens.AccessToken);
        var v3Root = JsonNode.Parse(getV3.AnswersJson)!.AsObject();
        ((int)v3Root["formatVersion"]!).Should().Be(3);
        var v3Answers = v3Root["answers"]!.AsObject();
        v3Answers.Count.Should().Be(51);
        foreach (var (key, entry) in v3Answers)
        {
            ((string)entry!["questionUid"]!).Should().Be(key);
            ((string?)entry["legacyId"]).Should().NotBeNullOrWhiteSpace();
            ((int)entry["origin"]!).Should().Be((int)ChecklistItemOriginType.Base);
        }

        // 3. PUT v3 alterando uma resposta, com ExpectedVersion correto
        var edited = v3Answers.First(kv => kv.Value!["primaryScale"] is not null);
        edited.Value!["primaryScale"] = (int)ChecklistScaleLevelType.Favorite;
        var put2 = await SendAuthorizedAsync(
            HttpMethod.Put,
            ChecklistCurrentUri,
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto(SchemaVersion, "pt-BR", v3Root.ToJsonString(), DateTime.UtcNow, ExpectedVersion: 1));
        var put2Body = await put2.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);
        put2.StatusCode.Should().Be(HttpStatusCode.OK);
        put2Body!.Data!.Version.Should().Be(2);
        JsonNode.Parse(put2Body.Data.AnswersJson)!["formatVersion"]!.GetValue<int>().Should().Be(3);

        var afterEdit = await GetCurrentAsync(tokens.AccessToken);
        JsonNode.Parse(afterEdit.AnswersJson)!["answers"]![edited.Key]!["primaryScale"]!.GetValue<int>()
            .Should().Be((int)ChecklistScaleLevelType.Favorite);

        // 3b. PUT com versão antiga -> 409
        var stalePut = await SendAuthorizedAsync(
            HttpMethod.Put,
            ChecklistCurrentUri,
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto(SchemaVersion, "pt-BR", v3Root.ToJsonString(), DateTime.UtcNow, ExpectedVersion: 1));
        stalePut.StatusCode.Should().Be(HttpStatusCode.Conflict);

        // 4. POST share com checklist completo -> 200
        var share = await SendAuthorizedAsync(
            HttpMethod.Post,
            ChecklistShareUri,
            tokens.AccessToken,
            new GenerateChecklistShareRequestDto(false));
        var shareBody = await share.Content.ReadFromJsonAsync<ServiceResponse<ChecklistShareDto>>(JsonOptions);
        share.StatusCode.Should().Be(HttpStatusCode.OK);
        var token = shareBody!.Data!.ShareToken;

        // 5. GET público: v3, sem origin/reviewStatus
        var publicResponse = await GetPublicAsync(token);
        publicResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var publicAnswers = (await ReadPublicAsync(publicResponse)).AnswersJson;
        publicAnswers.Should().NotContain("origin").And.NotContain("reviewStatus");
        var publicRoot = JsonNode.Parse(publicAnswers)!.AsObject();
        ((int)publicRoot["formatVersion"]!).Should().Be(3);
        publicRoot["answers"]!.AsObject().Count.Should().Be(51);
        publicRoot["answers"]![edited.Key]!["primaryScale"]!.GetValue<int>().Should().Be((int)ChecklistScaleLevelType.Favorite);

        // 6. Revogação -> 404
        var revoke = await SendAuthorizedAsync(HttpMethod.Delete, ChecklistShareUri, tokens.AccessToken);
        revoke.StatusCode.Should().Be(HttpStatusCode.OK);
        (await GetPublicAsync(token)).StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Test]
    public async Task PutCurrent_WhenV2BodyHasUnknownKey_ShouldReturn200AndNotPersistIt()
    {
        // Cenário: PUT com corpo v2 (formatVersion 2) contendo uma chave de pergunta desconhecida.
        // Objetivo: Pergunta inexistente é descartada: 200 e a chave não é gravada.
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var tokens = await RegisterAndLoginAsync($"v2u_{suffix}", $"v2u_{suffix}@example.com", StrongPassword);
        const string body = "{\"formatVersion\":2,\"answers\":{\"q_unknown_uid\":{\"primaryScale\":\"enjoy\"}}}";

        var put = await SendAuthorizedAsync(
            HttpMethod.Put,
            ChecklistCurrentUri,
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto(SchemaVersion, "pt-BR", body, DateTime.UtcNow));
        var getCurrent = await SendAuthorizedAsync(HttpMethod.Get, ChecklistCurrentUri, tokens.AccessToken);

        using (Assert.EnterMultipleScope())
        {
            put.StatusCode.Should().Be(HttpStatusCode.OK);
            getCurrent.StatusCode.Should().Be(HttpStatusCode.OK);
            (await getCurrent.Content.ReadAsStringAsync()).Should().NotContain("q_unknown_uid");
        }
    }

    [Test]
    public async Task PutCurrent_WhenV1BodyHasUnknownKey_ShouldReturn200AndDropKeyOnRead()
    {
        // Cenário: PUT com corpo v1 contendo uma chave desconhecida ao lado de uma resposta válida.
        // Objetivo: Confirmar a tolerância do v1: 200 e a chave desconhecida não aparece em nenhum GET.
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var tokens = await RegisterAndLoginAsync($"v1u_{suffix}", $"v1u_{suffix}@example.com", StrongPassword);
        const string body = "{\"item_rope_shibari\":{\"primaryScale\":\"enjoy\"},\"item_ghost_unknown\":{\"primaryScale\":\"enjoy\"}}";

        var put = await SendAuthorizedAsync(
            HttpMethod.Put,
            ChecklistCurrentUri,
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto(SchemaVersion, "pt-BR", body, DateTime.UtcNow));
        put.StatusCode.Should().Be(HttpStatusCode.OK);

        var getCurrent = await GetCurrentAsync(tokens.AccessToken);

        var answers = JsonNode.Parse(getCurrent.AnswersJson)!["answers"]!.AsObject();
        using (Assert.EnterMultipleScope())
        {
            answers.Should().HaveCount(1);
            answers.Single().Value!["legacyId"]!.GetValue<string>().Should().Be("item_rope_shibari");
            getCurrent.AnswersJson.Should().NotContain("item_ghost_unknown");
        }
    }

    [Test]
    public async Task Share_WhenOtherOptionHasNoText_ShouldReturn422IncompleteForShare()
    {
        // Cenário: corpus completo em que a pergunta com opção "Outro" (item_safeword_system) é marcada sem texto livre.
        // Objetivo: "Outro" sem texto conta como pendente: status InProgress e o share falha com 422 (IncompleteForShare).
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var tokens = await RegisterAndLoginAsync($"oth_{suffix}", $"oth_{suffix}@example.com", StrongPassword);
        var corpus = JsonNode.Parse(await File.ReadAllTextAsync(
            Path.Combine(TestContext.CurrentContext.TestDirectory, "Fixtures", "legacy-answers-v1.json")))!.AsObject();
        corpus["item_safeword_system"] = new JsonObject { ["selectedOption"] = "other" };

        var put = await SendAuthorizedAsync(
            HttpMethod.Put,
            ChecklistCurrentUri,
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto(SchemaVersion, "pt-BR", corpus.ToJsonString(), DateTime.UtcNow));
        var putBody = await put.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);
        put.StatusCode.Should().Be(HttpStatusCode.OK);
        putBody!.Data!.IsComplete.Should().BeFalse();
        putBody.Data.Status.Should().Be(ChecklistCompletionStatusType.InProgress);

        var share = await SendAuthorizedAsync(
            HttpMethod.Post,
            ChecklistShareUri,
            tokens.AccessToken,
            new GenerateChecklistShareRequestDto(false));
        var shareBody = await share.Content.ReadFromJsonAsync<ServiceResponse<ChecklistShareDto>>(JsonOptions);

        share.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        shareBody!.MessageKey.Should().Be(ChecklistMessageKeys.ChecklistIncompleteForShare);
    }

    private async Task<UserKinkChecklistDto> GetCurrentAsync(string accessToken)
    {
        var response = await SendAuthorizedAsync(
            HttpMethod.Get,
            ChecklistCurrentUri,
            accessToken);
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);
        return body!.Data!;
    }

    private async Task<HttpResponseMessage> GetPublicAsync(Guid token)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, $"/api/v1/shared-checklists/{token}");
        return await _client.SendAsync(request);
    }

    private static async Task<SharedChecklistPublicDto> ReadPublicAsync(HttpResponseMessage response)
    {
        var body = await response.Content.ReadFromJsonAsync<ServiceResponse<SharedChecklistPublicDto>>(JsonOptions);
        return body!.Data!;
    }

    private string BuildCompleteAnswersJson()
    {
        using var scope = _factory.Services.CreateScope();
        var catalog = scope.ServiceProvider.GetRequiredService<IChecklistSchemaCatalog>();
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

        return JsonSerializer.Serialize(map);
    }

    private async Task<LoginResponseDto> RegisterAndLoginAsync(string login, string email, string password)
    {
        await AuthFlowTestHelper.RegisterAndActivateAsync(_client, _factory, login, email, password);

        var loginRes = await _client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new LoginDto
            {
                LoginOrEmail = login,
                Password = password
            });
        loginRes.StatusCode.Should().Be(HttpStatusCode.OK);

        var body = await loginRes.Content.ReadFromJsonAsync<ServiceResponse<LoginResponseDto>>(JsonOptions);
        return body!.Data!;
    }

    private async Task<HttpResponseMessage> SendAuthorizedAsync(
        HttpMethod method,
        string uri,
        string accessToken,
        object? payload = null,
        string? acceptLanguage = null)
    {
        using var request = new HttpRequestMessage(method, uri);

        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        if (!string.IsNullOrWhiteSpace(acceptLanguage))
        {
            request.Headers.AcceptLanguage.ParseAdd(acceptLanguage);
        }

        if (payload is not null)
        {
            request.Content = JsonContent.Create(payload);
        }

        return await _client.SendAsync(request);
    }
}
