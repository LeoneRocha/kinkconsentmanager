using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using NUnit.Framework;

namespace KinkConsentManager.Core.Tests.Infrastructure;

[TestFixture]
public sealed class UserKinkChecklistShareConfigurationTests
{
    [Test]
    public void AllowPartnerExport_ShouldBeRequiredWithDefaultTrueAndSentinelTrue()
    {
        // Cenário: BE-T13 — Inspecionar o modelo EF Core PostgreSQL sem abrir conexão.
        // Objetivo: Garantir que HasDefaultValue(true) tenha HasSentinel(true) para que false seja gravado explicitamente.
        var options = new DbContextOptionsBuilder<KinkConsentManagerDbContextPostgreSql>()
            .UseNpgsql("Host=127.0.0.1;Port=5432;Database=none;Username=none")
            .Options;
        using var db = new KinkConsentManagerDbContextPostgreSql(options);

        var entityType = db.Model.FindEntityType(typeof(UserKinkChecklistShare));
        var property = entityType!.FindProperty(nameof(UserKinkChecklistShare.AllowPartnerExport));

        using (Assert.EnterMultipleScope())
        {
            property.Should().NotBeNull();
            property!.IsNullable.Should().BeFalse();
            property.GetDefaultValue().Should().Be(true);
            property.Sentinel.Should().Be(true);
        }
    }
}
