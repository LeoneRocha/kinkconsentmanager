using SmartCoreHub.Core.SDK.Domain.Enums;

namespace KinkConsentManager.Core.Domain.Entities;

/// <summary>
/// Conteúdo comprimido (Termos de Uso e Política de Privacidade vigentes, como apresentados) gravado na própria linha do aceite.
/// Table splitting: a entidade divide a tabela <c>UserKinkAcceptedTerms</c> com <see cref="UserKinkAcceptedTerm"/> e só é lida quando
/// pedida com <c>Include(t =&gt; t.Content)</c>, para login, refresh e leituras de usuário não trazerem os cerca de 8 KB do banco.
/// A Política não é "aceita": a caixa de aceite só fala dos Termos; a Política é o texto apresentado/vigente no momento do aceite.
/// </summary>
public class UserKinkAcceptedTermContent
{
    /// <summary>Chave compartilhada com o aceite (<c>UserKinkAcceptedTerm.Id</c>).</summary>
    public long Id { get; set; }

    /// <summary>Documento único (Termos + Política) em Markdown, comprimido com <see cref="AcceptedContentCompression"/>.</summary>
    public byte[]? AcceptedContentCompressed { get; set; }

    /// <summary>Algoritmo usado em <see cref="AcceptedContentCompressed"/> (gravado na linha: a configuração global pode mudar).</summary>
    public ECompressionType? AcceptedContentCompression { get; set; }

    /// <summary>Aceite dono do conteúdo.</summary>
    public virtual UserKinkAcceptedTerm? AcceptedTerm { get; set; }
}
