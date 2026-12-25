using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Infrastructure.DataSeed;
using KinkConsentManager.Core.Infrastructure.Repositories;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using SmartCoreHub.Core.SDK.Infrastructure.Data.Configurations;
using SmartCoreHub.Core.SDK.Infrastructure.Data.DependencyInjection;
using SmartCoreHub.Core.SDK.Infrastructure.Repositories.Generic;

namespace KinkConsentManager.Core.Service.API.DI;

/// <summary>
/// Categoria 4 — Persistência EF Core, proteção do histórico de migrations, migração assistida de dados e repositórios.
/// </summary>
public static class PersistenceAndRepositoriesExtensions
{
    /// <summary>
    /// Registra o <see cref="KinkConsentManagerDbContext"/>, o trigger de proteção de migrations,
    /// o assistente de migração de dados e todos os repositórios genéricos e de domínio.
    /// </summary>
    /// <param name="services">Coleção de serviços.</param>
    /// <param name="configuration">Configuração da aplicação.</param>
    /// <returns>A própria coleção <paramref name="services"/>.</returns>
    public static IServiceCollection AddKcmPersistenceAndRepositories(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        // Banco de dados (PostgreSQL/Supabase ou InMemory) e proteção do histórico de migrations
        services.AddDatabase(configuration);
        services.AddMigrationHistoryProtectionTrigger(KcmMigrationHistoryProtection.CreateOptions());

        // Assistente de migração/backfill de dados em lote (desligado por padrão)
        services.AddDataMigrationAssistant(configuration);

        // Repositório genérico e repositórios especializados de domínio
        services.AddScoped(typeof(IGenericRepository<>), typeof(KinkConsentManagerGenericRepository<>));
        services.AddScoped<IUserKinkRepository, UserKinkRepository>();
        services.AddScoped<IUserKinkAcceptedTermRepository, UserKinkAcceptedTermRepository>();
        services.AddScoped<IUserKinkRefreshTokenRepository, UserKinkRefreshTokenRepository>();
        services.AddScoped<IUserKinkExternalLoginRepository, UserKinkExternalLoginRepository>();
        services.AddScoped<IUserKinkChecklistRepository, UserKinkChecklistRepository>();
        services.AddScoped<IUserKinkChecklistShareRepository, UserKinkChecklistShareRepository>();
        services.AddScoped<IUserKinkProfileRepository, UserKinkProfileRepository>();

        return services;
    }
}
