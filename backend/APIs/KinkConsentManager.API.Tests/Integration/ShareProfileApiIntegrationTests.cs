using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.DTOs.Profiles;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Models;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.API.Tests.Integration;

[TestFixture]
public sealed class ShareProfileApiIntegrationTests
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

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
    public async Task ShareProfileLifecycle_ShouldRespectOptInSnapshotImmutabilityAndZeroPii()
    {
        // Cenário: CA-01..CA-04 + CA-08 via HTTP completo.
        // Objetivo: Validar opt-in false, erro 422 sem perfil, snapshot imutável até regeneração,
        // atualização no regenerate, exclusão via toggle off e ausência de PII de conta no JSON público.
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var privateLogin = $"priv_{suffix}";
        var privateEmail = $"priv_{suffix}@secret.example";
        var tokens = await RegisterAndLoginAsync(privateLogin, privateEmail, "Str0ng!Password1");

        var completePut = await SendAuthorizedAsync(
            HttpMethod.Put,
            "/api/v1/checklists/current",
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto("1.0.0", "pt-BR", BuildCompleteAnswersJson(), DateTime.UtcNow));
        completePut.StatusCode.Should().Be(HttpStatusCode.OK);

        // 1. Tentativa com includeProfile=true antes de existir profile -> 422
        var missingProfileShare = await SendAuthorizedAsync(
            HttpMethod.Post,
            "/api/v1/checklists/current/share",
            tokens.AccessToken,
            new GenerateChecklistShareRequestDto(Regenerate: false, IncludeProfile: true));
        missingProfileShare.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        var missingBody = await missingProfileShare.Content.ReadFromJsonAsync<ServiceResponse<ChecklistShareDto>>(JsonOptions);
        missingBody!.MessageKey.Should().Be(ProfileMessageKeys.ProfileRequiredForShareInclude);

        // 2. Share padrão (includeProfile=false) -> GET público com profile null
        var defaultShare = await SendAuthorizedAsync(
            HttpMethod.Post,
            "/api/v1/checklists/current/share",
            tokens.AccessToken,
            new GenerateChecklistShareRequestDto(Regenerate: false, IncludeProfile: false));
        defaultShare.StatusCode.Should().Be(HttpStatusCode.OK);
        var defaultShareBody = await defaultShare.Content.ReadFromJsonAsync<ServiceResponse<ChecklistShareDto>>(JsonOptions);
        defaultShareBody!.Data!.IncludeProfile.Should().BeFalse();

        var token1 = defaultShareBody.Data.ShareToken;
        var publicWithoutProfile = await _client.GetFromJsonAsync<ServiceResponse<SharedChecklistPublicDto>>(
            $"/api/v1/shared-checklists/{token1}",
            JsonOptions);
        publicWithoutProfile!.Data!.Profile.Should().BeNull();

        // 3. Cria perfil e ativa includeProfile no link atual -> GET público inclui snapshot Zero-PII
        var putProfile1 = await SendAuthorizedAsync(
            HttpMethod.Put,
            "/api/v1/profile",
            tokens.AccessToken,
            CreateProfileRequest("PublicNickV1", ["top"]));
        putProfile1.StatusCode.Should().Be(HttpStatusCode.OK);

        var enableInclude = await SendAuthorizedAsync(
            HttpMethod.Post,
            "/api/v1/checklists/current/share",
            tokens.AccessToken,
            new GenerateChecklistShareRequestDto(Regenerate: false, IncludeProfile: true));
        enableInclude.StatusCode.Should().Be(HttpStatusCode.OK);
        var enableBody = await enableInclude.Content.ReadFromJsonAsync<ServiceResponse<ChecklistShareDto>>(JsonOptions);
        enableBody!.Data!.IncludeProfile.Should().BeTrue();
        enableBody.Data.ShareToken.Should().Be(token1);

        var publicRaw1 = await (await _client.GetAsync($"/api/v1/shared-checklists/{token1}")).Content.ReadAsStringAsync();
        using (Assert.EnterMultipleScope())
        {
            publicRaw1.Should().NotContain(privateLogin);
            publicRaw1.Should().NotContain(privateEmail);
            publicRaw1.Should().NotContain("accountKind", "Zero-PII: sem AccountKind no JSON público");
            publicRaw1.Should().NotContain("planTier", "Zero-PII: sem PlanTier no JSON público");
            publicRaw1.Should().NotContain("userKinkId", "Zero-PII: sem UserKinkId no JSON público");
        }

        var publicDto1 = JsonSerializer.Deserialize<ServiceResponse<SharedChecklistPublicDto>>(publicRaw1, JsonOptions);
        publicDto1!.Data!.Profile.Should().NotBeNull();
        publicDto1.Data.Profile!.DisplayName.Should().Be("PublicNickV1");
        // Papéis e experiências não saem no link público.
        publicRaw1.Should().NotContainEquivalentOf("\"roles\"");
        publicRaw1.Should().NotContainEquivalentOf("experience");

        // 4. Editar /profile sem regenerar -> link emitido preserva snapshot V1
        var putProfile2 = await SendAuthorizedAsync(
            HttpMethod.Put,
            "/api/v1/profile",
            tokens.AccessToken,
            CreateProfileRequest("PublicNickV2", ["switch", "rigger"]));
        putProfile2.StatusCode.Should().Be(HttpStatusCode.OK);

        var publicStillV1 = await _client.GetFromJsonAsync<ServiceResponse<SharedChecklistPublicDto>>(
            $"/api/v1/shared-checklists/{token1}",
            JsonOptions);
        publicStillV1!.Data!.Profile!.DisplayName.Should().Be("PublicNickV1");

        // 5. Regenerate com includeProfile=true -> captura snapshot V2
        var regenRes = await SendAuthorizedAsync(
            HttpMethod.Post,
            "/api/v1/checklists/current/share",
            tokens.AccessToken,
            new GenerateChecklistShareRequestDto(Regenerate: true, IncludeProfile: true));
        regenRes.StatusCode.Should().Be(HttpStatusCode.OK);
        var regenBody = await regenRes.Content.ReadFromJsonAsync<ServiceResponse<ChecklistShareDto>>(JsonOptions);
        var token2 = regenBody!.Data!.ShareToken;
        token2.Should().NotBe(token1);

        var publicV2 = await _client.GetFromJsonAsync<ServiceResponse<SharedChecklistPublicDto>>(
            $"/api/v1/shared-checklists/{token2}",
            JsonOptions);
        publicV2!.Data!.Profile!.DisplayName.Should().Be("PublicNickV2");

        // 6. Toggle off no link ativo -> limpa snapshot e GET público devolve profile null
        var disableInclude = await SendAuthorizedAsync(
            HttpMethod.Post,
            "/api/v1/checklists/current/share",
            tokens.AccessToken,
            new GenerateChecklistShareRequestDto(Regenerate: false, IncludeProfile: false));
        disableInclude.StatusCode.Should().Be(HttpStatusCode.OK);
        var disableBody = await disableInclude.Content.ReadFromJsonAsync<ServiceResponse<ChecklistShareDto>>(JsonOptions);
        disableBody!.Data!.IncludeProfile.Should().BeFalse();

        var publicAfterDisable = await _client.GetFromJsonAsync<ServiceResponse<SharedChecklistPublicDto>>(
            $"/api/v1/shared-checklists/{token2}",
            JsonOptions);
        publicAfterDisable!.Data!.Profile.Should().BeNull();
    }

    [Test]
    public async Task ProfileDefaultInclude_ShouldDefaultNewSharesAndAllowPerShareOptOut()
    {
        var tokens = await RegisterAndLoginAsync(
            "sharedefusr",
            "sharedefusr@example.com",
            "Kcm!Pass123");

        // 1. Salva perfil com IncludeProfileInShareByDefault = true
        var putProfile = await SendAuthorizedAsync(
            HttpMethod.Put,
            "/api/v1/profile",
            tokens.AccessToken,
            CreateProfileRequest("DefaultNick", ["top"], includeProfileInShareByDefault: true));
        putProfile.StatusCode.Should().Be(HttpStatusCode.OK);
        var savedProfile = await putProfile.Content.ReadFromJsonAsync<ServiceResponse<UserKinkProfileDto>>(JsonOptions);
        savedProfile!.Data!.IncludeProfileInShareByDefault.Should().BeTrue();

        // 2. Salva checklist completo
        var putChecklist = await SendAuthorizedAsync(
            HttpMethod.Put,
            "/api/v1/checklists/current",
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto("1.0.0", "pt-BR", BuildCompleteAnswersJson(), DateTime.UtcNow));
        putChecklist.StatusCode.Should().Be(HttpStatusCode.OK);

        // 3. Gera link omitindo includeProfile -> aplica padrão true e expõe snapshot público sem vazar preferência privada
        var createDefaultShare = await SendAuthorizedAsync(
            HttpMethod.Post,
            "/api/v1/checklists/current/share",
            tokens.AccessToken,
            new GenerateChecklistShareRequestDto());
        createDefaultShare.StatusCode.Should().Be(HttpStatusCode.OK);
        var shareBody = await createDefaultShare.Content.ReadFromJsonAsync<ServiceResponse<ChecklistShareDto>>(JsonOptions);
        shareBody!.Data!.IncludeProfile.Should().BeTrue();

        var publicRaw = await _client.GetStringAsync($"/api/v1/shared-checklists/{shareBody.Data.ShareToken}");
        publicRaw.Should().Contain("DefaultNick");
        publicRaw.Should().NotContain("includeProfileInShareByDefault");

        // 4. Usuário regenera desmarcando explicitamente (includeProfile: false) -> exclui perfil mesmo com padrão true
        var optOutRegen = await SendAuthorizedAsync(
            HttpMethod.Post,
            "/api/v1/checklists/current/share",
            tokens.AccessToken,
            new GenerateChecklistShareRequestDto(Regenerate: true, IncludeProfile: false));
        optOutRegen.StatusCode.Should().Be(HttpStatusCode.OK);
        var optOutBody = await optOutRegen.Content.ReadFromJsonAsync<ServiceResponse<ChecklistShareDto>>(JsonOptions);
        optOutBody!.Data!.IncludeProfile.Should().BeFalse();

        var publicAfterOptOut = await _client.GetFromJsonAsync<ServiceResponse<SharedChecklistPublicDto>>(
            $"/api/v1/shared-checklists/{optOutBody.Data.ShareToken}",
            JsonOptions);
        publicAfterOptOut!.Data!.Profile.Should().BeNull();
    }

    [Test]
    public async Task ShareAllowPartnerExportLifecycle_ShouldPersistToggleAndExposeInPublicEndpoint()
    {
        // Cenário: Criação com allowPartnerExport=false, leitura pública e alternância para true sem trocar token.
        // Objetivo: Validar contrato HTTP completo de AllowPartnerExport no POST autenticado e no GET público.
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var tokens = await RegisterAndLoginAsync($"exp_{suffix}", $"exp_{suffix}@secret.example", "Str0ng!Password1");

        var completePut = await SendAuthorizedAsync(
            HttpMethod.Put,
            "/api/v1/checklists/current",
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto("1.0.0", "pt-BR", BuildCompleteAnswersJson(), DateTime.UtcNow));
        completePut.StatusCode.Should().Be(HttpStatusCode.OK);

        var createBlocked = await SendAuthorizedAsync(
            HttpMethod.Post,
            "/api/v1/checklists/current/share",
            tokens.AccessToken,
            new GenerateChecklistShareRequestDto(Regenerate: false, AllowPartnerExport: false));
        createBlocked.StatusCode.Should().Be(HttpStatusCode.OK);
        var createdBody = await createBlocked.Content.ReadFromJsonAsync<ServiceResponse<ChecklistShareDto>>(JsonOptions);
        createdBody!.Data!.AllowPartnerExport.Should().BeFalse();

        var token = createdBody.Data.ShareToken;
        var publicBlocked = await _client.GetFromJsonAsync<ServiceResponse<SharedChecklistPublicDto>>(
            $"/api/v1/shared-checklists/{token}",
            JsonOptions);
        publicBlocked!.Data!.AllowPartnerExport.Should().BeFalse();

        var toggleAllowed = await SendAuthorizedAsync(
            HttpMethod.Post,
            "/api/v1/checklists/current/share",
            tokens.AccessToken,
            new GenerateChecklistShareRequestDto(Regenerate: false, AllowPartnerExport: true));
        toggleAllowed.StatusCode.Should().Be(HttpStatusCode.OK);
        var toggledBody = await toggleAllowed.Content.ReadFromJsonAsync<ServiceResponse<ChecklistShareDto>>(JsonOptions);
        toggledBody!.Data!.ShareToken.Should().Be(token);
        toggledBody.Data.AllowPartnerExport.Should().BeTrue();
        toggledBody.MessageKey.Should().Be(ChecklistMessageKeys.ChecklistSharePartnerExportAllowed);

        var publicAllowed = await _client.GetFromJsonAsync<ServiceResponse<SharedChecklistPublicDto>>(
            $"/api/v1/shared-checklists/{token}",
            JsonOptions);
        publicAllowed!.Data!.AllowPartnerExport.Should().BeTrue();
    }

    private static UpsertUserKinkProfileRequestDto CreateProfileRequest(
        string displayName,
        IReadOnlyList<string> roles,
        bool includeProfileInShareByDefault = false) =>
        new(
            displayName,
            roles,
            ProfilePainToleranceType.Medium,
            ProfileExperienceLevelType.Years0To3,
            null,
            ProfileExperienceLevelType.Custom,
            4,
            [new ProfileRelationshipType { Kind = ProfileRelationshipTypeKindType.Monogamy }],
            [new ProfileLocation { Kind = ProfileLocationKindType.Private }],
            [new ProfileInterestCategory { Kind = ProfileInterestCategoryKindType.Bondage }],
            includeProfileInShareByDefault);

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
        object? payload = null)
    {
        using var request = new HttpRequestMessage(method, uri);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        if (payload is not null)
        {
            request.Content = JsonContent.Create(payload, options: JsonOptions);
        }

        return await _client.SendAsync(request);
    }
}
