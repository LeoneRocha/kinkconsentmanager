using KinkConsentManager.Core.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KinkConsentManager.Core.Infrastructure.Data.Configurations;

/// <summary>
/// Table splitting: <see cref="UserKinkAcceptedTermContent"/> compartilha <c>UserKinkAcceptedTerms</c> com o aceite, mas só é
/// carregado quando pedido, mantendo o conteúdo comprimido fora das consultas de login, refresh e leitura de usuário.
/// </summary>
public sealed class UserKinkAcceptedTermContentConfiguration : IEntityTypeConfiguration<UserKinkAcceptedTermContent>
{
    /// <summary>Configura as colunas do conteúdo e a relação 1:1 opcional com o aceite.</summary>
    /// <param name="entity">Construtor de metadados da entidade.</param>
    public void Configure(EntityTypeBuilder<UserKinkAcceptedTermContent> entity)
    {
        entity.ToTable("UserKinkAcceptedTerms");
        entity.HasKey(c => c.Id);
        entity.Property(c => c.Id).ValueGeneratedNever();
        entity.Property(c => c.AcceptedContentCompressed).IsRequired(false);
        entity.Property(c => c.AcceptedContentCompression).HasConversion<short?>().IsRequired(false);

        entity.HasOne(c => c.AcceptedTerm)
            .WithOne(t => t.Content)
            .HasForeignKey<UserKinkAcceptedTermContent>(c => c.Id)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
