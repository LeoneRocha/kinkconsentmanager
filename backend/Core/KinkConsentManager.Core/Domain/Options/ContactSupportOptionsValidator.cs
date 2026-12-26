using Microsoft.Extensions.Options;

namespace KinkConsentManager.Core.Domain.Options;

/// <summary>Valida <see cref="ContactSupportOptions"/> na inicialização da aplicação.</summary>
public sealed class ContactSupportOptionsValidator : IValidateOptions<ContactSupportOptions>
{
    /// <inheritdoc />
    public ValidateOptionsResult Validate(string? name, ContactSupportOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);

        var failures = new List<string>();
        var section = ContactSupportOptions.SectionName;

        ValidateTexts(section, options, failures);
        ValidateChallenge(section, options, failures);
        ValidateDuplicateControl(section, options, failures);
        ValidateDispatch(section, options, failures);
        ValidateHourlyLimits(section, options, failures);

        if (options.Images is null)
        {
            failures.Add($"{section}:Images must not be null.");
        }
        else
        {
            ValidateImages(section, options.Images, failures);
        }

        return failures.Count == 0 ? ValidateOptionsResult.Success : ValidateOptionsResult.Fail(failures);
    }

    private static void ValidateTexts(string section, ContactSupportOptions options, List<string> failures)
    {
        if (string.IsNullOrWhiteSpace(options.TemplateKey))
        {
            failures.Add($"{section}:TemplateKey must not be empty.");
        }

        if (string.IsNullOrWhiteSpace(options.SupportEmailFallback))
        {
            failures.Add($"{section}:SupportEmailFallback must not be empty.");
        }

        if (string.IsNullOrWhiteSpace(options.EmailCultureCode))
        {
            failures.Add($"{section}:EmailCultureCode must not be empty.");
        }
    }

    private static void ValidateChallenge(string section, ContactSupportOptions options, List<string> failures)
    {
        if (options.ChallengeMaxNumber <= 0)
        {
            failures.Add($"{section}:ChallengeMaxNumber must be greater than 0.");
        }

        if (options.ChallengeTtlSeconds <= 0)
        {
            failures.Add($"{section}:ChallengeTtlSeconds must be greater than 0.");
        }

        if (options.MinSubmitElapsedSeconds < 0 || options.MinSubmitElapsedSeconds > options.ChallengeTtlSeconds)
        {
            failures.Add($"{section}:MinSubmitElapsedSeconds must be between 0 and ChallengeTtlSeconds.");
        }
    }

    private static void ValidateDuplicateControl(string section, ContactSupportOptions options, List<string> failures)
    {
        if (options.DuplicateWindowSeconds < 1)
        {
            failures.Add($"{section}:DuplicateWindowSeconds must be at least 1.");
        }

        if (options.MaxDuplicateSubmissionsPerWindow < 1)
        {
            failures.Add($"{section}:MaxDuplicateSubmissionsPerWindow must be at least 1.");
        }

        if (options.MaxTrackedKeys < 1)
        {
            failures.Add($"{section}:MaxTrackedKeys must be at least 1.");
        }
    }

    private static void ValidateDispatch(string section, ContactSupportOptions options, List<string> failures)
    {
        if (options.DispatchTimeoutSeconds is < 1 or > 60)
        {
            failures.Add($"{section}:DispatchTimeoutSeconds must be between 1 and 60.");
        }

        if (options.DispatchRetryCount < 0)
        {
            failures.Add($"{section}:DispatchRetryCount must be 0 or greater.");
        }

        if (options.DispatchRetryDelaySeconds < 0)
        {
            failures.Add($"{section}:DispatchRetryDelaySeconds must be 0 or greater.");
        }
    }

    private static void ValidateHourlyLimits(string section, ContactSupportOptions options, List<string> failures)
    {
        if (options.OriginHourlyLimit < 1)
        {
            failures.Add($"{section}:OriginHourlyLimit must be at least 1.");
        }

        if (options.GlobalHourlyLimit < 1)
        {
            failures.Add($"{section}:GlobalHourlyLimit must be at least 1.");
        }
    }

    private static void ValidateImages(string section, ContactImageOptions images, List<string> failures)
    {
        if (images.Enabled)
        {
            failures.Add($"{section}:Images:Enabled must be false: the contact e-mail is sent as plain text and image delivery requires attachment support in SmartCoreHub.");
        }

        if (images.MaxCount is < 1 or > 3)
        {
            failures.Add($"{section}:Images:MaxCount must be between 1 and 3.");
        }

        if (images.MaxTotalBytes is < 1 or > 900_000)
        {
            failures.Add($"{section}:Images:MaxTotalBytes must be between 1 and 900000.");
        }

        if (images.MaxConcurrentProcessing < 1)
        {
            failures.Add($"{section}:Images:MaxConcurrentProcessing must be at least 1.");
        }

        if (images.ProcessingTimeoutSeconds < 1)
        {
            failures.Add($"{section}:Images:ProcessingTimeoutSeconds must be at least 1.");
        }
    }
}
