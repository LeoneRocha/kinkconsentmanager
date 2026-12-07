namespace KinkConsentManager.Core.Domain.Security.ExternalIdentity;

/// <summary>
/// Converte o segmento de rota <c>{provider}</c> (nome do enum, case-insensitive) em <see cref="ExternalIdentityProvider"/>.
/// </summary>
[Obsolete(ExternalIdentitySdkMigration.DomainMessage, DiagnosticId = ExternalIdentitySdkMigration.DiagnosticId)]
public static class ExternalIdentityProviderParser
{
    /// <summary>
    /// Tenta converter o valor; rejeita valores numéricos, <see cref="ExternalIdentityProvider.None"/> e nomes desconhecidos.
    /// </summary>
    /// <param name="value">Valor recebido (ex.: <c>google</c>).</param>
    /// <param name="provider">Provedor convertido ou <see cref="ExternalIdentityProvider.None"/>.</param>
    public static bool TryParse(string? value, out ExternalIdentityProvider provider)
    {
        provider = ExternalIdentityProvider.None;

        if (string.IsNullOrWhiteSpace(value)
            || !value.All(char.IsAsciiLetter)
            || !Enum.TryParse(value, ignoreCase: true, out ExternalIdentityProvider parsed)
            || parsed == ExternalIdentityProvider.None
            || !Enum.IsDefined(parsed))
        {
            return false;
        }

        provider = parsed;
        return true;
    }
}
