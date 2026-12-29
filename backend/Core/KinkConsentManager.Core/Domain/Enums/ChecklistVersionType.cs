namespace KinkConsentManager.Core.Domain.Enums;

/// <summary>
/// Versão/tipo do checklist inteiro e do arquivo de catálogo (campo <c>versionType</c>, nunca por pergunta).
/// Valores congelados: nunca renumerar nem reutilizar (contrato de persistência e de API).
/// </summary>
public enum ChecklistVersionType : byte
{
    /// <summary><c>checklist-v1.json</c> (versão Mínima) e qualquer checklist já salvo.</summary>
    Minimal = 0,

    /// <summary>Versão Completa: arquivo de catálogo próprio, com as perguntas da Mínima (mesmos UIDs) mais as novas.</summary>
    Complete = 1,

    /// <summary>Reservado: checklist criado pela pessoa no editor.</summary>
    UserCustom = 2,

    /// <summary>Reservado: checklist de um modelo de prática do Admin.</summary>
    TemplateCustom = 3,

    /// <summary>Edição Simplificada: projeção da Completa, só com perguntas de escala. Nenhum arquivo de catálogo se declara 4.</summary>
    Simplified = 4
}
