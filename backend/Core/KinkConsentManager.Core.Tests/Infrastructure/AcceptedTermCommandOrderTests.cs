#pragma warning disable EF1001 // Usa serviços internos do EF Core de propósito: só para provar a ordem dos comandos sem abrir conexão.
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking.Internal;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Update;
using NUnit.Framework;

namespace KinkConsentManager.Core.Tests.Infrastructure;

/// <summary>
/// Prova (sem banco) que, no provedor PostgreSQL, o EF ordena o UPDATE que solta a linha antiga antes do INSERT da nova no mesmo
/// SaveChanges. Isso é necessário por causa do índice único IX_UserKinkAcceptedTerms_UserKinkId.
/// </summary>
[TestFixture]
public sealed class AcceptedTermCommandOrderTests
{
    [Test]
    public void SupersedingAcceptance_ShouldOrderTheReleaseUpdateBeforeTheInsertOfTheNewRow()
    {
        // Cenário: Linha antiga solta (UserKinkId nulo) e linha nova com o mesmo UserKinkId no mesmo SaveChanges, com o modelo PostgreSQL.
        // Objetivo: Os comandos gerados trazem o UPDATE antes do INSERT, então o índice único nunca é violado no meio da gravação.
        var options = new DbContextOptionsBuilder<KinkConsentManagerDbContextPostgreSql>()
            .UseNpgsql("Host=127.0.0.1;Port=5432;Database=none;Username=none")
            .Options;
        using var db = new KinkConsentManagerDbContextPostgreSql(options);
        // O INSERT é rastreado antes do UPDATE de propósito: a ordem natural seria a inversa da necessária.
        db.Add(new UserKinkAcceptedTerm
        {
            UserKinkId = 7,
            AcceptedAtUtc = DateTime.UtcNow,
            Content = new UserKinkAcceptedTermContent { AcceptedContentCompressed = [1, 2, 3] }
        });
        var existing = new UserKinkAcceptedTerm { Id = 10, UserKinkId = 7, AcceptedAtUtc = DateTime.UtcNow };
        db.Attach(existing);
        existing.UserKinkId = null;
        existing.OriginalUserKinkId = 7;
        existing.ArchiveReason = TermsArchiveReasonType.SupersededByNewVersion;
        existing.ArchivedAtUtc = DateTime.UtcNow;
        db.ChangeTracker.DetectChanges();

        var entries = db.ChangeTracker.Entries()
            .Where(e => e.State is EntityState.Added or EntityState.Modified)
            .Select(e => (IUpdateEntry)((Microsoft.EntityFrameworkCore.Infrastructure.IInfrastructure<InternalEntityEntry>)e).Instance)
            .ToList();
        var preparer = ((IInfrastructure<IServiceProvider>)db).GetService<ICommandBatchPreparer>();
        var states = preparer.BatchCommands(entries, ((IInfrastructure<IServiceProvider>)db).GetService<IUpdateAdapterFactory>().Create())
            .SelectMany(b => b.ModificationCommands)
            .Select(c => c.EntityState)
            .ToList();

        states.Should().Equal(EntityState.Modified, EntityState.Added);
    }
}
