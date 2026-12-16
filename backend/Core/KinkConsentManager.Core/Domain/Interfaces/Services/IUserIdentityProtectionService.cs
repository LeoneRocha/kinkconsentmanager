using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Security;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Domain.ValueObjects;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Serviço especializado nas operações criptográficas e de proteção de identidade dos usuários
/// (índices cegos de login, hashes com pepper de e-mail e <c>sub</c> externo, e cifragem/decifragem de <c>LoginProtected</c>).
/// </summary>
public interface IUserIdentityProtectionService
{
    /// <summary>
    /// Calcula todos os índices cegos possíveis de <paramref name="login"/> (normalizado) para as versões de pepper ativas.
    /// </summary>
    /// <param name="login">Login em texto plano.</param>
    /// <returns>Lista de índices cegos HMAC; vazia quando <paramref name="login"/> é vazio ou whitespace.</returns>
    IReadOnlyList<string> ComputeLoginBlindIndexes(string login);

    /// <summary>
    /// Cifra <see cref="UserKink.Login"/> em <see cref="UserKink.LoginProtected"/> e preenche
    /// <see cref="UserKink.LoginBlindIndex"/>, <see cref="UserKink.LoginBlindIndexVersion"/>,
    /// <see cref="UserKink.ProtectionFormat"/> e <see cref="UserKink.KekVersion"/>.
    /// </summary>
    /// <param name="user">Entidade do usuário com <see cref="UserKink.Login"/> preenchido.</param>
    /// <returns><see langword="true"/> quando a proteção foi aplicada; <see langword="false"/> se o login for vazio.</returns>
    bool ApplyLoginProtection(UserKink user);

    /// <summary>
    /// Lê o apelido de login decifrado de <see cref="UserKink.LoginProtected"/> (atualizando <see cref="UserKink.Login"/> em memória)
    /// ou retorna o valor já presente em memória.
    /// </summary>
    /// <param name="user">Entidade do usuário.</param>
    /// <returns>Login em texto plano.</returns>
    string ReadLogin(UserKink user);

    /// <summary>
    /// Hidrata <see cref="UserKink.Login"/> em memória a partir de <see cref="UserKink.LoginProtected"/> quando ainda não preenchido.
    /// </summary>
    /// <param name="user">Entidade do usuário (opcional).</param>
    /// <returns>A própria referência <paramref name="user"/> (ou <see langword="null"/>).</returns>
    UserKink? HydrateLogin(UserKink? user);

    /// <summary>
    /// Calcula o hash SHA-256 legado (sem pepper) do Value Object <paramref name="email"/> para compatibilidade híbrida (D-03).
    /// </summary>
    /// <param name="email">Value Object de e-mail validado.</param>
    /// <returns>Hash hexadecimal SHA-256.</returns>
    string ComputeLegacyEmailHash(Email email);

    /// <summary>
    /// Calcula todos os hashes com pepper de <paramref name="email"/> para as versões de pepper disponíveis.
    /// </summary>
    /// <param name="email">Value Object de e-mail validado.</param>
    /// <returns>Lista de hashes HMAC com pepper.</returns>
    IReadOnlyList<string> ComputePepperedEmailHashes(Email email);

    /// <summary>
    /// Calcula o hash com pepper de <paramref name="email"/> na versão atual (<see cref="IIdentifierHasher"/>).
    /// </summary>
    /// <param name="email">Value Object de e-mail validado.</param>
    /// <returns>Tupla contendo o hash calculado e a versão do pepper utilizada.</returns>
    (string Hash, short Version) ComputeCurrentPepperedEmailHash(Email email);

    /// <summary>
    /// Preenche <see cref="UserKink.EmailHashPeppered"/> e <see cref="UserKink.EmailHashPepperedVersion"/>
    /// na entidade. O <see cref="UserKink.EmailHash"/> legado permanece preservado.
    /// </summary>
    /// <param name="user">Entidade do usuário.</param>
    /// <param name="email">Value Object de e-mail validado.</param>
    /// <returns><see langword="true"/> quando algum campo foi atualizado (novo backfill ou atualização de versão do pepper); <see langword="false"/> se já estava atualizado.</returns>
    bool ApplyEmailPepper(UserKink user, Email email);

    /// <summary>
    /// Tenta instanciar um Value Object <see cref="Email"/> com segurança a partir de uma string arbitrária.
    /// </summary>
    /// <param name="candidate">Texto informado pelo usuário.</param>
    /// <param name="email">Value Object criado quando válido; caso contrário, <see langword="null"/>.</param>
    /// <returns><see langword="true"/> se o e-mail é válido; caso contrário, <see langword="false"/>.</returns>
    bool TryParseEmail(string candidate, out Email? email);

    /// <summary>
    /// Constrói a entrada canônica para hash do vínculo externo: <c>{provider em minúsculas}|{sub}</c>.
    /// </summary>
    /// <param name="provider">Provedor de identidade externa.</param>
    /// <param name="providerSubject">Identificador <c>sub</c> imutável retornado pelo provedor.</param>
    /// <returns>String canônica para cálculo de HMAC.</returns>
    string BuildExternalSubjectCanonicalInput(ExternalIdentityProvider provider, string providerSubject);

    /// <summary>
    /// Calcula todos os hashes possíveis de <c>(provider, providerSubject)</c> para todas as versões de pepper disponíveis.
    /// </summary>
    /// <param name="provider">Provedor de identidade externa.</param>
    /// <param name="providerSubject">Identificador <c>sub</c> imutável retornado pelo provedor.</param>
    /// <returns>Lista de hashes HMAC; vazia quando o provedor é <see cref="ExternalIdentityProvider.None"/> ou <paramref name="providerSubject"/> é vazio.</returns>
    IReadOnlyList<string> ComputeExternalSubjectHashes(ExternalIdentityProvider provider, string providerSubject);

    /// <summary>
    /// Preenche <see cref="UserKinkExternalLogin.ProviderSubjectHash"/> e
    /// <see cref="UserKinkExternalLogin.ProviderSubjectHashVersion"/> no vínculo usando HMAC com pepper.
    /// </summary>
    /// <param name="link">Vínculo de identidade externa.</param>
    /// <param name="providerSubject">Identificador <c>sub</c> retornado pelo provedor.</param>
    /// <returns><see langword="true"/> quando algum campo foi alterado.</returns>
    bool ApplyExternalSubjectHash(UserKinkExternalLogin link, string providerSubject);

    /// <summary>
    /// Confere em tempo constante se o vínculo corresponde ao <c>sub</c> informado via <see cref="UserKinkExternalLogin.ProviderSubjectHash"/>.
    /// </summary>
    /// <param name="link">Vínculo de identidade externa persistido.</param>
    /// <param name="providerSubject">Identificador <c>sub</c> retornado pelo provedor.</param>
    /// <returns><see langword="true"/> quando o hash corresponde; caso contrário, <see langword="false"/>.</returns>
    bool ExternalSubjectMatches(UserKinkExternalLogin link, string providerSubject);
}
