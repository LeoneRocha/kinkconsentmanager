using System.Data;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace KinkConsentManager.Core.Infrastructure.Migrations.Assistant;

/// <summary>
/// Lock distribuído via <c>pg_try_advisory_lock</c> quando o banco é relacional PostgreSQL,
/// e lock em processo (<see cref="SemaphoreSlim"/>) para bancos não relacionais (ex.: EF InMemory em testes).
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (C.4 lock distribuído (genérico em TContext); destino sugerido: SmartCoreHub.Core.SDK.Infrastructure.Data.Migrations.Assistant). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed class PostgreSqlAdvisoryMigrationLockProvider : IDataMigrationLockProvider
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly SemaphoreSlim _inMemoryLock = new(1, 1);

    /// <summary>Inicializa o provedor de lock.</summary>
    public PostgreSqlAdvisoryMigrationLockProvider(IServiceScopeFactory scopeFactory)
    {
        _scopeFactory = scopeFactory ?? throw new ArgumentNullException(nameof(scopeFactory));
    }

    /// <inheritdoc />
    public async Task<IAsyncDisposable?> TryAcquireAsync(
        long lockKey,
        TimeSpan timeout,
        CancellationToken cancellationToken)
    {
        var scope = _scopeFactory.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();

        if (!db.Database.IsRelational())
        {
            if (!await _inMemoryLock.WaitAsync(timeout, cancellationToken))
            {
                await scope.DisposeAsync();
                return null;
            }

            return new InMemoryLockHandle(_inMemoryLock, scope);
        }

        var connection = db.Database.GetDbConnection();
        if (connection.State != ConnectionState.Open)
        {
            await connection.OpenAsync(cancellationToken);
        }

        await using var cmd = connection.CreateCommand();
        cmd.CommandText = "SELECT pg_try_advisory_lock(@p0)";
        var param = cmd.CreateParameter();
        param.ParameterName = "@p0";
        param.Value = lockKey;
        cmd.Parameters.Add(param);

        var acquired = await cmd.ExecuteScalarAsync(cancellationToken) is true;
        if (!acquired)
        {
            await scope.DisposeAsync();
            return null;
        }

        return new PgAdvisoryLockHandle(scope, lockKey);
    }

    private sealed class InMemoryLockHandle(SemaphoreSlim semaphore, AsyncServiceScope scope) : IAsyncDisposable
    {
        public ValueTask DisposeAsync()
        {
            semaphore.Release();
            return scope.DisposeAsync();
        }
    }

    private sealed class PgAdvisoryLockHandle(AsyncServiceScope scope, long lockKey) : IAsyncDisposable
    {
        public async ValueTask DisposeAsync()
        {
            try
            {
                var db = scope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
                var connection = db.Database.GetDbConnection();
                if (connection.State == ConnectionState.Open)
                {
                    await using var cmd = connection.CreateCommand();
                    cmd.CommandText = "SELECT pg_advisory_unlock(@p0)";
                    var param = cmd.CreateParameter();
                    param.ParameterName = "@p0";
                    param.Value = lockKey;
                    cmd.Parameters.Add(param);
                    await cmd.ExecuteScalarAsync(CancellationToken.None);
                }
            }
            catch
            {
                // Ignora falhas de rede ao soltar o lock; a sessão encerrada libera o advisory lock no PostgreSQL.
            }
            finally
            {
                await scope.DisposeAsync();
            }
        }
    }
}
