using System.Text.Json;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KinkConsentManager.Core.Infrastructure.Data.Configurations;

/// <summary>
/// Configuração Fluent API da entidade <see cref="UserKinkChecklistShare"/> no schema <c>kink_consent</c>.
/// </summary>
public sealed class UserKinkChecklistShareConfiguration : IEntityTypeConfiguration<UserKinkChecklistShare>
{
    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<UserKinkChecklistShare> entity)
    {
        entity.ToTable("UserKinkChecklistShares");
        entity.HasKey(s => s.Id);
        entity.Property(s => s.Id).ValueGeneratedOnAdd();

        entity.Property(s => s.ShareToken).IsRequired();
        // Padrão na criação: data/hora UTC (service); usuário pode rotular depois (F1+).
        entity.Property(s => s.Label).HasMaxLength(120).IsRequired();
        entity.Property(s => s.RevokedAtUtc);
        entity.Property(s => s.ExpiresAtUtc);
        entity.Property(s => s.LastAccessedAtUtc);
        entity.Property(s => s.IncludeProfile).IsRequired().HasDefaultValue(false);
        entity.Property(s => s.PayloadId).IsRequired().HasDefaultValueSql("gen_random_uuid()");
        entity.Property(s => s.ProfileSnapshotProtected).HasColumnType("jsonb").IsRequired(false);
        entity.Property(s => s.ProfileSnapshotFormat).IsRequired().HasDefaultValue((short)0);
        entity.Property(s => s.ProfileSnapshotKekVersion).IsRequired(false);
        entity.Property(s => s.ProfileSnapshotMigrationStatus).IsRequired().HasDefaultValue((short)0);
        entity.Property(s => s.ProfileSnapshot)
            .HasColumnName("ProfileSnapshotJson")
            .HasColumnType("jsonb")
            .IsRequired(false)
            .HasConversion(
                v => v == null ? null : ProfileJsonPayloadSerializer.SerializeCompressed(v),
                v => ProfileJsonPayloadSerializer.Deserialize<SharedProfileSnapshot>(v),
                new ValueComparer<SharedProfileSnapshot?>(
                    (l, r) =>
                        (l == null && r == null)
                        || (l != null && r != null
                            && ProfileJsonPayloadSerializer.SerializeCompactJson(l)
                               == ProfileJsonPayloadSerializer.SerializeCompactJson(r)),
                    v => v == null ? 0 : ProfileJsonPayloadSerializer.SerializeCompactJson(v).GetHashCode(StringComparison.Ordinal),
                    v => v == null
                        ? null
                        : JsonSerializer.Deserialize<SharedProfileSnapshot>(
                            ProfileJsonPayloadSerializer.SerializeCompactJson(v),
                            ProfileMetadataJsonOptions.Default)));
        entity.Property(s => s.CreatedAt).IsRequired();
        entity.Property(s => s.UpdatedAt).IsRequired();
        entity.Property(s => s.IsActive).IsRequired().HasDefaultValue(true);

        entity.HasIndex(s => s.ShareToken)
            .IsUnique()
            .HasDatabaseName("IX_UserKinkChecklistShares_ShareToken");
        entity.HasIndex(s => s.UserKinkId)
            .HasDatabaseName("IX_UserKinkChecklistShares_UserKinkId");
        entity.HasIndex(s => s.UserKinkCheclistId)
            .HasDatabaseName("IX_UserKinkChecklistShares_UserKinkCheclistId");
        entity.HasIndex(s => new { s.UserKinkId, s.IsActive })
            .HasDatabaseName("IX_UserKinkChecklistShares_UserKinkId_IsActive");

        entity.HasOne(s => s.UserKinkCheclist)
            .WithMany(c => c.Shares)
            .HasForeignKey(s => s.UserKinkCheclistId)
            .OnDelete(DeleteBehavior.Cascade);

        entity.HasOne(s => s.UserKink)
            .WithMany()
            .HasForeignKey(s => s.UserKinkId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
