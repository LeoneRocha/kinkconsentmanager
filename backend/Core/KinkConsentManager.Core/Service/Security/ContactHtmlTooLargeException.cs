namespace KinkConsentManager.Core.Service.Security;

/// <summary>O HTML gerado a partir da mensagem de contato ultrapassa o teto permitido.</summary>
public sealed class ContactHtmlTooLargeException : Exception
{
    private const string DefaultMessage = "The rendered contact message exceeds the maximum HTML size.";

    /// <summary>Inicializa uma nova instância de <see cref="ContactHtmlTooLargeException"/>.</summary>
    public ContactHtmlTooLargeException()
        : base(DefaultMessage)
    {
    }
}
