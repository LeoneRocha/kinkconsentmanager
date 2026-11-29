using KinkConsentManager.Core.Domain.DTOs.Checklists;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Catálogo de definições estruturais embutidas das versões de schema do checklist.
/// </summary>
public interface IChecklistSchemaCatalog
{
    /// <summary>
    /// Obtém a definição estrutural da versão de schema informada.
    /// </summary>
    /// <param name="schemaVersion">Versão SemVer do schema (ex.: "1.0.0").</param>
    /// <returns>Definição cacheada ou <c>null</c> quando a versão não for suportada.</returns>
    ChecklistSchemaDefinition? GetSchema(string schemaVersion);
}
