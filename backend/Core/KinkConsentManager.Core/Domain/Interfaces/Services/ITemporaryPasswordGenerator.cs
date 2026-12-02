namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Gera senhas temporárias criptograficamente seguras compatíveis com a política do <c>PasswordValidator</c>.
/// </summary>
public interface ITemporaryPasswordGenerator
{
    /// <summary>Gera uma senha temporária com o comprimento solicitado (mínimo efetivo de 8 caracteres).</summary>
    /// <param name="length">Comprimento desejado.</param>
    string Generate(int length);
}
