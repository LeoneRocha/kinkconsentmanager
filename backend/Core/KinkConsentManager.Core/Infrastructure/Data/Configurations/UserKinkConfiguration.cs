using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KinkConsentManager.Core.Infrastructure.Data.Configurations;

/// <summary>
/// Configuração Fluent API da entidade <see cref="UserKink"/> para o schema <c>kink_consent</c>.
/// </summary>
public sealed class UserKinkConfiguration : IEntityTypeConfiguration<UserKink>
{
    /// <summary>
    /// Configura tabela, colunas, hashes LGPD e índices de <see cref="UserKink"/>.
    /// </summary>
    /// <param name="entity">Construtor de metadados da entidade <see cref="UserKink"/>.</param>
    public void Configure(EntityTypeBuilder<UserKink> entity)
    {
        entity.ToTable("UserKinks");
        entity.HasKey(u => u.Id);
        entity.Property(u => u.Id).ValueGeneratedOnAdd();

        entity.Ignore(u => u.Login);
        entity.Property(u => u.PayloadId).IsRequired().HasDefaultValueSql("gen_random_uuid()");
        entity.Property(u => u.LoginProtected).IsRequired(false);
        entity.Property(u => u.LoginBlindIndex).IsRequired(false).HasMaxLength(64);
        entity.Property(u => u.LoginBlindIndexVersion).IsRequired(false);
        entity.Property(u => u.ProtectionFormat).IsRequired().HasDefaultValue((short)1);
        entity.Property(u => u.KekVersion).IsRequired(false);
        // Opcionais: contas criadas por identidade externa não possuem e-mail nem senha.
        entity.Property(u => u.EmailHash).IsRequired(false).HasMaxLength(128);
        entity.Property(u => u.EmailHashPeppered).IsRequired(false).HasMaxLength(64);
        entity.Property(u => u.EmailHashPepperedVersion).IsRequired(false);
        entity.Property(u => u.EmailHashMigrationStatus).IsRequired().HasDefaultValue((short)0);
        entity.Property(u => u.PasswordHash).IsRequired(false).HasMaxLength(500);
        entity.Property(u => u.CreatedAt).IsRequired();
        entity.Property(u => u.UpdatedAt).IsRequired();
        // Sem HasDefaultValue(true): contas novas nascem inativas (IsActive = false) e o EF trataria 'false'
        // como "valor não informado", gravando o default do banco (true) e burlando a ativação por e-mail.
        entity.Property(u => u.IsActive).IsRequired();
        entity.Property(u => u.LastLoginAt).IsRequired(false);
        entity.Property(u => u.ActivationTokenHash).IsRequired(false).HasMaxLength(128);
        entity.Property(u => u.ActivationTokenExpiresAtUtc).IsRequired(false);
        entity.Property(u => u.TemporaryPasswordHash).IsRequired(false).HasMaxLength(500);
        entity.Property(u => u.TemporaryPasswordExpiresAtUtc).IsRequired(false);
        entity.Property(u => u.AccountKind)
            .HasConversion<short>()
            .IsRequired()
            .HasDefaultValue(AccountKind.General);
        entity.Property(u => u.PlanTier)
            .HasConversion<short>()
            .IsRequired()
            .HasDefaultValue(PlanTier.Free);

        // No PostgreSQL (Supabase), índices UNIQUE em EmailHash / EmailHashPeppered e LoginBlindIndex garantem unicidade sem expor dados em claro (LGPD).
        entity.HasIndex(u => u.EmailHash)
            .IsUnique()
            .HasFilter("\"EmailHash\" IS NOT NULL")
            .HasDatabaseName("IX_UserKinks_EmailHash");
        entity.HasIndex(u => u.EmailHashPeppered)
            .IsUnique()
            .HasFilter("\"EmailHashPeppered\" IS NOT NULL")
            .HasDatabaseName("IX_UserKinks_EmailHashPeppered");
        entity.HasIndex(u => u.LoginBlindIndex)
            .IsUnique()
            .HasFilter("\"LoginBlindIndex\" IS NOT NULL")
            .HasDatabaseName("IX_UserKinks_LoginBlindIndex");
        entity.HasIndex(u => u.IsActive).HasDatabaseName("IX_UserKinks_IsActive");

        // Token de ativação (apenas hash SHA-256): único somente quando preenchido (índice filtrado do PostgreSQL).
        entity.HasIndex(u => u.ActivationTokenHash)
            .IsUnique()
            .HasFilter("\"ActivationTokenHash\" IS NOT NULL")
            .HasDatabaseName("IX_UserKinks_ActivationTokenHash");
    }
}
