using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Security;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Domain.ValueObjects;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;

namespace KinkConsentManager.Core.Service.Security;

/// <summary>
/// Implementação padrão de <see cref="IUserIdentityProtectionService"/> centralizando
/// blind indexes, HMAC com pepper versionado (<c>IIdentifierHasher</c>) e envelope AEAD <c>KCM1</c> de login.
/// </summary>
public sealed class UserIdentityProtectionService : IUserIdentityProtectionService
{
    private readonly IIdentifierHasher _hasher;
    private readonly IProfilePayloadProtector _profileProtector;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="UserIdentityProtectionService"/>.
    /// </summary>
    /// <param name="hasher">Hasher HMAC-SHA256 com pepper versionado.</param>
    /// <param name="profileProtector">Protetor AEAD de payloads de perfil e login.</param>
    public UserIdentityProtectionService(
        IIdentifierHasher hasher,
        IProfilePayloadProtector profileProtector)
    {
        _hasher = hasher ?? throw new ArgumentNullException(nameof(hasher));
        _profileProtector = profileProtector ?? throw new ArgumentNullException(nameof(profileProtector));
    }

    /// <inheritdoc />
    public IReadOnlyList<string> ComputeLoginBlindIndexes(string login)
    {
        if (string.IsNullOrWhiteSpace(login))
        {
            return Array.Empty<string>();
        }

        var normalized = login.Trim().ToLowerInvariant();
        return _hasher.AvailableVersions
            .Select(v => _hasher.Compute(KeyPurposes.Login, normalized, v))
            .ToArray();
    }

    /// <inheritdoc />
    public bool ApplyLoginProtection(UserKink user)
    {
        ArgumentNullException.ThrowIfNull(user);
        var trimmed = (user.Login ?? string.Empty).Trim();
        var normalized = trimmed.ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(normalized))
        {
            return false;
        }

        if (user.PayloadId == Guid.Empty)
        {
            user.PayloadId = Guid.NewGuid();
        }

        var version = _hasher.CurrentVersion;
        user.Login = trimmed;
        user.LoginUnProtected = trimmed.Length > 50 ? trimmed[..50] : trimmed;
        user.LoginBlindIndex = _hasher.Compute(KeyPurposes.Login, normalized, version);
        user.LoginBlindIndexVersion = (short)version;

        var context = EnvelopeAadContext.Create(KcmCryptoConventions.LoginKind, user.PayloadId, 0);
        user.LoginProtected = _profileProtector.ProtectText(trimmed, context, out var kekVersion);
        user.ProtectionFormat = 1;
        user.KekVersion = kekVersion;
        return true;
    }

    /// <inheritdoc />
    public string ReadLogin(UserKink user)
    {
        ArgumentNullException.ThrowIfNull(user);
        if (!string.IsNullOrEmpty(user.LoginProtected) && user.PayloadId != Guid.Empty)
        {
            var context = EnvelopeAadContext.Create(KcmCryptoConventions.LoginKind, user.PayloadId, 0);
            var decrypted = _profileProtector.UnprotectText(user.LoginProtected, context);
            user.Login = decrypted;
            return decrypted;
        }

        return user.Login;
    }

    /// <inheritdoc />
    public UserKink? HydrateLogin(UserKink? user)
    {
        if (user is not null && string.IsNullOrEmpty(user.Login) && !string.IsNullOrEmpty(user.LoginProtected))
        {
            ReadLogin(user);
        }

        return user;
    }

    /// <inheritdoc />
    public string ComputeLegacyEmailHash(Email email)
    {
        ArgumentNullException.ThrowIfNull(email);
        return EmailHashHelper.ComputeHash(email);
    }

    /// <inheritdoc />
    public IReadOnlyList<string> ComputePepperedEmailHashes(Email email)
    {
        ArgumentNullException.ThrowIfNull(email);
        return _hasher.AvailableVersions
            .Select(v => _hasher.Compute(KeyPurposes.Email, email.Value, v))
            .ToArray();
    }

    /// <inheritdoc />
    public (string Hash, short Version) ComputeCurrentPepperedEmailHash(Email email)
    {
        ArgumentNullException.ThrowIfNull(email);
        var version = _hasher.CurrentVersion;
        var hash = _hasher.Compute(KeyPurposes.Email, email.Value, version);
        return (hash, (short)version);
    }

    /// <inheritdoc />
    public bool ApplyEmailPepper(UserKink user, Email email)
    {
        ArgumentNullException.ThrowIfNull(user);
        ArgumentNullException.ThrowIfNull(email);

        var (hash, version) = ComputeCurrentPepperedEmailHash(email);
        var changed = !string.Equals(user.EmailHashPeppered, hash, StringComparison.Ordinal)
                      || user.EmailHashPepperedVersion != version;
        user.EmailHashPeppered = hash;
        user.EmailHashPepperedVersion = version;
        return changed;
    }

    /// <inheritdoc />
    public bool TryParseEmail(string candidate, out Email? email)
    {
        if (string.IsNullOrWhiteSpace(candidate))
        {
            email = null;
            return false;
        }

        try
        {
            email = new Email(candidate.Trim());
            return true;
        }
        catch (ArgumentException)
        {
            email = null;
            return false;
        }
        catch (FormatException)
        {
            email = null;
            return false;
        }
    }

    /// <inheritdoc />
    public string BuildExternalSubjectCanonicalInput(ExternalIdentityProvider provider, string providerSubject) =>
        $"{provider.ToString().ToLowerInvariant()}|{providerSubject}";

    /// <inheritdoc />
    public IReadOnlyList<string> ComputeExternalSubjectHashes(ExternalIdentityProvider provider, string providerSubject)
    {
        if (provider == ExternalIdentityProvider.None || string.IsNullOrWhiteSpace(providerSubject))
        {
            return Array.Empty<string>();
        }

        var canonical = BuildExternalSubjectCanonicalInput(provider, providerSubject);
        return _hasher.AvailableVersions
            .Select(v => _hasher.Compute(KeyPurposes.ExternalLogin, canonical, v))
            .ToArray();
    }

    /// <inheritdoc />
    public bool ApplyExternalSubjectHash(UserKinkExternalLogin link, string providerSubject)
    {
        ArgumentNullException.ThrowIfNull(link);
        if (string.IsNullOrWhiteSpace(providerSubject))
        {
            return false;
        }

        var version = _hasher.CurrentVersion;
        var hash = _hasher.Compute(
            KeyPurposes.ExternalLogin,
            BuildExternalSubjectCanonicalInput(link.Provider, providerSubject),
            version);

        var changed = link.ProviderSubjectHash != hash
                      || link.ProviderSubjectHashVersion != version;
        link.ProviderSubjectHash = hash;
        link.ProviderSubjectHashVersion = (short)version;
        return changed;
    }

    /// <inheritdoc />
    public bool ExternalSubjectMatches(UserKinkExternalLogin link, string providerSubject)
    {
        ArgumentNullException.ThrowIfNull(link);
        if (string.IsNullOrWhiteSpace(providerSubject) || string.IsNullOrEmpty(link.ProviderSubjectHash))
        {
            return false;
        }

        return _hasher.Verify(
            KeyPurposes.ExternalLogin,
            BuildExternalSubjectCanonicalInput(link.Provider, providerSubject),
            link.ProviderSubjectHash,
            link.ProviderSubjectHashVersion);
    }
}
