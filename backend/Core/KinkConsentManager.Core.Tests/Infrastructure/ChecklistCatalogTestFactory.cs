using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Infrastructure.Schemas;
using KinkConsentManager.Core.Infrastructure.Schemas.Providers;
using Microsoft.Extensions.Options;
using Moq;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Tests.Infrastructure;

/// <summary>
/// Constrói o catálogo padrão dos testes: orquestrador com o provider embutido e a origem padrão.
/// </summary>
internal static class ChecklistCatalogTestFactory
{
    /// <summary>Cria o catálogo com o provider embutido, a origem padrão e um logger descartável.</summary>
    public static ChecklistSchemaCatalog Create()
    {
        return Create(Mock.Of<IAppLogger>(), [new EmbeddedChecklistCatalogProvider()], ChecklistCatalogOptions.DefaultSource);
    }

    /// <summary>Cria o catálogo com providers, origem e logger informados, para cenários de fallback.</summary>
    /// <param name="logger">Logger usado pelo catálogo.</param>
    /// <param name="providers">Providers disponíveis.</param>
    /// <param name="source">Origem configurada do catálogo.</param>
    public static ChecklistSchemaCatalog Create(
        IAppLogger logger,
        IEnumerable<IChecklistCatalogProvider> providers,
        string source)
    {
        var options = Options.Create(new ChecklistCatalogOptions { Source = source });
        return new ChecklistSchemaCatalog(providers, options, logger);
    }
}
