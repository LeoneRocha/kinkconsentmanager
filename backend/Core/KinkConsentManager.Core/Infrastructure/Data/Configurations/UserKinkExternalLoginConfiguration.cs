using KinkConsentManager.Core.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KinkConsentManager.Core.Infrastructure.Data.Configurations;

/// <summary>
/// Configuração Fluent API da entidade <see cref="UserKinkExternalLogin"/> para o schema <c>kink_consent</c>.
/// </summary>
public sealed class UserKinkExternalLoginConfiguration : IEntityTypeConfiguration<UserKinkExternalLogin>
{
    /// <summary>
    /// Configura tabela, colunas, índices únicos e relacionamento com <see cref="UserKink"/>.
    /// </summary>
    /// <param name="entity">Construtor de metadados da entidade <see cref="UserKinkExternalLogin"/>.</param>
    public void Configure(EntityTypeBuilder<UserKinkExternalLogin> entity)
    {
        entity.ToTable("UserKinkExternalLogins", table =>
            table.HasCheckConstraint("CK_UserKinkExternalLogins_Provider", "\"Provider\" > 0"));
        entity.HasKey(l => l.Id);
        entity.Property(l => l.Id).ValueGeneratedOnAdd();

        entity.Property(l => l.Provider).HasConversion<short>().IsRequired();
        entity.Property(l => l.ProviderSubject).IsRequired(false).HasMaxLength(255);
        entity.Property(l => l.ProviderSubjectHash).IsRequired(false).HasMaxLength(64);
        entity.Property(l => l.ProviderSubjectHashVersion).IsRequired(false);
        entity.Property(l => l.MigrationStatus).IsRequired().HasDefaultValue((short)0);
        entity.Property(l => l.LinkedAtUtc).IsRequired();
        entity.Property(l => l.LastUsedAtUtc).IsRequired(false);
        entity.Property(l => l.CreatedAt).IsRequired();
        entity.Property(l => l.UpdatedAt).IsRequired();
        entity.Property(l => l.IsActive).IsRequired().HasDefaultValue(true);

        // Uma identidade externa pertence a no máximo uma conta; cada conta tem no máximo um vínculo por provedor.
        entity.HasIndex(l => new { l.Provider, l.ProviderSubject })
            .IsUnique()
            .HasDatabaseName("IX_UserKinkExternalLogins_Provider_ProviderSubject");
        // Onda 1: unicidade pelo hash com pepper (filtrado: linhas legadas ainda sem hash não colidem).
        entity.HasIndex(l => new { l.Provider, l.ProviderSubjectHash })
            .IsUnique()
            .HasFilter("\"ProviderSubjectHash\" IS NOT NULL")
            .HasDatabaseName("IX_UserKinkExternalLogins_Provider_ProviderSubjectHash");
        entity.HasIndex(l => new { l.UserKinkId, l.Provider })
            .IsUnique()
            .HasDatabaseName("IX_UserKinkExternalLogins_UserKinkId_Provider");

        entity.HasOne(l => l.UserKink)
            .WithMany(u => u.ExternalLogins)
            .HasForeignKey(l => l.UserKinkId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
