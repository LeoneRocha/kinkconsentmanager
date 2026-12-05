using System.Text.Json;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Models;
using Microsoft.EntityFrameworkCore;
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
        entity.Property(p => p.CreatedAt).IsRequired();
        entity.Property(p => p.UpdatedAt).IsRequired();
        entity.Property(p => p.IsActive).IsRequired().HasDefaultValue(true);

        entity.Property(p => p.Metadata)
            .HasColumnType("jsonb")
            .HasConversion(
                v => JsonSerializer.Serialize(v, ProfileMetadataJsonOptions.Default),
                v => JsonSerializer.Deserialize<UserKinkProfileMetadata>(v, ProfileMetadataJsonOptions.Default)
                     ?? new UserKinkProfileMetadata())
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
