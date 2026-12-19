using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;

namespace KinkConsentManager.Core.Infrastructure.Repositories;

/// <summary>
/// Serializa, por usuário, a gravação do aceite dos Termos e a exclusão da conta: transação curta com bloqueio da linha do
/// usuário (<c>SELECT ... FOR UPDATE</c> no PostgreSQL), dentro da execution strategy (compatível com <c>EnableRetryOnFailure</c>).
/// Em provedores não relacionais (InMemory dos testes) executa o trabalho direto, sem transação nem bloqueio.
/// </summary>
internal static class UserKinkRowLock
{
    internal static async Task<T> RunAsync<T>(
        KinkConsentManagerDbContext context,
        long userKinkId,
        Func<CancellationToken, Task<T>> work,
        CancellationToken cancellationToken)
    {
        if (!context.Database.IsRelational())
        {
            return await work(cancellationToken);
        }

        if (context.Database.CurrentTransaction is not null)
        {
            // Transação do chamador (dona dele): só bloqueia a linha e executa; a estratégia não aceita transação externa.
            await LockAsync(context, userKinkId, cancellationToken);
            return await work(cancellationToken);
        }

        var strategy = context.Database.CreateExecutionStrategy();
        var attempt = 0;
        return await strategy.ExecuteAsync(
            async token =>
            {
                if (attempt++ > 0)
                {
                    // Nova tentativa após falha transitória: descarta o estado rastreado da tentativa anterior.
                    context.ChangeTracker.Clear();
                }

                await using var transaction = await context.Database.BeginTransactionAsync(token);
                await LockAsync(context, userKinkId, token);
                var result = await work(token);
                await transaction.CommitAsync(token);
                return result;
            },
            cancellationToken);
    }

    private static async Task LockAsync(KinkConsentManagerDbContext context, long userKinkId, CancellationToken cancellationToken)
    {
        if (!context.Database.IsNpgsql())
        {
            return;
        }

        var entityType = context.Model.FindEntityType(typeof(UserKink))
            ?? throw new InvalidOperationException("UserKink entity type not found in the model.");
        var table = entityType.GetTableName()!;
        var schema = entityType.GetSchema();
        var column = entityType.FindProperty(nameof(UserKink.Id))!
            .GetColumnName(StoreObjectIdentifier.Table(table, schema));

        var sql = BuildLockSql(schema, table, column!);
#pragma warning disable EF1002 // Apenas identificadores do metadado do modelo (citados); o valor do Id segue como parâmetro.
        await context.Database.ExecuteSqlRawAsync(sql, [userKinkId], cancellationToken);
#pragma warning restore EF1002
    }

    /// <summary>Monta o <c>SELECT ... FOR UPDATE</c>; identificadores vêm do modelo do EF (nunca de entrada externa) e são citados.</summary>
    private static string BuildLockSql(string? schema, string table, string column)
    {
        var qualifiedTable = schema is null ? Quote(table) : string.Concat(Quote(schema), ".", Quote(table));
        return string.Concat("SELECT 1 FROM ", qualifiedTable, " WHERE ", Quote(column), " = {0} FOR UPDATE");
    }

    private static string Quote(string identifier) => "\"" + identifier.Replace("\"", "\"\"", StringComparison.Ordinal) + "\"";
}
