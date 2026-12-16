using System.Security.Cryptography;
using KinkConsentManager.Core.Domain.Security;
using KinkConsentManager.Core.Service.Security;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.Hosting;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;
using SmartCoreHub.Core.SDK.Infrastructure.Data.Migrations.Assistant;

namespace KinkConsentManager.Core.Infrastructure.Migrations.Assistant.Kcm;

/// <summary>
/// Valida (e, somente em Development quando explicitamente autorizado por <c>GenerateMissingKeysInDevelopment</c>,
/// gera em memória para bootstrap local) as chaves Pepper e KEK antes dos steps de migração.
/// Nunca registra material criptográfico em log e nunca sobrescreve chaves existentes.
/// </summary>
public sealed class KcmCryptoKeyBootstrap : IDataMigrationKeyBootstrap
{
    private readonly IVersionedKeyProvider _keyProvider;
    private readonly IOptions<CryptoKeyRingOptions> _cryptoOptions;
    private readonly IOptions<DataMigrationOptions> _migrationOptions;
    private readonly IHostEnvironment? _hostEnvironment;

    /// <summary>Inicializa o bootstrap de chaves do KCM.</summary>
    public KcmCryptoKeyBootstrap(
        IVersionedKeyProvider keyProvider,
        IOptions<CryptoKeyRingOptions> cryptoOptions,
        IOptions<DataMigrationOptions> migrationOptions,
        IHostEnvironment? hostEnvironment = null)
    {
        _keyProvider = keyProvider ?? throw new ArgumentNullException(nameof(keyProvider));
        ArgumentNullException.ThrowIfNull(cryptoOptions);
        ArgumentNullException.ThrowIfNull(migrationOptions);
        _cryptoOptions = cryptoOptions;
        _migrationOptions = migrationOptions;
        _hostEnvironment = hostEnvironment;
    }

    /// <inheritdoc />
    public Task<KeyBootstrapResult> EnsureReadyAsync(
        DataMigrationContext context,
        CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        var generated = false;
        if (_migrationOptions.Value.GenerateMissingKeysInDevelopment
            && _hostEnvironment?.IsDevelopment() == true)
        {
            generated = TryPopulateMissingDevelopmentKeys(_cryptoOptions.Value);
        }

        try
        {
            _keyProvider.ValidateConfiguration();
        }
        catch (InvalidOperationException ex)
        {
            return Task.FromResult(new KeyBootstrapResult(false, ex.Message, generated));
        }

        return Task.FromResult(new KeyBootstrapResult(true, "KcmCrypto Pepper/KEK validated.", generated));
    }

    private static bool TryPopulateMissingDevelopmentKeys(CryptoKeyRingOptions crypto)
    {
        var changed = false;
        if (crypto.Pepper.CurrentVersion <= 0 || !crypto.Pepper.Keys.ContainsKey("1"))
        {
            crypto.Pepper.CurrentVersion = 1;
            crypto.Pepper.Keys["1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
            changed = true;
        }

        if (crypto.Kek.CurrentVersion <= 0 || !crypto.Kek.Keys.ContainsKey("1"))
        {
            crypto.Kek.CurrentVersion = 1;
            crypto.Kek.Keys["1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
            changed = true;
        }

        return changed;
    }
}
