using KinkConsentManager.Core.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KinkConsentManager.Core.Infrastructure.Data.Configurations;

/// <summary>
/// Configuração Fluent API da entidade <see cref="UserKinkAcceptedTerm"/> para o schema <c>kink_consent</c>.
/// </summary>
public sealed class UserKinkAcceptedTermConfiguration : IEntityTypeConfiguration<UserKinkAcceptedTerm>
{
    /// <summary>
    /// Configura tabela, colunas de auditoria LGPD, índice único 0..1 e relacionamento com <see cref="UserKink"/>.
    /// </summary>
    /// <param name="entity">Construtor de metadados da entidade <see cref="UserKinkAcceptedTerm"/>.</param>
    public void Configure(EntityTypeBuilder<UserKinkAcceptedTerm> entity)
    {
        entity.ToTable("UserKinkAcceptedTerms");
        entity.HasKey(t => t.Id);
        entity.Property(t => t.Id).ValueGeneratedOnAdd();

        entity.Property(t => t.UserKinkId).IsRequired();
        entity.Property(t => t.ConsentType).HasConversion<short>().IsRequired();
        entity.Property(t => t.ConsentVersion).HasConversion<short>().IsRequired();
        entity.Property(t => t.Accepted).IsRequired();
        entity.Property(t => t.AcceptedAtUtc).IsRequired();
        entity.Property(t => t.AcceptedIp).IsRequired(false).HasMaxLength(64);
        entity.Property(t => t.Source).HasConversion<short>().IsRequired();
        entity.Property(t => t.LoginSnapshot).IsRequired(false).HasMaxLength(100);
        entity.Property(t => t.TermsLanguage).IsRequired(false).HasMaxLength(16);
        entity.Property(t => t.TermsContentSha256).IsRequired(false).HasMaxLength(64);
        entity.Property(t => t.TermsPublishedAtUtc).IsRequired(false);
        entity.Property(t => t.CreatedAt).IsRequired();
        entity.Property(t => t.UpdatedAt).IsRequired();
        entity.Property(t => t.IsActive).IsRequired().HasDefaultValue(true);

        entity.HasIndex(t => t.UserKinkId)
            .IsUnique()
            .HasDatabaseName("IX_UserKinkAcceptedTerms_UserKinkId");

        entity.HasOne(t => t.UserKink)
            .WithOne(u => u.AcceptedTerm)
            .HasForeignKey<UserKinkAcceptedTerm>(t => t.UserKinkId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
