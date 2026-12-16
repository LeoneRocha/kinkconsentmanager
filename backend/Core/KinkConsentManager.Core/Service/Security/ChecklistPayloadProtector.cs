using System.Text;
using System.Text.Json;
using KinkConsentManager.Core.Domain.DTOs.Compression;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Security;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;
using SmartCoreHub.Core.SDK.Service.Security.Protection;

namespace KinkConsentManager.Core.Service.Security;

/// <summary>
/// Proteção em repouso dos checklists utilizando exclusivamente o envelope <c>KCM1</c>
/// (DEK por registro embrulhada por KEK versionada + compressão de <c>Compression</c>).
/// </summary>
public sealed class ChecklistPayloadProtector : IChecklistPayloadProtector
{
    private readonly ApplicationCompressionOptions _compressionOptions;
    private readonly EnvelopePayloadCipher _envelopeCipher;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="ChecklistPayloadProtector"/>.
    /// </summary>
    /// <param name="compressionOptions">Definição única de compressão da aplicação (seção <c>Compression</c>).</param>
    /// <param name="envelopeCipher">Cifrador do envelope <c>KCM1</c>.</param>
    public ChecklistPayloadProtector(
        IOptions<ApplicationCompressionOptions> compressionOptions,
        EnvelopePayloadCipher envelopeCipher)
    {
        ArgumentNullException.ThrowIfNull(compressionOptions);
        _compressionOptions = compressionOptions.Value ?? new ApplicationCompressionOptions();
        _envelopeCipher = envelopeCipher ?? throw new ArgumentNullException(nameof(envelopeCipher));
    }

    /// <inheritdoc />
    public string ProtectEnvelope(string plainAnswersJson, EnvelopeAadContext context, out short kekVersion)
    {
        ArgumentNullException.ThrowIfNull(plainAnswersJson);

        var envelope = _envelopeCipher.Encrypt(
            Encoding.UTF8.GetBytes(plainAnswersJson),
            context,
            _compressionOptions.IsEnabled,
            out kekVersion);
        return JsonSerializer.Serialize(envelope);
    }

    /// <inheritdoc />
    public string Unprotect(string storedAnswersJson, EnvelopeAadContext context)
    {
        ArgumentNullException.ThrowIfNull(storedAnswersJson);
        var trimmed = storedAnswersJson.Trim();
        if (trimmed.Length == 0)
        {
            return storedAnswersJson;
        }

        if (trimmed[0] == '"')
        {
            var inner = JsonSerializer.Deserialize<string>(trimmed);
            if (EnvelopePayloadCipher.IsEnvelope(inner, KcmCryptoConventions.EnvelopePrefix))
            {
                return Encoding.UTF8.GetString(_envelopeCipher.Decrypt(inner!, context));
            }
        }
        else if (EnvelopePayloadCipher.IsEnvelope(trimmed, KcmCryptoConventions.EnvelopePrefix))
        {
            return Encoding.UTF8.GetString(_envelopeCipher.Decrypt(trimmed, context));
        }

        throw new PayloadUnreadableException("Stored checklist payload is not a valid KCM1 envelope.");
    }
}
