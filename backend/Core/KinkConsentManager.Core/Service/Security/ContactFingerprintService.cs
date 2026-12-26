using System.Globalization;
using System.Net;
using System.Net.Sockets;
using System.Text;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Security;
using Microsoft.Extensions.Logging;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;

namespace KinkConsentManager.Core.Service.Security;

/// <summary>
/// Implementação padrão de <see cref="IContactFingerprintService"/> utilizando HMAC-SHA256
/// com pepper versionado (<see cref="IIdentifierHasher"/>) sem expor IP nem texto em logs.
/// </summary>
public sealed partial class ContactFingerprintService : IContactFingerprintService
{
    private const string UnknownIpKey = "unknown-ip";
    private const int ShortHashLength = 12;

    private readonly IIdentifierHasher _hasher;
    private readonly ILogger<ContactFingerprintService> _logger;

    /// <summary>Inicializa uma nova instância de <see cref="ContactFingerprintService"/>.</summary>
    /// <param name="hasher">Hasher HMAC com pepper versionado.</param>
    /// <param name="logger">Logger estruturado sem PII.</param>
    public ContactFingerprintService(
        IIdentifierHasher hasher,
        ILogger<ContactFingerprintService> logger)
    {
        _hasher = hasher ?? throw new ArgumentNullException(nameof(hasher));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    public string ComputeOriginHash(string? ipAddress)
    {
        var normalized = NormalizeIpAddress(ipAddress);
        return _hasher.Compute(KeyPurposes.ContactOrigin, normalized, _hasher.CurrentVersion);
    }

    /// <inheritdoc />
    public string ComputeOriginShortHash(string originHash)
    {
        if (string.IsNullOrEmpty(originHash))
        {
            return string.Empty;
        }

        return originHash.Length <= ShortHashLength ? originHash : originHash[..ShortHashLength];
    }

    /// <inheritdoc />
    public string ComputeContentHash(ContactSupportCategory category, string subject, string descriptionMarkdown)
    {
        var normalizedSubject = NormalizeText(subject);
        var normalizedDescription = NormalizeText(descriptionMarkdown);
        var canonical = $"{(int)category}|{normalizedSubject}|{normalizedDescription}";
        return _hasher.Compute(KeyPurposes.ContactContent, canonical, _hasher.CurrentVersion);
    }

    private string NormalizeIpAddress(string? ipAddress)
    {
        if (string.IsNullOrWhiteSpace(ipAddress) || !IPAddress.TryParse(ipAddress.Trim(), out var parsed))
        {
            LogUnknownIpFallback(_logger);
            return UnknownIpKey;
        }

        if (parsed.IsIPv4MappedToIPv6)
        {
            parsed = parsed.MapToIPv4();
        }

        if (parsed.AddressFamily == AddressFamily.InterNetworkV6)
        {
            var bytes = parsed.GetAddressBytes();
            for (var i = 8; i < bytes.Length; i++)
            {
                bytes[i] = 0;
            }

            return $"{new IPAddress(bytes)}/64";
        }

        return parsed.ToString();
    }

    /// <summary>
    /// Normaliza texto com Unicode NFKC, minúsculas invariantes, remoção de caracteres invisíveis
    /// (<see cref="UnicodeCategory.Format"/> e <see cref="UnicodeCategory.Control"/>) e espaços colapsados.
    /// </summary>
    internal static string NormalizeText(string? input)
    {
        if (string.IsNullOrWhiteSpace(input))
        {
            return string.Empty;
        }

        var nfkc = input.Normalize(NormalizationForm.FormKC).ToLowerInvariant();
        var builder = new StringBuilder(nfkc.Length);
        var pendingSpace = false;

        foreach (var rune in nfkc.EnumerateRunes())
        {
            var category = Rune.GetUnicodeCategory(rune);
            if (category is UnicodeCategory.Format or UnicodeCategory.Control)
            {
                if (rune.Value is '\r' or '\n' or '\t')
                {
                    pendingSpace = builder.Length > 0;
                }

                continue;
            }

            if (Rune.IsWhiteSpace(rune))
            {
                pendingSpace = builder.Length > 0;
                continue;
            }

            if (pendingSpace)
            {
                builder.Append(' ');
                pendingSpace = false;
            }

            builder.Append(rune.ToString());
        }

        return builder.ToString().Trim();
    }

    [LoggerMessage(
        EventId = 1,
        Level = LogLevel.Warning,
        Message = "Contact origin IP address is missing or invalid; falling back to shared unknown-ip bucket.")]
    private static partial void LogUnknownIpFallback(ILogger logger);
}
