using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Entities;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Mapping;

namespace KinkConsentManager.Core.Service.Mappings;

/// <summary>
/// Adapter desacoplado que encapsula <see cref="KinkConsentManagerMapperlyMapper"/> (Riok.Mapperly, Apache-2.0)
/// sob os contratos canônicos <see cref="ISmartCoreHubMapper"/> e <see cref="IAppMapper"/> do <c>SmartCoreHub.Core.SDK</c>,
/// eliminando qualquer dependência de AutoMapper (licença comercial) e permitindo migração futura transparente para o SDK.
/// </summary>
public sealed class MapperlySmartCoreHubMapperAdapter : ISmartCoreHubMapper, IAppMapper
{
    private readonly KinkConsentManagerMapperlyMapper _mapper;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="MapperlySmartCoreHubMapperAdapter"/>.
    /// </summary>
    /// <param name="mapper">Mapeador compilado gerado pelo Mapperly.</param>
    public MapperlySmartCoreHubMapperAdapter(KinkConsentManagerMapperlyMapper mapper)
    {
        _mapper = mapper ?? throw new ArgumentNullException(nameof(mapper));
    }

    /// <inheritdoc />
    public TDestination Map<TDestination>(object source)
    {
        ArgumentNullException.ThrowIfNull(source);

        var mapped = MapObject(source, typeof(TDestination));
        return (TDestination)mapped;
    }

    /// <inheritdoc />
    public TDestination Map<TSource, TDestination>(TSource source)
    {
        if (source is null)
        {
            throw new ArgumentNullException(nameof(source));
        }

        var mapped = MapObject(source, typeof(TDestination));
        return (TDestination)mapped;
    }

    /// <inheritdoc />
    public TDestination Map<TSource, TDestination>(TSource source, TDestination destination)
    {
        if (source is null)
        {
            throw new ArgumentNullException(nameof(source));
        }

        if (destination is null)
        {
            throw new ArgumentNullException(nameof(destination));
        }

        // DTOs da aplicação são records imutáveis; retorna a nova instância mapeada.
        var mapped = MapObject(source, typeof(TDestination));
        return (TDestination)mapped;
    }

    private object MapObject(object source, Type destinationType) =>
        (source, destinationType) switch
        {
            (UserKink user, var dest) when dest == typeof(UserKinkDto) =>
                _mapper.MapToUserKinkDto(user),
            (UserKinkCheclist checklist, var dest) when dest == typeof(UserKinkChecklistDto) =>
                _mapper.MapToUserKinkChecklistDto(checklist),
            _ => throw new NotSupportedException(
                $"Mapping from '{source.GetType().FullName}' to '{destinationType.FullName}' is not configured in {nameof(KinkConsentManagerMapperlyMapper)}.")
        };
}
