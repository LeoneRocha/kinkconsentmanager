using System.IO.Compression;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using KinkConsentManager.Core.Domain.DTOs.Compression;
using KinkConsentManager.Core.Domain.Security;
using KinkConsentManager.Core.Service.Security;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Compression;
using SmartCoreHub.Core.SDK.Service.Compression.DI;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;
using SmartCoreHub.Core.SDK.Service.Security.Protection;

namespace KinkConsentManager.Core.Tests.Service;

[TestFixture]
public sealed class ChecklistPayloadProtectorTests
{
    private ServiceProvider _serviceProvider = null!;
    private ICompressionService _compression = null!;

    [SetUp]
    public void SetUp()
    {
        var services = new ServiceCollection();
        services.AddCompressionServices();
        _serviceProvider = services.BuildServiceProvider();
        _compression = _serviceProvider.GetRequiredService<ICompressionService>();
    }

    [TearDown]
    public void TearDown()
    {
        _serviceProvider.Dispose();
    }

    [Test]
    public void ProtectEnvelopeAndUnprotect_WithZstd_ShouldRoundTripAndIsolateByContext()
    {
        var protector = CreateProtector();
        var ctx = EnvelopeAadContext.Create(KcmCryptoConventions.ChecklistKind, Guid.NewGuid(), 42);
        const string plainJson = "{\"item_bondage\":{\"primaryScale\":\"enjoy\",\"notes\":\"Ação segura e consensual\"}}";

        var protectedJson = protector.ProtectEnvelope(plainJson, ctx, out var kekVersion);
        var restoredJson = protector.Unprotect(protectedJson, ctx);

        kekVersion.Should().Be(1);
        using var parsed = JsonDocument.Parse(protectedJson);
        parsed.RootElement.ValueKind.Should().Be(JsonValueKind.String);
        parsed.RootElement.GetString().Should().StartWith(KcmCryptoConventions.EnvelopePrefix);
        protectedJson.Should().NotContain("item_bondage");
        protectedJson.Should().NotContain("Ação segura");
        restoredJson.Should().Be(plainJson);

        var wrongCtx = EnvelopeAadContext.Create(KcmCryptoConventions.ChecklistKind, Guid.NewGuid(), 42);
        var wrongAct = () => protector.Unprotect(protectedJson, wrongCtx);
        wrongAct.Should().Throw<PayloadUnreadableException>();
    }

    [Test]
    public void ProtectEnvelope_CalledTwiceOnSamePayload_ShouldProduceDifferentCiphertexts()
    {
        var protector = CreateProtector();
        var ctx = EnvelopeAadContext.Create(KcmCryptoConventions.ChecklistKind, Guid.NewGuid(), 7);
        const string plainJson = "{\"item_rope\":{\"primaryScale\":\"love\"}}";

        var first = protector.ProtectEnvelope(plainJson, ctx, out _);
        var second = protector.ProtectEnvelope(plainJson, ctx, out _);

        first.Should().NotBe(second);
        protector.Unprotect(first, ctx).Should().Be(plainJson);
        protector.Unprotect(second, ctx).Should().Be(plainJson);
    }

    [Test]
    public void ProtectEnvelope_WithLargeRepetitiveChecklist_ShouldCompressSignificantlyUsingZstd()
    {
        var protector = CreateProtector();
        var ctx = EnvelopeAadContext.Create(KcmCryptoConventions.ChecklistKind, Guid.NewGuid(), 9);
        var entries = Enumerable.Range(1, 200)
            .Select(i => $"\"item_{i:D3}\":{{\"primaryScale\":\"enjoy\",\"secondaryScale\":\"curious\",\"notes\":\"preferencia_{i % 5}\"}}");
        var largeJson = "{" + string.Join(",", entries) + "}";

        var protectedJson = protector.ProtectEnvelope(largeJson, ctx, out _);

        Encoding.UTF8.GetByteCount(protectedJson).Should().BeLessThan(Encoding.UTF8.GetByteCount(largeJson) / 2);
        protector.Unprotect(protectedJson, ctx).Should().Be(largeJson);
    }

    [Test]
    public void ProtectEnvelope_WhenCompressionAlgorithmIsNone_ShouldEncryptWithoutCompressing()
    {
        var protector = CreateProtector(new ApplicationCompressionOptions { Algorithm = ECompressionType.None });
        var ctx = EnvelopeAadContext.Create(KcmCryptoConventions.ChecklistKind, Guid.NewGuid(), 11);
        const string plainJson = "{\"item_1\":{\"primaryScale\":\"enjoy\"}}";

        var protectedJson = protector.ProtectEnvelope(plainJson, ctx, out _);
        var restoredJson = protector.Unprotect(protectedJson, ctx);

        restoredJson.Should().Be(plainJson);
    }

    [Test]
    public void Unprotect_WhenEnvelopeIsTamperedOrNotKcm1_ShouldThrowPayloadUnreadableException()
    {
        var protector = CreateProtector();
        var ctx = EnvelopeAadContext.Create(KcmCryptoConventions.ChecklistKind, Guid.NewGuid(), 15);
        var protectedJson = protector.ProtectEnvelope("{\"item_1\":{\"primaryScale\":\"limit\"}}", ctx, out _);

        var inner = JsonSerializer.Deserialize<string>(protectedJson)!;
        var raw = Convert.FromBase64String(inner[KcmCryptoConventions.EnvelopePrefix.Length..]);
        raw[^1] ^= 0xFF;
        var tamperedJson = JsonSerializer.Serialize(KcmCryptoConventions.EnvelopePrefix + Convert.ToBase64String(raw));

        var tamperAct = () => protector.Unprotect(tamperedJson, ctx);
        tamperAct.Should().Throw<PayloadUnreadableException>();

        var legacyAct = () => protector.Unprotect("{\"item_legacy\":{\"primaryScale\":\"curious\"}}", ctx);
        legacyAct.Should().Throw<PayloadUnreadableException>();
    }

    private ChecklistPayloadProtector CreateProtector(ApplicationCompressionOptions? compressionOptions = null)
    {
        var crypto = new CryptoKeyRingOptions
        {
            Pepper = new KeyRingOptions
            {
                CurrentVersion = 1,
                Keys = new Dictionary<string, string> { ["1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)) }
            },
            Kek = new KeyRingOptions
            {
                CurrentVersion = 1,
                Keys = new Dictionary<string, string> { ["1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)) }
            }
        };

        var keyProvider = new ConfigurationVersionedKeyProvider(Options.Create(crypto));
        var cipher = new EnvelopePayloadCipher(keyProvider, _compression, KcmCryptoConventions.CreateEnvelopeOptions());

        return new ChecklistPayloadProtector(
            Options.Create(compressionOptions ?? new ApplicationCompressionOptions
            {
                Algorithm = ECompressionType.Zstd,
                Level = CompressionLevel.Optimal
            }),
            cipher);
    }
}
