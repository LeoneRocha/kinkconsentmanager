using KinkConsentManager.Core.Domain.Enums;
using Microsoft.Extensions.Options;

namespace KinkConsentManager.Core.Domain.Options;

/// <summary>Valida <see cref="TermsOfUseOptions"/> na subida da API: versões conhecidas e mínima não maior que a vigente.</summary>
public sealed class TermsOfUseOptionsValidator : IValidateOptions<TermsOfUseOptions>
{
    /// <inheritdoc />
    public ValidateOptionsResult Validate(string? name, TermsOfUseOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);

        var current = options.ResolveCurrentVersion();
        var minimum = options.ResolveMinimumRequiredVersion();
        var failures = new List<string>();

        if (current == TermsConsentVersionType.None)
        {
            failures.Add($"{TermsOfUseOptions.SectionName}:CurrentVersion '{options.CurrentVersion}' is not a known terms version.");
        }

        if (minimum == TermsConsentVersionType.None)
        {
            failures.Add($"{TermsOfUseOptions.SectionName}:MinimumRequiredVersion '{options.MinimumRequiredVersion}' is not a known terms version.");
        }

        if (current != TermsConsentVersionType.None && minimum > current)
        {
            failures.Add($"{TermsOfUseOptions.SectionName}:MinimumRequiredVersion must not be greater than CurrentVersion.");
        }

        return failures.Count == 0 ? ValidateOptionsResult.Success : ValidateOptionsResult.Fail(failures);
    }
}
