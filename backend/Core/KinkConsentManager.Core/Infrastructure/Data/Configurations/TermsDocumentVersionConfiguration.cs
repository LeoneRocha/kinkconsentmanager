using KinkConsentManager.Core.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KinkConsentManager.Core.Infrastructure.Data.Configurations;

/// <summary>
/// Configuração Fluent API de <see cref="TermsDocumentVersion"/> no schema <c>kink_consent</c>.
/// Propositalmente sem FK para <see cref="UserKink"/>: o texto dos Termos independe de usuários.
/// </summary>
public sealed class TermsDocumentVersionConfiguration : IEntityTypeConfiguration<TermsDocumentVersion>
{
    /// <summary>Tamanho máximo de <see cref="TermsDocumentVersion.Language"/> (igual ao de <c>TermsLanguage</c> no aceite).</summary>
    public const int LanguageMaxLength = 16;

    /// <summary>Tamanho do SHA-256 em hexadecimal (igual ao de <c>TermsContentSha256</c> no aceite).</summary>
    public const int Sha256HexLength = 64;

    /// <summary>Configura tabela, colunas e índice único por tipo, versão e idioma.</summary>
    /// <param name="entity">Construtor de metadados da entidade.</param>
    public void Configure(EntityTypeBuilder<TermsDocumentVersion> entity)
    {
        entity.ToTable("TermsDocumentVersions");
        entity.HasKey(t => t.Id);
        entity.Property(t => t.Id).ValueGeneratedOnAdd();

        entity.Property(t => t.ConsentType).HasConversion<short>().IsRequired();
        entity.Property(t => t.ConsentVersion).HasConversion<short>().IsRequired();
        entity.Property(t => t.Language).IsRequired().HasMaxLength(LanguageMaxLength);
        entity.Property(t => t.PublishedAtUtc).IsRequired(false);
        entity.Property(t => t.ContentSha256).IsRequired().HasMaxLength(Sha256HexLength);
        entity.Property(t => t.ContentCompressed).IsRequired();
        // Nome do algoritmo (não o número) para não depender da numeração do enum do SDK.
        entity.Property(t => t.CompressionAlgorithm).HasConversion<string>().IsRequired().HasMaxLength(32);
        entity.Property(t => t.ContentLength).IsRequired();
        entity.Property(t => t.CreatedAt).IsRequired();
        entity.Property(t => t.UpdatedAt).IsRequired();
        entity.Property(t => t.IsActive).IsRequired().HasDefaultValue(true);

        entity.HasIndex(t => new { t.ConsentType, t.ConsentVersion, t.Language })
            .IsUnique()
            .HasDatabaseName("UX_TermsDocumentVersions_Type_Version_Language");
    }
}
