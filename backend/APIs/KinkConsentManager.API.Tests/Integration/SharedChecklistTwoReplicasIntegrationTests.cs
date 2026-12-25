using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Serialization;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.API.Tests.Integration;

[TestFixture]
public sealed class SharedChecklistTwoReplicasIntegrationTests
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    [Test]
    public async Task TwoReplicasSharingRedisL2_ShouldPromoteOnReplicaBAndRespectRevocationWindow()
    {
        // Cenário: BE-T24 / CRC-38 — Duas réplicas (A e B) com L1 isolado, mesmo L2 Redis e mesmo banco.
        // Objetivo:
        //   1. Réplica A cria link e popula L1_A e L2.
        //   2. Réplica B lê do L2 (hit) e promove para L1_B.
        //   3. Revogação na Réplica A responde 404 na hora em A.
        //   4. Réplica B ainda serve via L1_B (janela aceita de até 5 min — D12).
        //   5. Após L1_B expirar, Réplica B responde 404 (sem entrada em L1_B nem L2).
        var sharedDbName = $"TwoReplicasDb-{Guid.NewGuid():N}";
        var sharedCacheKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        var sharedPepperKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        var sharedKekKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        var sharedL2 = new ConcurrentDictionary<string, object>(StringComparer.Ordinal);
        var replicaACache = new ReplicaCacheService(sharedL2);
        var replicaBCache = new ReplicaCacheService(sharedL2);

        void ConfigureReplicaSettings(Dictionary<string, string?> settings)
        {
            settings["KcmCrypto:Pepper:Keys:1"] = sharedPepperKey;
            settings["KcmCrypto:Kek:Keys:1"] = sharedKekKey;
            settings["ChecklistSharing:MultiTierCache:Enabled"] = "true";
            settings["ChecklistSharing:MultiTierCache:Protection:CryptographyKey"] = sharedCacheKey;
            settings["ChecklistSharing:MultiTierCache:L1Memory:Enabled"] = "true";
            settings["ChecklistSharing:MultiTierCache:L1Memory:ExpirationSeconds"] = "300";
            settings["ChecklistSharing:MultiTierCache:L2Distributed:Enabled"] = "true";
            settings["ChecklistSharing:MultiTierCache:L2Distributed:Provider"] = "Redis";
            settings["ChecklistSharing:MultiTierCache:L2Distributed:ExpirationSeconds"] = "3600";
            settings["CacheConfig:ProviderOptions:Redis:ConnectionString"] = "rediss://default:fake@shared-l2.local:6379";
        }

        using var replicaA = new CustomWebApplicationFactory(
            sharedDatabaseName: sharedDbName,
            configureSettings: ConfigureReplicaSettings,
            configureExtraServices: s =>
            {
                s.RemoveAll<ICacheService>();
                s.AddSingleton<ICacheService>(replicaACache);
            });
        using var clientA = replicaA.CreateClient();

        using var replicaB = new CustomWebApplicationFactory(
            sharedDatabaseName: sharedDbName,
            configureSettings: ConfigureReplicaSettings,
            configureExtraServices: s =>
            {
                s.RemoveAll<ICacheService>();
                s.AddSingleton<ICacheService>(replicaBCache);
            });
        using var clientB = replicaB.CreateClient();

        var suffix = Guid.NewGuid().ToString("N")[..8];
        var login = $"rep_{suffix}";
        var email = $"rep_{suffix}@example.com";
        const string password = "Str0ng!Password1";

        await AuthFlowTestHelper.RegisterAndActivateAsync(clientA, replicaA, login, email, password);
        var loginRes = await clientA.PostAsJsonAsync("/api/v1/auth/login", new LoginDto { LoginOrEmail = login, Password = password });
        loginRes.StatusCode.Should().Be(HttpStatusCode.OK);
        var accessToken = (await loginRes.Content.ReadFromJsonAsync<ServiceResponse<LoginResponseDto>>(JsonOptions))!.Data!.AccessToken;

        var putRes = await SendAuthorizedAsync(
            clientA,
            HttpMethod.Put,
            "/api/v1/checklists/current",
            accessToken,
            new UpsertUserKinkChecklistRequestDto("1.0.0", "pt-BR", BuildCompleteAnswersJson(replicaA), DateTime.UtcNow));
        putRes.StatusCode.Should().Be(HttpStatusCode.OK);

        var shareRes = await SendAuthorizedAsync(
            clientA,
            HttpMethod.Post,
            "/api/v1/checklists/current/share",
            accessToken,
            new GenerateChecklistShareRequestDto(ExpiresPreset: "30"));
        shareRes.StatusCode.Should().Be(HttpStatusCode.OK);
        var token = (await shareRes.Content.ReadFromJsonAsync<ServiceResponse<ChecklistShareDto>>(JsonOptions))!.Data!.ShareToken;

        // 1. A lê do banco -> popula L1_A e L2.
        (await clientA.GetAsync($"/api/v1/shared-checklists/{token}")).StatusCode.Should().Be(HttpStatusCode.OK);
        // 2. B lê do L2 compartilhado e promove para L1_B.
        var bFirstRead = await clientB.GetAsync($"/api/v1/shared-checklists/{token}");
        bFirstRead.StatusCode.Should().Be(HttpStatusCode.OK);
        replicaBCache.L2Hits.Should().Be(1);
        replicaBCache.LocalL1Count.Should().Be(1);

        // 3. Revoga em A -> limpa L1_A e L2 compartilhado.
        (await SendAuthorizedAsync(clientA, HttpMethod.Delete, "/api/v1/checklists/current/share", accessToken))
            .StatusCode.Should().Be(HttpStatusCode.OK);

        var aAfterRevoke = await clientA.GetAsync($"/api/v1/shared-checklists/{token}");
        var bWhileL1Warm = await clientB.GetAsync($"/api/v1/shared-checklists/{token}");

        // 4. Expira L1_B (5 min) -> B agora consulta L2 (vazio) e banco (revogado) -> 404.
        replicaBCache.ClearLocalL1();
        var bAfterL1Expired = await clientB.GetAsync($"/api/v1/shared-checklists/{token}");

        using (Assert.EnterMultipleScope())
        {
            aAfterRevoke.StatusCode.Should().Be(HttpStatusCode.NotFound);
            bWhileL1Warm.StatusCode.Should().Be(HttpStatusCode.OK);
            bAfterL1Expired.StatusCode.Should().Be(HttpStatusCode.NotFound);
        }
    }

    private static string BuildCompleteAnswersJson(CustomWebApplicationFactory factory)
    {
        using var scope = factory.Services.CreateScope();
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
                ChecklistQuestionType.RestrictedText => new { customText = "Safe" },
                _ => new { primaryScale = "not_applicable" }
            };
        }

        return JsonSerializer.Serialize(map);
    }

    private static async Task<HttpResponseMessage> SendAuthorizedAsync(
        HttpClient client,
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

        return await client.SendAsync(request);
    }

    private sealed class ReplicaCacheService(ConcurrentDictionary<string, object> sharedL2) : ICacheService
    {
        private readonly ConcurrentDictionary<string, object> _localL1 = new(StringComparer.Ordinal);
        private int _l2Hits;

        public int L2Hits => _l2Hits;
        public int LocalL1Count => _localL1.Count;
        public void ClearLocalL1() => _localL1.Clear();

        public void SetProvider(ECacheProvider provider) { }
        public ECacheProvider GetCurrentProvider() => ECacheProvider.Memory;
        public Task<T?> GetAsync<T>(string key) => GetAsync<T>(key, ECacheProvider.Memory);
        public Task<(bool Found, T? Value)> TryGetAsync<T>(string key) => TryGetAsync<T>(key, ECacheProvider.Memory);
        public Task SetAsync<T>(string key, T value, CacheEntryOptions? options = null) => SetAsync(key, value, options, ECacheProvider.Memory);
        public Task<bool> RemoveAsync(string key) => RemoveAsync(key, ECacheProvider.Memory);
        public Task<bool> ExistsAsync(string key) => ExistsAsync(key, ECacheProvider.Memory);
        public Task<T> GetOrSetAsync<T>(string key, Func<Task<T>> factory, CacheEntryOptions? options = null) => throw new NotSupportedException();
        public Task<T> GetOrSetAsync<T>(string key, Func<Task<T>> factory, CacheEntryOptions? options, ECacheProvider provider) => throw new NotSupportedException();
        public Task<T> GetOrSetAsync<T>(string key, Func<Task<T>> factory, ECacheProvider provider) => throw new NotSupportedException();

        public Task<bool> ExistsAsync(string key, ECacheProvider provider) =>
            Task.FromResult(GetStore(provider).ContainsKey(key));

        public async Task<T?> GetAsync<T>(string key, ECacheProvider provider) =>
            (await TryGetAsync<T>(key, provider)).Value;

        public Task<(bool Found, T? Value)> TryGetAsync<T>(string key, ECacheProvider provider)
        {
            if (GetStore(provider).TryGetValue(key, out var val) && val is T typed)
            {
                if (provider == ECacheProvider.Redis)
                {
                    Interlocked.Increment(ref _l2Hits);
                }

                return Task.FromResult<(bool, T?)>((true, typed));
            }

            return Task.FromResult<(bool, T?)>((false, default));
        }

        public Task SetAsync<T>(string key, T value, CacheEntryOptions? options, ECacheProvider provider)
        {
            GetStore(provider)[key] = value!;
            return Task.CompletedTask;
        }

        public Task SetAsync<T>(string key, T value, ECacheProvider provider) => SetAsync(key, value, null, provider);

        public Task<bool> RemoveAsync(string key, ECacheProvider provider) =>
            Task.FromResult(GetStore(provider).TryRemove(key, out _));

        private ConcurrentDictionary<string, object> GetStore(ECacheProvider provider) =>
            provider == ECacheProvider.Redis ? sharedL2 : _localL1;
    }
}
