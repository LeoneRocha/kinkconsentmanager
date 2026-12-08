using KinkConsentManager.Core.Domain.Security;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Contrato para proteção em repouso (legado + envelope <c>KCM1</c> da Onda 2)
/// do conteúdo <c>AnswersJson</c> armazenado na tabela <c>kink_consent.UserKinkCheclists</c>.
/// </summary>
public interface IChecklistPayloadProtector
{
    /// <summary>
    /// Comprime e criptografa o JSON em texto claro das respostas do checklist no formato legado.
    /// </summary>
    string Protect(string plainAnswersJson);

    /// <summary>
    /// Descriptografa e descomprime um payload legado (ou JSON plano legado) armazenado no banco de dados.
    /// </summary>
    string Unprotect(string storedAnswersJson);

    /// <summary>
    /// Onda 2: cifra <paramref name="plainAnswersJson"/> no envelope <c>KCM1</c> (DEK por registro + AAD com <paramref name="context"/>).
    /// </summary>
    string ProtectEnvelope(string plainAnswersJson, PayloadContext context, out short kekVersion);

    /// <summary>
    /// Onda 2: leitura dual-read (se <c>KCM1:</c> usa <see cref="PayloadContext"/>; senão lê o formato legado independente das flags).
    /// </summary>
    string Unprotect(string storedAnswersJson, PayloadContext context);
}
