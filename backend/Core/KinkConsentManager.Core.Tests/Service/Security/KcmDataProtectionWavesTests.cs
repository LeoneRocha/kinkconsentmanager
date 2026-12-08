using System.IO.Compression;
using System.Security.Cryptography;
using System.Text;
using NUnit.Framework;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.DTOs.Compression;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Domain.Security;
using KinkConsentManager.Core.Service.Security;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Moq;
using SmartCoreHub.Core.SDK.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Compression;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Security;
using SmartCoreHub.Core.SDK.Service.Compression.DI;
using SmartCoreHub.Core.SDK.Service.DependenciesCollection.Extensions;

namespace KinkConsentManager.Core.Tests.Service.Security;

[TestFixture]
public sealed class KcmDataProtectionWavesTests
{
    private static KcmCryptoOptions CreateValidCryptoOptions(int pepperVersion = 1, int kekVersion = 1)
    {
        var opts = new KcmCryptoOptions();
        for (var v = 1; v <= pepperVersion; v++)
        {
            opts.Pepper.Keys[v.ToString()] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        }

        for (var v = 1; v <= kekVersion; v++)
        {
            opts.Kek.Keys[v.ToString()] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        }

        opts.Pepper.CurrentVersion = pepperVersion;
        opts.Kek.CurrentVersion = kekVersion;
        return opts;
    }

    [Test]
    public void ConfigurationVersionedKeyProvider_ShouldWrapUnwrapDekAndSeparateHkdfPurposes()
    {
        var provider = new ConfigurationVersionedKeyProvider(Options.Create(CreateValidCryptoOptions(2, 2)));
        provider.ValidateConfiguration();

        var dek = RandomNumberGenerator.GetBytes(32);
        var wrapped = provider.WrapDek(dek, out var kv);
        kv.Should().Be(2);
        wrapped.Should().HaveCount(IVersionedKeyProvider.WrappedDekLength);

        var unwrapped = provider.UnwrapDek(wrapped, kv);
        unwrapped.Should().Equal(dek);

        var kEmail = provider.DerivePepperKey(1, KeyPurposes.Email);
        var kLogin = provider.DerivePepperKey(1, KeyPurposes.Login);
        kEmail.Should().NotEqual(kLogin);
    }

