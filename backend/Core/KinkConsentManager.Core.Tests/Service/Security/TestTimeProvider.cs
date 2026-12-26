namespace KinkConsentManager.Core.Tests.Service.Security;

/// <summary>Provedor de tempo determinístico para testes unitários sem <c>Task.Delay</c>.</summary>
internal sealed class TestTimeProvider : TimeProvider
{
    private DateTimeOffset _now;

    public TestTimeProvider(DateTimeOffset initialUtc)
    {
        _now = initialUtc.ToUniversalTime();
    }

    public override DateTimeOffset GetUtcNow() => _now;

    public void Advance(TimeSpan delta) => _now = _now.Add(delta);
}
