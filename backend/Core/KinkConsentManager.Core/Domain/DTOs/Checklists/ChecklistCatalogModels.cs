using KinkConsentManager.Core.Domain.Enums;

namespace KinkConsentManager.Core.Domain.DTOs.Checklists;

/// <summary>Pedido de carga do catálogo do checklist enviado aos providers.</summary>
/// <param name="SchemaVersion">Versão do catálogo solicitado (ex.: "3.1").</param>
/// <param name="Source">Origem desejada (<c>embedded</c>, futuramente <c>database</c> ou <c>blob</c>); nula usa a configuração.</param>
/// <param name="VersionType">Versão do checklist inteiro, que define o arquivo de catálogo (padrão Mínima).</param>
public sealed record ChecklistCatalogRequest(
    string SchemaVersion,
    string? Source = null,
    ChecklistVersionType VersionType = ChecklistVersionType.Minimal);

/// <summary>Catálogo bruto entregue por um provider, antes de validação e normalização.</summary>
/// <param name="Kind">Tipo do provider que entregou o conteúdo.</param>
/// <param name="Content">JSON bruto do catálogo.</param>
public sealed record RawChecklistCatalog(string Kind, string Content);