    [Test]
    public void ConfigurationVersionedKeyProvider_WhenCurrentVersionMissing_ShouldThrowInvalidOperation()
    {
        var opts = new KcmCryptoOptions();
        opts.Pepper.CurrentVersion = 2;
        opts.Pepper.Keys["1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));

        var provider = new ConfigurationVersionedKeyProvider(Options.Create(opts));
        Action act = () => provider.ValidateConfiguration();
        act.Should().Throw<InvalidOperationException>();
    }

    [Test]
    public void IdentifierHasher_ShouldProduceDeterministic64HexAndRejectWrongVersionOrInput()
    {
        var provider = new ConfigurationVersionedKeyProvider(Options.Create(CreateValidCryptoOptions(2, 1)));
        var hasher = new IdentifierHasher(provider);

        var hashGoogle = hasher.Compute(KeyPurposes.ExternalLogin, "google|abc-123");
        var hashMs = hasher.Compute(KeyPurposes.ExternalLogin, "microsoft|abc-123");

        hashGoogle.Should().HaveLength(64);
        hashGoogle.Should().NotBe(hashMs);
        hasher.Verify(KeyPurposes.ExternalLogin, "google|abc-123", hashGoogle, 2).Should().BeTrue();
        hasher.Verify(KeyPurposes.ExternalLogin, "google|abc-123", hashGoogle, 1).Should().BeFalse();
    }

    [Test]
    public void EnvelopePayloadCipher_ShouldRoundTripAndRejectTamperingOrWrongAad()
    {
        var provider = new ConfigurationVersionedKeyProvider(Options.Create(CreateValidCryptoOptions()));
        using var sp = new ServiceCollection().AddCompressionServices().BuildServiceProvider();
        var compression = sp.GetRequiredService<ICompressionService>();
        var cipher = new EnvelopePayloadCipher(provider, compression);

        var ctx = new PayloadContext(PayloadContext.ChecklistKind, Guid.NewGuid(), 42);
        var plain = "{\"item_1\":3,\"note\":\"safe\"}";

        var envelope = cipher.Encrypt(Encoding.UTF8.GetBytes(plain), ctx, compress: true, out var kv);
        envelope.Should().StartWith(EnvelopePayloadCipher.Prefix);
        kv.Should().Be(1);

        var decrypted = Encoding.UTF8.GetString(cipher.Decrypt(envelope, ctx));
        decrypted.Should().Be(plain);

        // Wrong AAD (copied to another row) must fail authentication
        var wrongCtx = new PayloadContext(PayloadContext.ChecklistKind, Guid.NewGuid(), 42);
        Action wrongAad = () => cipher.Decrypt(envelope, wrongCtx);
        wrongAad.Should().Throw<PayloadUnreadableException>();

        // 1-byte tamper must fail
        var raw = Convert.FromBase64String(envelope[EnvelopePayloadCipher.Prefix.Length..]);
        raw[^1] ^= 0xFF;
        var tampered = EnvelopePayloadCipher.Prefix + Convert.ToBase64String(raw);
        Action tamperAct = () => cipher.Decrypt(tampered, ctx);
        tamperAct.Should().Throw<PayloadUnreadableException>();
    }

    [Test]
    public void LegacyPayloadReader_ShouldReadPlainJsonZstdAndV0Encrypted()
    {
        using var sp = new ServiceCollection()
            .AddSingleton<IConfiguration>(new ConfigurationBuilder().Build())
            .AddCompressionServices()
            .AddCoreCrypto()
            .BuildServiceProvider();
        var crypto = sp.GetRequiredService<ICryptoService>();
        var compression = sp.GetRequiredService<ICompressionService>();
        var v0Key = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        var reader = new LegacyPayloadReader(crypto, compression, v0Key);

        const string sample = "{\"a\":1}";
        reader.Read(sample).Should().Be(sample);

        var zstdBytes = compression.Compress(Encoding.UTF8.GetBytes(sample), ECompressionType.Zstd, CompressionLevel.Optimal);
        reader.Read($"\"{Convert.ToBase64String(zstdBytes)}\"").Should().Be(sample);

        var v0Encrypted = crypto.EncryptBytes(zstdBytes, v0Key, ECryptoServiceType.AesGcm);
        reader.Read($"\"{Convert.ToBase64String(v0Encrypted)}\"").Should().Be(sample);
    }

    [Test]
    public void ProfilePayloadProtector_ShouldEncryptMetadataSnapshotAndLoginWithStableAad()
    {
        var provider = new ConfigurationVersionedKeyProvider(Options.Create(CreateValidCryptoOptions()));
        using var sp = new ServiceCollection().AddCompressionServices().BuildServiceProvider();
        var compression = sp.GetRequiredService<ICompressionService>();
        var cipher = new EnvelopePayloadCipher(provider, compression);
        var protector = new ProfilePayloadProtector(cipher, Options.Create(new ApplicationCompressionOptions()));

        var meta = new UserKinkProfileMetadata { Roles = ["Switch"] };
        var protectedMeta = protector.ProtectMetadata(meta, 77, out var kv);
        kv.Should().Be(1);
        protector.UnprotectMetadata(protectedMeta, 77).Roles.Should().Contain("Switch");

        var payloadId = Guid.NewGuid();
        var loginCtx = new PayloadContext(PayloadContext.LoginKind, payloadId, 0);
        var protectedLogin = protector.ProtectText("Alice", loginCtx, out _);
        protector.UnprotectText(protectedLogin, loginCtx).Should().Be("Alice");
    }
}
