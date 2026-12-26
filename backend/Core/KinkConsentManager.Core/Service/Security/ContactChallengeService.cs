using System.Security.Cryptography;
using System.Text;
using KinkConsentManager.Core.Domain.DTOs.Contact;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Domain.Security;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;

namespace KinkConsentManager.Core.Service.Security;

/// <summary>
/// Implementação de <see cref="IContactChallengeService"/> utilizando prova de trabalho SHA-256
/// com fórmula canônica <c>SHA-256(UTF8("{salt}:{number}"))</c> em hexadecimal minúsculo
/// e assinatura HMAC-SHA256 versionada via <see cref="IIdentifierHasher"/>.
/// </summary>
public sealed class ContactChallengeService : IContactChallengeService
{
    /// <summary>Algoritmo público utilizado no desafio de prova de trabalho.</summary>
    public const string HashAlgorithmName = "SHA-256";

    private const int SaltByteLength = 16;

    private readonly IIdentifierHasher _hasher;
    private readonly ContactSupportOptions _options;
    private readonly TimeProvider _timeProvider;

    /// <summary>Inicializa uma nova instância de <see cref="ContactChallengeService"/>.</summary>
    /// <param name="hasher">Hasher HMAC com pepper versionado.</param>
    /// <param name="options">Opções do formulário de contato.</param>
    /// <param name="timeProvider">Provedor de tempo (opcional; usa <see cref="TimeProvider.System"/> por padrão).</param>
    public ContactChallengeService(
        IIdentifierHasher hasher,
        IOptions<ContactSupportOptions> options,
        TimeProvider? timeProvider = null)
    {
        _hasher = hasher ?? throw new ArgumentNullException(nameof(hasher));
        ArgumentNullException.ThrowIfNull(options);
        _options = options.Value ?? throw new ArgumentNullException(nameof(options));
        _timeProvider = timeProvider ?? TimeProvider.System;
    }

    /// <inheritdoc />
    public ContactChallengeResponseDto Issue()
    {
        var saltBytes = new byte[SaltByteLength];
        try
        {
            RandomNumberGenerator.Fill(saltBytes);
            var salt = Convert.ToHexStringLower(saltBytes);
            var maxNumber = _options.ChallengeMaxNumber;
            var secretNumber = RandomNumberGenerator.GetInt32(1, maxNumber + 1);
            var challenge = ComputeChallengeHash(salt, secretNumber);

            var issuedAtUtc = _timeProvider.GetUtcNow();
            var expiresAtUtc = issuedAtUtc.AddSeconds(_options.ChallengeTtlSeconds);
            var pepperVersion = _hasher.CurrentVersion;
            var canonicalPayload = BuildCanonicalPayload(
                HashAlgorithmName,
                salt,
                challenge,
                maxNumber,
                issuedAtUtc,
                expiresAtUtc,
                pepperVersion);

            var signature = _hasher.Compute(KeyPurposes.ContactChallenge, canonicalPayload, pepperVersion);

            return new ContactChallengeResponseDto
            {
                Algorithm = HashAlgorithmName,
                Challenge = challenge,
                Salt = salt,
                MaxNumber = maxNumber,
                IssuedAtUtc = issuedAtUtc,
                ExpiresAtUtc = expiresAtUtc,
                PepperVersion = pepperVersion,
                Signature = signature,
                ImagesEnabled = _options.Images.Enabled
            };
        }
        finally
        {
            CryptographicOperations.ZeroMemory(saltBytes);
        }
    }

