using KinkConsentManager.Core.Domain.DTOs.Checklists;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Origem do catálogo do checklist. Providers entregam apenas o JSON bruto;
/// validação, ordenação, visões de compatibilidade e cache ficam no orquestrador.
/// </summary>
public interface IChecklistCatalogProvider
{
    /// <summary>Identificador da origem (ex.: <c>embedded</c>).</summary>
    string Kind { get; }

    /// <summary>Indica se o provider atende ao pedido (normalmente por <see cref="ChecklistCatalogRequest.Source"/>).</summary>
    /// <param name="request">Pedido de carga.</param>
    bool Supports(ChecklistCatalogRequest request);

    /// <summary>Carrega o catálogo bruto.</summary>
    /// <param name="request">Pedido de carga.</param>
    /// <param name="cancellationToken">Token de cancelamento.</param>
    Task<RawChecklistCatalog> LoadAsync(ChecklistCatalogRequest request, CancellationToken cancellationToken);
}
