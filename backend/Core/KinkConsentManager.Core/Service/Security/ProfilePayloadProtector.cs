using System.Text;
using System.Text.Json;
using KinkConsentManager.Core.Domain.DTOs.Compression;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Domain.Security;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;
using SmartCoreHub.Core.SDK.Service.Security.Protection;

namespace KinkConsentManager.Core.Service.Security;

/// <summary>Implementação de <see cref="IProfilePayloadProtector"/> sobre <see cref="EnvelopePayloadCipher"/>.</summary>
public sealed class ProfilePayloadProtector : IProfilePayloadProtector
{
    private readonly EnvelopePayloadCipher _cipher;
    private readonly ApplicationCompressionOptions _compressionOptions;

    /// <summary>Inicializa o protetor de perfil.</summary>
    public ProfilePayloadProtector(
        EnvelopePayloadCipher cipher,
        IOptions<ApplicationCompressionOptions> compressionOptions)
    {
        _cipher = cipher ?? throw new ArgumentNullException(nameof(cipher));
        ArgumentNullException.ThrowIfNull(compressionOptions);
        _compressionOptions = compressionOptions.Value ?? new ApplicationCompressionOptions();
    }

    /// <inheritdoc />
    public string ProtectMetadata(UserKinkProfileMetadata metadata, long userKinkId, out short kekVersion)
    {
        ArgumentNullException.ThrowIfNull(metadata);
        var json = ProfileJsonPayloadSerializer.SerializeCompactJson(metadata);
        var context = BuildProfileContext(userKinkId);
        var envelope = _cipher.Encrypt(Encoding.UTF8.GetBytes(json), context, _compressionOptions.IsEnabled, out kekVersion);
        return JsonSerializer.Serialize(envelope);
    }

    /// <inheritdoc />
    public UserKinkProfileMetadata UnprotectMetadata(string storedProtected, long userKinkId)
    {
        var envelope = UnwrapJsonString(storedProtected);
        var bytes = _cipher.Decrypt(envelope, BuildProfileContext(userKinkId));
        var json = Encoding.UTF8.GetString(bytes);
        return ProfileJsonPayloadSerializer.Deserialize<UserKinkProfileMetadata>(json)
               ?? new UserKinkProfileMetadata();
    }

    /// <inheritdoc />
    public string ProtectSnapshot(SharedProfileSnapshot snapshot, Guid payloadId, long userKinkId, out short kekVersion)
    {
        ArgumentNullException.ThrowIfNull(snapshot);
        var json = ProfileJsonPayloadSerializer.SerializeCompactJson(snapshot);
        var context = EnvelopeAadContext.Create(KcmCryptoConventions.ProfileSnapshotKind, payloadId, userKinkId);
        var envelope = _cipher.Encrypt(Encoding.UTF8.GetBytes(json), context, _compressionOptions.IsEnabled, out kekVersion);
        return JsonSerializer.Serialize(envelope);
    }

    /// <inheritdoc />
    public SharedProfileSnapshot? UnprotectSnapshot(string storedProtected, Guid payloadId, long userKinkId)
    {
        var envelope = UnwrapJsonString(storedProtected);
        var context = EnvelopeAadContext.Create(KcmCryptoConventions.ProfileSnapshotKind, payloadId, userKinkId);
        var bytes = _cipher.Decrypt(envelope, context);
        var json = Encoding.UTF8.GetString(bytes);
        return ProfileJsonPayloadSerializer.Deserialize<SharedProfileSnapshot>(json);
    }

    /// <inheritdoc />
    public string ProtectText(string plainText, EnvelopeAadContext context, out short kekVersion)
    {
        ArgumentNullException.ThrowIfNull(plainText);
        return _cipher.Encrypt(Encoding.UTF8.GetBytes(plainText), context, compress: false, out kekVersion);
    }

    /// <inheritdoc />
    public string UnprotectText(string storedProtected, EnvelopeAadContext context)
    {
        var bytes = _cipher.Decrypt(storedProtected, context);
        return Encoding.UTF8.GetString(bytes);
    }

    private static EnvelopeAadContext BuildProfileContext(long userKinkId)
    {
        Span<byte> bytes = stackalloc byte[16];
        BitConverter.TryWriteBytes(bytes, userKinkId);
        return EnvelopeAadContext.Create(KcmCryptoConventions.ProfileKind, new Guid(bytes), userKinkId);
    }

    private static string UnwrapJsonString(string stored)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(stored);
        var trimmed = stored.Trim();
        return trimmed[0] == '"'
            ? JsonSerializer.Deserialize<string>(trimmed)
              ?? throw new PayloadUnreadableException("Stored protected payload cannot be null.")
            : trimmed;
    }
}
