namespace KinkConsentManager.Core.Domain.Security;

/// <summary>
/// Exceção controlada lançada quando um payload protegido não pode ser decifrado ou descomprimido.
/// Nunca inclui conteúdo sensível na mensagem.
/// </summary>
public sealed class PayloadUnreadableException : Exception
{
    /// <summary>Inicializa uma nova instância de <see cref="PayloadUnreadableException"/>.</summary>
    public PayloadUnreadableException(string message, Exception? innerException = null)
        : base(message, innerException)
    {
    }
}
