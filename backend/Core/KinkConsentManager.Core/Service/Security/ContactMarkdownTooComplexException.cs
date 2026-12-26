namespace KinkConsentManager.Core.Service.Security;

/// <summary>O Markdown da mensagem tem aninhamento acima do limite suportado (erro de validação, não falha interna).</summary>
public sealed class ContactMarkdownTooComplexException : Exception
{
    private const string DefaultMessage = "The contact message Markdown is nested too deeply.";

    /// <summary>Inicializa uma nova instância de <see cref="ContactMarkdownTooComplexException"/>.</summary>
    /// <param name="innerException">Erro original do renderizador.</param>
    public ContactMarkdownTooComplexException(Exception innerException)
        : base(DefaultMessage, innerException)
    {
    }
}
