using SmartCoreHub.Core.SDK.Domain.Security.Protection;

namespace KinkConsentManager.Core.Domain.Security;

/// <summary>
/// Convenções de proteção de dados do KinkConsentManager sobre as primitivas do <c>SmartCoreHub.Core.SDK</c>:
/// seção de configuração, formato do envelope (<c>KCM1:</c> e AAD <c>kcm</c>) e tipos de payload.
/// </summary>
/// <remarks>
/// Prefixo e namespace do AAD não podem mudar: os envelopes e hashes já gravados dependem deles.
/// </remarks>
public static class KcmCryptoConventions
{
    /// <summary>Seção dos anéis de chaves em <c>appsettings.json</c>.</summary>
    public const string SectionName = "KcmCrypto";

    /// <summary>Prefixo dos envelopes gravados pelo KCM.</summary>
    public const string EnvelopePrefix = "KCM1:";

    /// <summary>Namespace usado no AAD dos envelopes do KCM.</summary>
    public const string AadNamespace = "kcm";

    /// <summary>Valor de <c>PayloadFormat</c> para registros gravados em envelope.</summary>
    public const short EnvelopePayloadFormat = 1;

    /// <summary>Tipo de payload: respostas do checklist.</summary>
    public const string ChecklistKind = "checklist";

    /// <summary>Tipo de payload: perfil.</summary>
    public const string ProfileKind = "profile";

    /// <summary>Tipo de payload: snapshot do perfil compartilhado.</summary>
    public const string ProfileSnapshotKind = "profile-snapshot";

    /// <summary>Tipo de payload: login do usuário.</summary>
    public const string LoginKind = "login";

    /// <summary>Tipo de payload: nome de exibição.</summary>
    public const string DisplayNameKind = "display-name";

    /// <summary>Aplica o formato de envelope do KCM às opções do SDK.</summary>
    /// <param name="options">Opções do envelope.</param>
    public static void ConfigureEnvelope(EnvelopeCipherOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);
        options.Prefix = EnvelopePrefix;
        options.AadNamespace = AadNamespace;
    }

    /// <summary>Cria as opções de envelope do KCM (uso fora do DI, como em testes e ferramentas).</summary>
    /// <returns>Opções com prefixo <c>KCM1:</c> e namespace <c>kcm</c>.</returns>
    public static Microsoft.Extensions.Options.IOptions<EnvelopeCipherOptions> CreateEnvelopeOptions()
    {
        var options = new EnvelopeCipherOptions();
        ConfigureEnvelope(options);
        return Microsoft.Extensions.Options.Options.Create(options);
    }
}
