using KinkConsentManager.Core.Domain.Entities;
using SmartCoreHub.Core.SDK.Domain.ValueObjects;
using SmartCoreHub.Core.SDK.Infrastructure.Repositories.Generic;

namespace KinkConsentManager.Core.Domain.Interfaces.Repositories;

/// <summary>
/// Contrato de repositório para persistência e consultas case-insensitive de <see cref="UserKink"/>.
/// </summary>
public interface IUserKinkRepository : IGenericRepository<UserKink>
{
    /// <summary>Busca usuário pelo login normalizado (case-insensitive).</summary>
    Task<UserKink?> GetByLoginAsync(string login, CancellationToken cancellationToken = default);

    /// <summary>Busca usuário pelo Value Object de e-mail normalizado.</summary>
    Task<UserKink?> GetByEmailAsync(Email email, CancellationToken cancellationToken = default);

    /// <summary>
    /// Onda 1 (D-06): preenche <c>EmailHashPeppered</c> (+ versão e status) no usuário quando
    /// <c>KcmProtection:EmailHash:Enabled</c> está ligado. O <c>EmailHash</c> legado não é alterado.
    /// </summary>
    /// <returns><c>true</c> quando os campos foram preenchidos.</returns>
    bool ApplyEmailPepper(UserKink user, Email email);

    /// <summary>
    /// Onda 4 (D-05): preenche <c>LoginBlindIndex</c> e <c>LoginProtected</c> no usuário quando
    /// <c>KcmProtection:Account:LoginBlindIndex</c> está ligado. As colunas legadas permanecem intactas.
    /// </summary>
    bool ApplyLoginProtection(UserKink user);

    /// <summary>
    /// Onda 4: lê o apelido de login decifrado de <c>LoginProtected</c> quando migrado, ou o legado <c>Login</c>.
    /// </summary>
    string ReadLogin(UserKink user);

    /// <summary>Busca usuário pelo login ou e-mail informado, tratando com segurança valores malformados.</summary>
    Task<UserKink?> GetByLoginOrEmailAsync(string loginOrEmail, CancellationToken cancellationToken = default);

    /// <summary>Verifica se já existe usuário com o login informado (case-insensitive).</summary>
    Task<bool> LoginExistsAsync(string login, CancellationToken cancellationToken = default);

    /// <summary>Verifica se já existe usuário com o e-mail informado.</summary>
    Task<bool> EmailExistsAsync(Email email, CancellationToken cancellationToken = default);

    /// <summary>Verifica se já existe usuário <b>ativo</b> com o login informado (contas pendentes de ativação não bloqueiam).</summary>
    Task<bool> ActiveLoginExistsAsync(string login, CancellationToken cancellationToken = default);

    /// <summary>Verifica se já existe usuário <b>ativo</b> com o e-mail informado (contas pendentes de ativação não bloqueiam).</summary>
    Task<bool> ActiveEmailExistsAsync(Email email, CancellationToken cancellationToken = default);

    /// <summary>Busca usuário pelo identificador incluindo os vínculos externos (para <c>LinkedProviders</c>).</summary>
    Task<UserKink?> GetByIdWithExternalLoginsAsync(long userKinkId, CancellationToken cancellationToken = default);

    /// <summary>Busca usuário pelo hash SHA-256 (hexadecimal) do token de ativação.</summary>
    Task<UserKink?> GetByActivationTokenHashAsync(string activationTokenHash, CancellationToken cancellationToken = default);

    /// <summary>
    /// Executa a exclusão física definitiva do usuário e de todos os seus dados pessoais dependentes
    /// (perfil, checklists, links de compartilhamento, refresh tokens e vínculos externos), retornando os tokens de share
    /// que precisam ser invalidados do cache em memória.
    /// </summary>
    Task<IReadOnlyList<Guid>> HardDeleteWithCascadeAsync(long userKinkId, CancellationToken cancellationToken = default);
}