    /// <inheritdoc />
    public ContactChallengeValidationStatus Validate(ContactChallengeSolutionDto? solution)
    {
        if (!HasValidShape(solution))
        {
            return ContactChallengeValidationStatus.Invalid;
        }

        var safeSolution = solution!;
        if (!_hasher.AvailableVersions.Contains(safeSolution.PepperVersion))
        {
            return ContactChallengeValidationStatus.Invalid;
        }

        var canonicalPayload = BuildCanonicalPayload(
            safeSolution.Algorithm,
            safeSolution.Salt,
            safeSolution.Challenge,
            safeSolution.MaxNumber,
            safeSolution.IssuedAtUtc,
            safeSolution.ExpiresAtUtc,
            safeSolution.PepperVersion);

        var expectedSignature = _hasher.Compute(KeyPurposes.ContactChallenge, canonicalPayload, safeSolution.PepperVersion);
        if (!FixedTimeEqualsIgnoreCase(expectedSignature, safeSolution.Signature))
        {
            return ContactChallengeValidationStatus.Invalid;
        }

        var now = _timeProvider.GetUtcNow();
        if (now > safeSolution.ExpiresAtUtc)
        {
            return ContactChallengeValidationStatus.Expired;
        }

        if (now - safeSolution.IssuedAtUtc < TimeSpan.FromSeconds(_options.MinSubmitElapsedSeconds))
        {
            return ContactChallengeValidationStatus.TooFast;
        }

        if (safeSolution.Number < 1 || safeSolution.Number > safeSolution.MaxNumber)
        {
            return ContactChallengeValidationStatus.Invalid;
        }

        var computedChallenge = ComputeChallengeHash(safeSolution.Salt, safeSolution.Number);
        if (!FixedTimeEqualsIgnoreCase(computedChallenge, safeSolution.Challenge))
        {
            return ContactChallengeValidationStatus.Invalid;
        }

        return ContactChallengeValidationStatus.Valid;
    }

    /// <summary>
    /// Calcula o desafio SHA-256 em hexadecimal minúsculo usando a fórmula canônica
    /// <c>SHA-256(UTF8("{salt}:{number}"))</c>.
    /// </summary>
    /// <param name="salt">Salt hexadecimal.</param>
    /// <param name="number">Número inteiro positivo da prova de trabalho.</param>
    /// <returns>Hash SHA-256 hexadecimal em minúsculas.</returns>
    public static string ComputeChallengeHash(string salt, int number)
    {
        var inputBytes = Encoding.UTF8.GetBytes($"{salt}:{number}");
        Span<byte> hashBytes = stackalloc byte[SHA256.HashSizeInBytes];
        try
        {
            SHA256.HashData(inputBytes, hashBytes);
            return Convert.ToHexStringLower(hashBytes);
        }
        finally
        {
            CryptographicOperations.ZeroMemory(inputBytes);
            CryptographicOperations.ZeroMemory(hashBytes);
        }
    }

    private static bool HasValidShape(ContactChallengeSolutionDto? solution)
    {
        if (solution is null)
        {
            return false;
        }

        return string.Equals(solution.Algorithm, HashAlgorithmName, StringComparison.Ordinal) &&
               !string.IsNullOrWhiteSpace(solution.Salt) &&
               !string.IsNullOrWhiteSpace(solution.Challenge) &&
               !string.IsNullOrWhiteSpace(solution.Signature) &&
               solution.MaxNumber > 0 &&
               solution.PepperVersion >= 1 &&
               solution.ExpiresAtUtc > solution.IssuedAtUtc;
    }

    private static string BuildCanonicalPayload(
        string algorithm,
        string salt,
        string challenge,
        int maxNumber,
        DateTimeOffset issuedAtUtc,
        DateTimeOffset expiresAtUtc,
        int pepperVersion) =>
        $"{algorithm}|{salt}|{challenge}|{maxNumber}|{issuedAtUtc.ToUnixTimeMilliseconds()}|{expiresAtUtc.ToUnixTimeMilliseconds()}|{pepperVersion}";

    private static bool FixedTimeEqualsIgnoreCase(string expected, string actual)
    {
        var expectedBytes = Encoding.UTF8.GetBytes(expected.Trim().ToLowerInvariant());
        var actualBytes = Encoding.UTF8.GetBytes(actual.Trim().ToLowerInvariant());
        return expectedBytes.Length == actualBytes.Length &&
               CryptographicOperations.FixedTimeEquals(expectedBytes, actualBytes);
    }
}
