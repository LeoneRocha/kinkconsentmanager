using KinkConsentManager.Core.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KinkConsentManager.Core.Infrastructure.Data.Configurations;

/// <summary>
/// Configuração Fluent API de <see cref="UserKinkProfile"/> (Metadata protegida em envelope KCM1).
/// </summary>
public sealed class UserKinkProfileConfiguration : IEntityTypeConfiguration<UserKinkProfile>
{
    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<UserKinkProfile> entity)
    {
        entity.ToTable("UserKinkProfiles");
        entity.HasKey(p => p.Id);
        entity.Property(p => p.Id).ValueGeneratedOnAdd();

        entity.Property(p => p.DisplayNameUnProtected).IsRequired(false).HasMaxLength(80);
        entity.Property(p => p.DisplayNameProtected).IsRequired(false);
        entity.Property(p => p.MetadataProtected).HasColumnType("jsonb").IsRequired();
        entity.Property(p => p.PayloadFormat).IsRequired().HasDefaultValue((short)1);
        entity.Property(p => p.KekVersion).IsRequired(false);
        entity.Property(p => p.CreatedAt).IsRequired();
        entity.Property(p => p.UpdatedAt).IsRequired();
        entity.Property(p => p.IsActive).IsRequired().HasDefaultValue(true);

        entity.HasIndex(p => p.UserKinkId)
            .IsUnique()
            .HasDatabaseName("IX_UserKinkProfiles_UserKinkId");

        entity.HasOne(p => p.UserKink)
            .WithOne(u => u.Profile)
            .HasForeignKey<UserKinkProfile>(p => p.UserKinkId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
