using AutoMapper;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;

namespace KinkConsentManager.Core.Service.Mappings;

/// <summary>
/// Perfil de mapeamento do AutoMapper para entidades e DTOs do <c>KinkConsentManager</c>.
/// </summary>
public sealed class AutoMapperProfile : Profile
{
    /// <summary>
    /// Inicializa os mapeamentos de domínio para contratos públicos da API.
    /// </summary>
    public AutoMapperProfile()
    {
        CreateMap<UserKink, UserKinkDto>();
        CreateMap<UserKinkCheclist, UserKinkChecklistDto>()
            .ConstructUsing(src => new UserKinkChecklistDto(
                src.Id,
                src.SchemaVersion,
                src.Language,
                src.AnswersJson,
                src.ClientUpdatedAtUtc,
                src.Version,
                src.Status,
                src.Status == ChecklistCompletionStatus.Completed,
                src.CompletedAtUtc,
                src.IsShareEnabled,
                src.ShareToken,
                src.SharedAtUtc,
                src.CreatedAt,
                src.UpdatedAt));
    }
}
