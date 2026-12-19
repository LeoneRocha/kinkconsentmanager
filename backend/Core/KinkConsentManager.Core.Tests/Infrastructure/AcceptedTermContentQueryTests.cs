using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using NUnit.Framework;

namespace KinkConsentManager.Core.Tests.Infrastructure;

/// <summary>
/// Desempenho: login, refresh e leitura de usuário carregam o aceite, mas nunca o conteúdo comprimido (cerca de 8 KB).
/// O SQL é gerado com o provedor PostgreSQL sem abrir conexão (<c>ToQueryString</c>).
/// </summary>
[TestFixture]
public sealed class AcceptedTermContentQueryTests
{
    private const string ContentColumn = "AcceptedContentCompressed";
    private const string ContentAlgorithmColumn = "AcceptedContentCompression";

    private KinkConsentManagerDbContextPostgreSql _db = null!;

    [SetUp]
    public void SetUp()
    {
        var options = new DbContextOptionsBuilder<KinkConsentManagerDbContextPostgreSql>()
            .UseNpgsql("Host=127.0.0.1;Port=5432;Database=none;Username=none")
            .Options;
        _db = new KinkConsentManagerDbContextPostgreSql(options);
    }

    [TearDown]
    public void TearDown() => _db.Dispose();

    [Test]
    public void UserQueryWithAcceptedTerm_ShouldNotSelectTheCompressedContentColumns()
    {
        // Cenário: Consulta de login/leitura de usuário: UserKinks com ExternalLogins e AcceptedTerm (mesmo formato do repositório).
        // Objetivo: O SQL traz as colunas do aceite, mas não as do conteúdo comprimido.
        var sql = _db.UserKinks.AsNoTrackingWithIdentityResolution()
            .Include(u => u.ExternalLogins)
            .Include(u => u.AcceptedTerm)
            .Where(u => u.Id == 1)
            .ToQueryString();

        using (Assert.EnterMultipleScope())
        {
            sql.Should().Contain("UserKinkAcceptedTerms").And.Contain("TermsContentSha256");
            sql.Should().NotContain(ContentColumn).And.NotContain(ContentAlgorithmColumn);
        }
    }

    [Test]
    public void RefreshTokenQueryWithAcceptedTerm_ShouldNotSelectTheCompressedContentColumns()
    {
        // Cenário: Consulta de refresh: token com UserKink, vínculos externos e AcceptedTerm.
        // Objetivo: O SQL não traz as colunas do conteúdo comprimido.
        var sql = _db.UserKinkRefreshTokens.AsNoTrackingWithIdentityResolution()
            .Include(t => t.UserKink.ExternalLogins)
            .Include(t => t.UserKink.AcceptedTerm)
            .Where(t => t.TokenHash == "x")
            .ToQueryString();

        using (Assert.EnterMultipleScope())
        {
            sql.Should().Contain("UserKinkAcceptedTerms");
            sql.Should().NotContain(ContentColumn).And.NotContain(ContentAlgorithmColumn);
        }
    }

    [Test]
    public void AcceptedTermQueryWithoutInclude_ShouldNotSelectTheCompressedContentColumns()
    {
        // Cenário: Leitura direta do aceite vigente (GetByUserKinkIdAsync).
        // Objetivo: Sem Include explícito, o conteúdo não é selecionado.
        var sql = _db.UserKinkAcceptedTerms.AsNoTracking().Where(t => t.UserKinkId == 1).ToQueryString();

        sql.Should().NotContain(ContentColumn).And.NotContain(ContentAlgorithmColumn);
    }

    [Test]
    public void AcceptedTermQueryWithContentInclude_ShouldSelectTheCompressedContentColumns()
    {
        // Cenário: Leitura interna do texto do aceite (ReadAcceptedContentAsync) com Include(Content).
        // Objetivo: Só nesse caso as colunas do conteúdo entram no SQL (prova de que o teste anterior detecta a coluna).
        var sql = _db.UserKinkAcceptedTerms.AsNoTracking().Include(t => t.Content).Where(t => t.Id == 1).ToQueryString();

        sql.Should().Contain(ContentColumn).And.Contain(ContentAlgorithmColumn);
    }
}
