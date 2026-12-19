using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Infrastructure.DataSeed;
using Microsoft.EntityFrameworkCore;

namespace KinkConsentManager.Core.Infrastructure.Data;

/// <summary>
/// Contexto EF Core principal do KinkConsentManager com isolamento no schema <c>kink_consent</c>.
/// </summary>
public class KinkConsentManagerDbContext : DbContext
{
    /// <summary>
    /// Nome do schema padrão isolado no PostgreSQL/Supabase.
    /// </summary>
    public const string DefaultSchema = "kink_consent";

    /// <summary>
    /// Inicializa uma nova instância de <see cref="KinkConsentManagerDbContext"/>.
    /// </summary>
    /// <param name="options">Opções de configuração do contexto EF Core.</param>
    public KinkConsentManagerDbContext(DbContextOptions options) : base(options)
    {
    }

    /// <summary>
    /// Conjunto de entidades de usuários da plataforma.
    /// </summary>
    public DbSet<UserKink> UserKinks => Set<UserKink>();

    /// <summary>
    /// Conjunto de entidades de refresh tokens persistidos.
    /// </summary>
    public DbSet<UserKinkRefreshToken> UserKinkRefreshTokens => Set<UserKinkRefreshToken>();

    /// <summary>
    /// Conjunto de entidades de relatórios/checklists dos usuários.
    /// </summary>
    public DbSet<UserKinkCheclist> UserKinkCheclists => Set<UserKinkCheclist>();

    /// <summary>
    /// Conjunto de links de compartilhamento somente leitura.
    /// </summary>
    public DbSet<UserKinkChecklistShare> UserKinkChecklistShares => Set<UserKinkChecklistShare>();

    /// <summary>
    /// Conjunto de perfis opcionais 0..1 por usuário.
    /// </summary>
    public DbSet<UserKinkProfile> UserKinkProfiles => Set<UserKinkProfile>();

    /// <summary>
    /// Conjunto de vínculos de identidade externa (somente identificador imutável do provedor).
    /// </summary>
    public DbSet<UserKinkExternalLogin> UserKinkExternalLogins => Set<UserKinkExternalLogin>();

    /// <summary>
    /// Conjunto de registros auditáveis (0..1 por usuário) de aceitação dos Termos de Uso (Onda 9 LGPD).
    /// </summary>
    public DbSet<UserKinkAcceptedTerm> UserKinkAcceptedTerms => Set<UserKinkAcceptedTerm>();

    /// <summary>
    /// Arquivo imutável de provas de aceite dos Termos, sem FK para o usuário (sobrevive à exclusão da conta).
    /// </summary>
    public DbSet<UserKinkAcceptedTermArchive> UserKinkAcceptedTermArchives => Set<UserKinkAcceptedTermArchive>();

    /// <summary>
    /// Texto integral e imutável de cada versão dos Termos por idioma (sem vínculo com usuário).
    /// </summary>
    public DbSet<TermsDocumentVersion> TermsDocumentVersions => Set<TermsDocumentVersion>();

    /// <summary>
    /// Quando <see langword="false"/> (padrão), o aceite dos Termos nunca é regravado como "modificado" por um grafo antigo
    /// (ex.: <c>UpdateAsync</c> do SDK em usuário lido sem tracking com <c>AcceptedTerm</c>). Só quem grava o aceite de propósito
    /// (<c>RecordAcceptanceAsync</c>) liga a permissão durante o <c>SaveChanges</c>. Inserção e exclusão não são afetadas.
    /// </summary>
    public bool AllowAcceptedTermWrites { get; set; }

    /// <inheritdoc />
    public override int SaveChanges(bool acceptAllChangesOnSuccess)
    {
        GuardAcceptedTermFromStaleGraph();
        return base.SaveChanges(acceptAllChangesOnSuccess);
    }

    /// <inheritdoc />
    public override Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
    {
        GuardAcceptedTermFromStaleGraph();
        return base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
    }

    private void GuardAcceptedTermFromStaleGraph()
    {
        if (AllowAcceptedTermWrites)
        {
            return;
        }

        foreach (var entry in ChangeTracker.Entries<UserKinkAcceptedTerm>().Where(e => e.State == EntityState.Modified).ToList())
        {
            entry.State = EntityState.Unchanged;
        }
    }

    /// <inheritdoc />
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.HasDefaultSchema(DefaultSchema);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(KinkConsentManagerDbContext).Assembly);
        UserKinkDataSeeder.Seed(modelBuilder);
    }
}

/// <summary>
/// Contexto tipado para PostgreSQL/Supabase com cadeia de migrations isolada em <c>Migrations/PostgreSql</c>.
/// </summary>
public sealed class KinkConsentManagerDbContextPostgreSql : KinkConsentManagerDbContext
{
    /// <summary>
    /// Inicializa uma nova instância de <see cref="KinkConsentManagerDbContextPostgreSql"/>.
    /// </summary>
    /// <param name="options">Opções tipadas para o provedor PostgreSQL.</param>
    public KinkConsentManagerDbContextPostgreSql(DbContextOptions<KinkConsentManagerDbContextPostgreSql> options)
        : base(options)
    {
    }
}
