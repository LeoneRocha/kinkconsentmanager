using KinkConsentManager.Core.Domain.Enums;

namespace KinkConsentManager.Core.Domain.Models.Checklists;

/// <summary>
/// Resposta normalizada de uma pergunta do checklist. Os campos opcionais só existem quando a resposta os traz.
/// Enumeradores ausentes são <c>null</c> (o valor 0 é válido); valores fora do mapa ficam em <c>Raw*</c> e nunca devem ser logados.
/// </summary>
/// <param name="QuestionUid">UID da pergunta (<c>question_&lt;guid&gt;</c>).</param>
/// <param name="LegacyId">ID legado da pergunta, sempre corrigido pelo catálogo.</param>
/// <param name="PrimaryScale">Escala primária (<c>scale_matrix</c>).</param>
/// <param name="SecondaryScale">Escala secundária (<c>scale_matrix</c>).</param>
/// <param name="SelectedOptionUid">UID da opção escolhida (<c>__other__</c> para "outro").</param>
/// <param name="SelectedOption">ID legado da opção escolhida (<c>__other__</c> para "outro").</param>
/// <param name="SelectedOptionUids">UIDs das opções escolhidas, paralelo a <paramref name="SelectedOptions"/>.</param>
/// <param name="SelectedOptions">IDs legados das opções escolhidas, paralelo a <paramref name="SelectedOptionUids"/>.</param>
/// <param name="OtherText">Texto livre de "outro".</param>
/// <param name="CustomText">Texto de perguntas <c>restricted_text</c>.</param>
/// <param name="Origin">Origem da pergunta (<see cref="ChecklistItemOriginType.Base"/> por padrão).</param>
/// <param name="ReviewStatus"><see cref="ChecklistReviewStatusType.Prefilled"/>, <see cref="ChecklistReviewStatusType.Reviewed"/> ou <c>null</c> (nunca inventado na migração).</param>
/// <param name="RawPrimaryScale">Texto JSON bruto da escala primária quando não mapeada; senão <c>null</c>.</param>
/// <param name="RawSecondaryScale">Texto JSON bruto da escala secundária quando não mapeada; senão <c>null</c>.</param>
/// <param name="RawOrigin">Texto JSON bruto da origem quando não mapeada; senão <c>null</c>.</param>
/// <param name="RawReviewStatus">Texto JSON bruto do status de revisão quando não mapeado; senão <c>null</c>.</param>
/// <param name="OptOut">Recusa de resposta em pergunta sem escala; quando presente, a resposta não tem opção nem texto.</param>
/// <param name="RawOptOut">Texto JSON bruto da recusa quando não mapeada; senão <c>null</c>.</param>
public sealed record ChecklistAnswerEntry(
    string QuestionUid,
    string LegacyId,
    ChecklistScaleLevelType? PrimaryScale,
    ChecklistScaleLevelType? SecondaryScale,
    string? SelectedOptionUid,
    string? SelectedOption,
    IReadOnlyList<string>? SelectedOptionUids,
    IReadOnlyList<string>? SelectedOptions,
    string? OtherText,
    string? CustomText,
    ChecklistItemOriginType Origin,
    ChecklistReviewStatusType? ReviewStatus,
    string? RawPrimaryScale = null,
    string? RawSecondaryScale = null,
    string? RawOrigin = null,
    string? RawReviewStatus = null,
    ChecklistOptOutType? OptOut = null,
    string? RawOptOut = null)
{
    /// <summary>Indica se algum enumerador da resposta veio fora do mapa e foi preservado como bruto.</summary>
    public bool HasUnmappedValues =>
        RawPrimaryScale is not null
        || RawSecondaryScale is not null
        || RawOrigin is not null
        || RawReviewStatus is not null
        || RawOptOut is not null;
}
