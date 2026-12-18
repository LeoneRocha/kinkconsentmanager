using KinkConsentManager.Core.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KinkConsentManager.Core.Infrastructure.Data.Configurations;

/// <summary>
/// Configuração Fluent API de <see cref="UserKinkAcceptedTermArchive"/> no schema <c>kink_consent</c>.
/// Propositalmente sem FK para <see cref="UserKink"/>: o registro deve sobreviver à exclusão da conta.
/// </summary>
public sealed class UserKinkAcceptedTermArchiveConfiguration : IEntityTypeConfiguration<UserKinkAcceptedTermArchive>
{
    /// <summary>
    /// Configura tabela, colunas e índices (único contra duplicidade e de busca por login e conta original).
    /// </summary>
    /// <param name="entity">Construtor de metadados da entidade.</param>
    public void Configure(EntityTypeBuilder<UserKinkAcceptedTermArchive> entity)
    {
        entity.ToTable("UserKinkAcceptedTermArchives");
        entity.HasKey(t => t.Id);
        entity.Property(t => t.Id).ValueGeneratedOnAdd();

        entity.Property(t => t.OriginalUserKinkId).IsRequired();
        entity.Property(t => t.OriginalAcceptedTermId).IsRequired();
        entity.Property(t => t.ConsentType).HasConversion<short>().IsRequired();
        entity.Property(t => t.ConsentVersion).HasConversion<short>().IsRequired();
        entity.Property(t => t.AcceptedAtUtc).IsRequired();
        entity.Property(t => t.AcceptedIp).IsRequired(false).HasMaxLength(64);
        entity.Property(t => t.Source).HasConversion<short>().IsRequired();
        entity.Property(t => t.LoginSnapshot).IsRequired(false).HasMaxLength(100);
        entity.Property(t => t.TermsPublishedAtUtc).IsRequired(false);
        entity.Property(t => t.TermsLanguage).IsRequired(false).HasMaxLength(16);
        entity.Property(t => t.TermsContentSha256).IsRequired(false).HasMaxLength(64);
        entity.Property(t => t.ArchiveReason).HasConversion<short>().IsRequired();
        entity.Property(t => t.ArchivedAtUtc).IsRequired();
        entity.Property(t => t.AccountDeletedAtUtc).IsRequired(false);
        entity.Property(t => t.CreatedAt).IsRequired();
        entity.Property(t => t.UpdatedAt).IsRequired();
        entity.Property(t => t.IsActive).IsRequired().HasDefaultValue(true);

        entity.HasIndex(t => new { t.OriginalUserKinkId, t.ConsentVersion, t.AcceptedAtUtc })
            .IsUnique()
            .HasDatabaseName("UX_UserKinkAcceptedTermArchives_Account_Version_AcceptedAt");

        entity.HasIndex(t => t.LoginSnapshot)
            .HasDatabaseName("IX_UserKinkAcceptedTermArchives_LoginSnapshot");

        entity.HasIndex(t => t.OriginalUserKinkId)
            .HasDatabaseName("IX_UserKinkAcceptedTermArchives_OriginalUserKinkId");
    }
}
