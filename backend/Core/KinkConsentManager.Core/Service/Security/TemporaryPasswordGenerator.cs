using System.Security.Cryptography;
using KinkConsentManager.Core.Domain.Interfaces.Services;

namespace KinkConsentManager.Core.Service.Security;

/// <summary>
/// Gerador criptográfico de senhas temporárias que sempre satisfazem a política do <c>PasswordValidator</c>
/// (maiúscula, minúscula, dígito, caractere especial, sem espaços, 8–100 caracteres).
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (B.4 senha aleatória; destino sugerido: SmartCoreHub.Core.SDK.Service.Security.RandomPasswordGenerator). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed class TemporaryPasswordGenerator : ITemporaryPasswordGenerator
{
    private const int MinimumLength = 8;
    private const int MaximumLength = 100;
    private const string Uppercase = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    private const string Lowercase = "abcdefghijkmnopqrstuvwxyz";
    private const string Digits = "23456789";
    private const string Specials = "!@#$%&*-_+=?";

    private static readonly string AllCharacters = Uppercase + Lowercase + Digits + Specials;

    /// <inheritdoc />
    public string Generate(int length)
    {
        var effectiveLength = Math.Clamp(length, MinimumLength, MaximumLength);
        var characters = new char[effectiveLength];

        characters[0] = Pick(Uppercase);
        characters[1] = Pick(Lowercase);
        characters[2] = Pick(Digits);
        characters[3] = Pick(Specials);

        for (var i = 4; i < effectiveLength; i++)
        {
            characters[i] = Pick(AllCharacters);
        }

        // Fisher-Yates com RNG criptográfico para não deixar as posições das classes previsíveis.
        for (var i = characters.Length - 1; i > 0; i--)
        {
            var j = RandomNumberGenerator.GetInt32(i + 1);
            (characters[i], characters[j]) = (characters[j], characters[i]);
        }

        return new string(characters);
    }

    private static char Pick(string alphabet) => alphabet[RandomNumberGenerator.GetInt32(alphabet.Length)];
}
