using SmartCoreHub.Core.SDK.Infrastructure.Data;
using SmartCoreHub.Core.SDK.Infrastructure.Data.Configurations;

namespace KinkConsentManager.Core.Infrastructure.Data.Configurations.Routines;

/// <summary>
/// Define a criação e remoção da trigger de proteção contra injeção e adulteração
/// na tabela de histórico de migrações do Entity Framework Core, delegando a geração DDL
/// ao <see cref="IMigrationHistoryProtectionAdapter"/> (pronto para futura promoção ao SDK).
/// </summary>
[Obsolete("Já existe no SmartCoreHub.Core.SDK publicado: use SmartCoreHub.Core.SDK.Infrastructure.Data.Configurations.Routines.ProtectMigrationsHistoryRoutineDefinition (informar schema kink_consent). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK001")]
public sealed class ProtectMigrationsHistoryRoutineDefinition : IDatabaseRoutineDefinition
{
    private readonly IMigrationHistoryProtectionAdapter _adapter;
    private readonly MigrationHistoryProtectionOptions _options;

    /// <summary>
    /// Inicializa a definição padrão configurada para o schema <c>kink_consent</c> (PostgreSQL/Supabase).
    /// </summary>
    public ProtectMigrationsHistoryRoutineDefinition()
        : this(
            new MigrationHistoryProtectionAdapter(),
            new MigrationHistoryProtectionOptions(
                KinkConsentManagerDbContext.DefaultSchema,
                EfMigrationsHistoryHelper.PostgreSqlTable))
    {
    }

    /// <summary>
    /// Inicializa a definição com adapter e opções explícitas para injeção via DI ou reutilização no SDK.
    /// </summary>
    /// <param name="adapter">Adapter gerador de DDL por provedor.</param>
    /// <param name="options">Opções de schema e nome da tabela de histórico.</param>
    public ProtectMigrationsHistoryRoutineDefinition(
        IMigrationHistoryProtectionAdapter adapter,
        MigrationHistoryProtectionOptions options)
    {
        _adapter = adapter ?? throw new ArgumentNullException(nameof(adapter));
        _options = options ?? throw new ArgumentNullException(nameof(options));
    }

    /// <summary>Identificador versionado e estável da definição.</summary>
    public string Id => "202611290100_ProtectMigrationsHistory_V1";

    /// <summary>Nome lógico da rotina de segurança criada no banco.</summary>
    public string Name => "ProtectMigrationsHistory";

    /// <inheritdoc />
    public IReadOnlyList<string> GetUpStatements(DatabaseProviderType provider) =>
        _adapter.BuildUpStatements(provider, _options);

    /// <inheritdoc />
    public IReadOnlyList<string> GetDownStatements(DatabaseProviderType provider) =>
        _adapter.BuildDownStatements(provider, _options);
}
