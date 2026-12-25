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
public sealed class SharedChecklistCacheResilienceIntegrationTests
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    [Test]
    public async Task AllShareRoutes_WhenRedisL2AlwaysTimesOut_ShouldCompleteWithout500()
    {
        // Cenário: BE-T21 / CRC-23 — Redis L2 indisponível (lança TimeoutException em todas as operações).
        // Objetivo: PUT, POST, GET público, PATCH e DELETE concluem sem 500, preservando expiresAtUtc e 404 pós-revoke.
        var cacheKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        var cacheStub = new OfflineRedisCacheService();

        using var factory = new CustomWebApplicationFactory(
            configureSettings: settings =>
            {
                settings["ChecklistSharing:MultiTierCache:Enabled"] = "true";
                settings["ChecklistSharing:MultiTierCache:Protection:CryptographyKey"] = cacheKey;
                settings["ChecklistSharing:MultiTierCache:L1Memory:Enabled"] = "true";
                settings["ChecklistSharing:MultiTierCache:L1Memory:ExpirationSeconds"] = "300";
                settings["ChecklistSharing:MultiTierCache:L2Distributed:Enabled"] = "true";
                settings["ChecklistSharing:MultiTierCache:L2Distributed:Provider"] = "Redis";
                settings["ChecklistSharing:MultiTierCache:L2Distributed:ExpirationSeconds"] = "3600";
                settings["CacheConfig:ProviderOptions:Redis:ConnectionString"] = "rediss://default:fake@offline.local:6379";
            },
            configureExtraServices: services =>
            {
                services.RemoveAll<ICacheService>();
                services.AddSingleton<ICacheService>(cacheStub);
            });

        using var client = factory.CreateClient();
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var login = $"res_{suffix}";
        var email = $"res_{suffix}@example.com";
        const string password = "Str0ng!Password1";

        await AuthFlowTestHelper.RegisterAndActivateAsync(client, factory, login, email, password);
        var loginRes = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginDto { LoginOrEmail = login, Password = password });
        loginRes.StatusCode.Should().Be(HttpStatusCode.OK);
        var accessToken = (await loginRes.Content.ReadFromJsonAsync<ServiceResponse<LoginResponseDto>>(JsonOptions))!.Data!.AccessToken;

        var putRes = await SendAuthorizedAsync(
            client,
            HttpMethod.Put,
            "/api/v1/checklists/current",
            accessToken,
            new UpsertUserKinkChecklistRequestDto("1.0.0", "pt-BR", BuildCompleteAnswersJson(factory), DateTime.UtcNow));
        putRes.StatusCode.Should().Be(HttpStatusCode.OK);

        var postRes = await SendAuthorizedAsync(
            client,
            HttpMethod.Post,
            "/api/v1/checklists/current/share",
            accessToken,
            new GenerateChecklistShareRequestDto(ExpiresPreset: "30"));
        postRes.StatusCode.Should().Be(HttpStatusCode.OK);
        var createdShare = (await postRes.Content.ReadFromJsonAsync<ServiceResponse<ChecklistShareDto>>(JsonOptions))!.Data!;

        // 1º GET público popula L1 (L2 falha silenciosamente) e 2º GET responde de L1 com expiresAtUtc preservado.
        var getPublic1 = await client.GetAsync($"/api/v1/shared-checklists/{createdShare.ShareToken}");
        getPublic1.StatusCode.Should().Be(HttpStatusCode.OK);
        var public1Body = (await getPublic1.Content.ReadFromJsonAsync<ServiceResponse<SharedChecklistPublicDto>>(JsonOptions))!.Data!;

        var getPublic2 = await client.GetAsync($"/api/v1/shared-checklists/{createdShare.ShareToken}");
        getPublic2.StatusCode.Should().Be(HttpStatusCode.OK);

        var patchRes = await SendAuthorizedAsync(
            client,
            HttpMethod.Patch,
            "/api/v1/checklists/current/share",
            accessToken,
            new UpdateChecklistShareMetadataRequestDto(ExpiresPreset: "60"));
        patchRes.StatusCode.Should().Be(HttpStatusCode.OK);

        var deleteRes = await SendAuthorizedAsync(
            client,
            HttpMethod.Delete,
            "/api/v1/checklists/current/share",
            accessToken);
        deleteRes.StatusCode.Should().Be(HttpStatusCode.OK);

        var getAfterRevoke = await client.GetAsync($"/api/v1/shared-checklists/{createdShare.ShareToken}");

        using (Assert.EnterMultipleScope())
        {
            public1Body.ExpiresAtUtc.Should().NotBeNull();
            public1Body.ExpiresAtUtc!.Value.Should().BeCloseTo(createdShare.ExpiresAtUtc!.Value, TimeSpan.FromSeconds(2));
            getAfterRevoke.StatusCode.Should().Be(HttpStatusCode.NotFound);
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

    private sealed class OfflineRedisCacheService : ICacheService
    {
        private readonly ConcurrentDictionary<string, object> _memory = new(StringComparer.Ordinal);

        public void SetProvider(ECacheProvider provider) { }
        public ECacheProvider GetCurrentProvider() => ECacheProvider.Memory;
        public Task<T?> GetAsync<T>(string key) => GetAsync<T>(key, ECacheProvider.Memory);
        public Task<(bool Found, T? Value)> TryGetAsync<T>(string key) => TryGetAsync<T>(key, ECacheProvider.Memory);
        public Task SetAsync<T>(string key, T value, CacheEntryOptions? options = null) => SetAsync(key, value, options, ECacheProvider.Memory);
        public Task<bool> RemoveAsync(string key) => RemoveAsync(key, ECacheProvider.Memory);
        public Task<bool> ExistsAsync(string key) => ExistsAsync(key, ECacheProvider.Memory);
        public Task<bool> ExistsAsync(string key, ECacheProvider provider) => Task.FromResult(provider == ECacheProvider.Memory && _memory.ContainsKey(key));
        public Task<T> GetOrSetAsync<T>(string key, Func<Task<T>> factory, CacheEntryOptions? options = null) => throw new NotSupportedException();
        public Task<T> GetOrSetAsync<T>(string key, Func<Task<T>> factory, CacheEntryOptions? options, ECacheProvider provider) => throw new NotSupportedException();
        public Task<T> GetOrSetAsync<T>(string key, Func<Task<T>> factory, ECacheProvider provider) => throw new NotSupportedException();

        public async Task<T?> GetAsync<T>(string key, ECacheProvider provider) => (await TryGetAsync<T>(key, provider)).Value;

        public Task<(bool Found, T? Value)> TryGetAsync<T>(string key, ECacheProvider provider)
        {
            if (provider == ECacheProvider.Redis)
            {
                throw new TimeoutException("Simulated Redis L2 timeout.");
            }

            return Task.FromResult(_memory.TryGetValue(key, out var val) && val is T typed ? (true, typed) : (false, default));
        }

        public Task SetAsync<T>(string key, T value, CacheEntryOptions? options, ECacheProvider provider)
        {
            if (provider == ECacheProvider.Redis)
            {
                throw new TimeoutException("Simulated Redis L2 timeout.");
            }

            _memory[key] = value!;
            return Task.CompletedTask;
        }

        public Task SetAsync<T>(string key, T value, ECacheProvider provider) => SetAsync(key, value, null, provider);

        public Task<bool> RemoveAsync(string key, ECacheProvider provider)
        {
            if (provider == ECacheProvider.Redis)
            {
                throw new TimeoutException("Simulated Redis L2 timeout.");
            }

            return Task.FromResult(_memory.TryRemove(key, out _));
        }
    }
}
