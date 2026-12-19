using KinkConsentManager.Core.Domain.Models;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>Fonte das cópias dos Termos embutidas no assembly (uma por versão e idioma).</summary>
public interface ITermsSnapshotCatalog
{
    /// <summary>Lista todas as cópias embutidas.</summary>
    IReadOnlyList<TermsSnapshot> GetSnapshots();
}
