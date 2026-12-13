using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.API.Tests.Integration;

/// <summary>
/// Smoke real no Supabase: aplica/valida índice, dispara POST /api/v1/auth/refresh e confirma purge fire-and-forget.
/// </summary>
[TestFixture]
[Explicit("Executa teste smoke real no Supabase PostgreSQL")]
[Category("Smoke")]
public sealed class RefreshTokenCleanupSupabaseSmokeTests
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    private WebApplicationFactory<Program> _factory = null!;
    private HttpClient _client = null!;

    [OneTimeSetUp]
    public void OneTimeSetUp()
    {
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
            builder.ConfigureAppConfiguration((_, config) =>
            {
                config.AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["RefreshTokenCleanup:Enabled"] = "true",
                    ["RefreshTokenCleanup:RetentionDays"] = "7",
                    ["RefreshTokenCleanup:MinIntervalMinutes"] = "0",
                    ["RefreshTokenCleanup:HostedService:Enabled"] = "false"
                });
            });
        });

        _client = _factory.CreateClient();
    }

    [OneTimeTearDown]
    public void OneTimeTearDown()
    {
        _client.Dispose();
        _factory.Dispose();
    }

    [Test]
    public async Task Smoke_RefreshToken_AgainstSupabase_ShouldRotateAndPurgeEligibleExpiredTokens()
    {
        await using (var indexScope = _factory.Services.CreateAsyncScope())
        {
            var dbIndex = indexScope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
            var indexExists = await dbIndex.Database.SqlQueryRaw<string>(
                    """
                    SELECT indexname AS "Value"
                    FROM pg_indexes
                    WHERE schemaname = 'kink_consent'
                      AND tablename = 'UserKinkRefreshTokens'
                      AND indexname = 'IX_UserKinkRefreshTokens_ExpiresAtUtc'
                    """)
                .AnyAsync();
            indexExists.Should().BeTrue(
                "Migration AddUserKinkRefreshTokenExpiresAtIndex deve estar aplicada no Supabase.");
        }

        var suffix = Guid.NewGuid().ToString("N")[..8];
        var login = $"smoke_{suffix}";
        var email = $"smoke_{suffix}@example.com";
        const string password = "Str0ng!Password1";

        var registerResponse = await _client.PostAsJsonAsync(
            "/api/v1/auth/register",
            new RegisterUserKinkRequestDto(login, email, password, password, AcceptTerms: true));
        registerResponse.StatusCode.Should().Be(HttpStatusCode.Created);

        // O cadastro cria conta inativa e o e-mail de ativação não é capturável neste smoke real:
        // ativa diretamente no banco para exercitar login/refresh.
        await using (var activationScope = _factory.Services.CreateAsyncScope())
        {
            var activationDb = activationScope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
            var pendingUser = await activationDb.UserKinks.SingleAsync(u => u.Login == login);
            pendingUser.Activate();
            pendingUser.ActivationTokenHash = null;
            pendingUser.ActivationTokenExpiresAtUtc = null;
            await activationDb.SaveChangesAsync();
        }

        var loginResponse = await _client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new LoginDto { LoginOrEmail = login, Password = password });
        loginResponse.StatusCode.Should().Be(HttpStatusCode.OK);

        var loginResult = await loginResponse.Content.ReadFromJsonAsync<ServiceResponse<LoginResponseDto>>(JsonOptions);
        loginResult.Should().NotBeNull();
        loginResult!.Data.Should().NotBeNull();
        var (validRawToken1, _) = AuthFlowTestHelper.ExtractRefreshCookie(loginResponse);
        validRawToken1.Should().NotBeNullOrWhiteSpace();
        var userKinkId = loginResult.Data!.User.Id;

        await using (var scope1 = _factory.Services.CreateAsyncScope())
        {
            var db = scope1.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();

            var rawHashA = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes($"dummy_expired_10d_{suffix}")))
                .ToLowerInvariant();
            var rawHashB = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes($"dummy_expired_3d_{suffix}")))
                .ToLowerInvariant();

            var utcNow = DateTime.UtcNow;
            var tokenA = new UserKinkRefreshToken
            {
                UserKinkId = userKinkId,
                TokenHash = rawHashA,
                ExpiresAtUtc = utcNow.AddDays(-10),
                CreatedByIp = "127.0.0.1",
                CreatedAt = utcNow.AddDays(-17),
                UpdatedAt = utcNow.AddDays(-17),
                IsActive = false
            };

            var tokenB = new UserKinkRefreshToken
            {
                UserKinkId = userKinkId,
                TokenHash = rawHashB,
                ExpiresAtUtc = utcNow.AddDays(-3),
                CreatedByIp = "127.0.0.1",
                CreatedAt = utcNow.AddDays(-10),
                UpdatedAt = utcNow.AddDays(-10),
                IsActive = false
            };

            db.UserKinkRefreshTokens.AddRange(tokenA, tokenB);
            await db.SaveChangesAsync();
        }

        long tokenAId;
        long tokenBId;
        await using (var idScope = _factory.Services.CreateAsyncScope())
        {
            var dbIds = idScope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
            tokenAId = await dbIds.UserKinkRefreshTokens
                .Where(t => t.UserKinkId == userKinkId && t.ExpiresAtUtc < DateTime.UtcNow.AddDays(-9))
                .Select(t => t.Id)
                .SingleAsync();
            tokenBId = await dbIds.UserKinkRefreshTokens
                .Where(t => t.UserKinkId == userKinkId && t.ExpiresAtUtc > DateTime.UtcNow.AddDays(-4)
                                                        && t.ExpiresAtUtc < DateTime.UtcNow.AddDays(-2))
                .Select(t => t.Id)
                .SingleAsync();
        }

        var refreshResponse = await AuthFlowTestHelper.PostWithRefreshCookieAsync<object>(
            _client,
            "/api/v1/auth/refresh",
            validRawToken1);

        refreshResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var refreshResult = await refreshResponse.Content.ReadFromJsonAsync<ServiceResponse<LoginResponseDto>>(JsonOptions);
        refreshResult.Should().NotBeNull();
        refreshResult!.Success.Should().BeTrue();
        refreshResult.Data.Should().NotBeNull();
        var (rotatedCookie, _) = AuthFlowTestHelper.ExtractRefreshCookie(refreshResponse);
        rotatedCookie.Should().NotBeNullOrWhiteSpace();
        rotatedCookie.Should().NotBe(validRawToken1);

        // Aguarda o fire-and-forget do purge
        UserKinkRefreshToken? tokenACheck = null;
        UserKinkRefreshToken? tokenBCheck = null;
        for (var attempt = 0; attempt < 20; attempt++)
        {
            await Task.Delay(250);
            await using var scopeCheck = _factory.Services.CreateAsyncScope();
            var dbCheck = scopeCheck.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
            tokenACheck = await dbCheck.UserKinkRefreshTokens.AsNoTracking()
                .FirstOrDefaultAsync(t => t.Id == tokenAId);
            tokenBCheck = await dbCheck.UserKinkRefreshTokens.AsNoTracking()
                .FirstOrDefaultAsync(t => t.Id == tokenBId);

            if (tokenACheck is null)
            {
                break;
            }
        }

        tokenACheck.Should().BeNull("Token A expirado há mais de 7 dias deve sofrer hard delete.");
        tokenBCheck.Should().NotBeNull("Token B expirado dentro da retenção de 7 dias deve ser preservado.");

        await using var cleanupScope = _factory.Services.CreateAsyncScope();
        var dbCleanup = cleanupScope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
        var userToRemove = await dbCleanup.UserKinks
            .Include(u => u.RefreshTokens)
            .FirstOrDefaultAsync(u => u.Id == userKinkId);
        if (userToRemove is not null)
        {
            dbCleanup.UserKinks.Remove(userToRemove);
            await dbCleanup.SaveChangesAsync();
        }
    }
}
