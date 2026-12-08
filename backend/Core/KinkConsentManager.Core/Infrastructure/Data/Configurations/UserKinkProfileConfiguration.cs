using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KinkConsentManager.Core.Infrastructure.Data.Configurations;

/// <summary>
/// Configuração Fluent API de <see cref="UserKinkProfile"/> (Metadata jsonb tipado).
/// </summary>
public sealed class UserKinkProfileConfiguration : IEntityTypeConfiguration<UserKinkProfile>
{
    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<UserKinkProfile> entity)
    {
        entity.ToTable("UserKinkProfiles");
        entity.HasKey(p => p.Id);
        entity.Property(p => p.Id).ValueGeneratedOnAdd();

        entity.Property(p => p.DisplayName).IsRequired().HasMaxLength(80);
        entity.Property(p => p.DisplayNameProtected).IsRequired(false);
        entity.Property(p => p.DisplayNameMigrationStatus).IsRequired().HasDefaultValue((short)0);
        entity.Property(p => p.MetadataProtected).HasColumnType("jsonb").IsRequired(false);
        entity.Property(p => p.PayloadFormat).IsRequired().HasDefaultValue((short)0);
        entity.Property(p => p.KekVersion).IsRequired(false);
        entity.Property(p => p.MigrationStatus).IsRequired().HasDefaultValue((short)0);
        entity.Property(p => p.CreatedAt).IsRequired();
        entity.Property(p => p.UpdatedAt).IsRequired();
        entity.Property(p => p.IsActive).IsRequired().HasDefaultValue(true);

        entity.Property(p => p.Metadata)
            .HasColumnType("jsonb")
            .HasConversion(
                v => ProfileJsonPayloadSerializer.SerializeCompressed(v),
                v => ProfileJsonPayloadSerializer.Deserialize<UserKinkProfileMetadata>(v)
                     ?? new UserKinkProfileMetadata(),
                new ValueComparer<UserKinkProfileMetadata>(
                    (l, r) =>
                        (l == null && r == null)
                        || (l != null && r != null
                            && ProfileJsonPayloadSerializer.SerializeCompactJson(l)
                               == ProfileJsonPayloadSerializer.SerializeCompactJson(r)),
                    v => v == null ? 0 : ProfileJsonPayloadSerializer.SerializeCompactJson(v).GetHashCode(StringComparison.Ordinal),
                    v => v == null
                        ? new UserKinkProfileMetadata()
                        : ProfileJsonPayloadSerializer.Deserialize<UserKinkProfileMetadata>(
                              ProfileJsonPayloadSerializer.SerializeCompactJson(v))
                          ?? new UserKinkProfileMetadata()))
            .IsRequired();

        entity.HasIndex(p => p.UserKinkId)
            .IsUnique()
            .HasDatabaseName("IX_UserKinkProfiles_UserKinkId");

        entity.HasOne(p => p.UserKink)
            .WithOne(u => u.Profile)
            .HasForeignKey<UserKinkProfile>(p => p.UserKinkId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
