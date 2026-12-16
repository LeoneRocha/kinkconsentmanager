using System.Security.Cryptography;
using KinkConsentManager.Core.Domain.DTOs.Compression;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Security;
using KinkConsentManager.Core.Service.Security;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Compression;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Domain.ValueObjects;
using SmartCoreHub.Core.SDK.Service.Compression.DI;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;
using SmartCoreHub.Core.SDK.Service.Security.Protection;

namespace KinkConsentManager.Core.Tests.Service.Security;

[TestFixture]
public sealed class UserIdentityProtectionServiceTests
{
    private ServiceProvider _compressionProvider = null!;
    private IVersionedKeyProvider _keyProviderV1 = null!;
    private IVersionedKeyProvider _keyProviderV2WithFallback = null!;
    private UserIdentityProtectionService _sutV1 = null!;
    private UserIdentityProtectionService _sutV2 = null!;

    [SetUp]
    public void SetUp()
    {
        var pepper1 = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        var pepper2 = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        var kek1 = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        var kek2 = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));

        var cryptoV1 = new CryptoKeyRingOptions
        {
            Pepper = new KeyRingOptions
            {
                CurrentVersion = 1,
                Keys = new Dictionary<string, string> { ["1"] = pepper1 }
            },
            Kek = new KeyRingOptions
            {
                CurrentVersion = 1,
                Keys = new Dictionary<string, string> { ["1"] = kek1 }
            }
        };

        var cryptoV2 = new CryptoKeyRingOptions
        {
            Pepper = new KeyRingOptions
            {
                CurrentVersion = 2,
                Keys = new Dictionary<string, string>
                {
                    ["1"] = pepper1,
                    ["2"] = pepper2
                }
            },
            Kek = new KeyRingOptions
            {
                CurrentVersion = 2,
                Keys = new Dictionary<string, string>
                {
                    ["1"] = kek1,
                    ["2"] = kek2
                }
            }
        };

        _compressionProvider = new ServiceCollection().AddCompressionServices().BuildServiceProvider();
        var compression = _compressionProvider.GetRequiredService<ICompressionService>();
        var compressionOptions = Options.Create(new ApplicationCompressionOptions());

        _keyProviderV1 = new ConfigurationVersionedKeyProvider(Options.Create(cryptoV1));
        _keyProviderV2WithFallback = new ConfigurationVersionedKeyProvider(Options.Create(cryptoV2));

        _sutV1 = new UserIdentityProtectionService(
            new IdentifierHasher(_keyProviderV1),
            new ProfilePayloadProtector(new EnvelopePayloadCipher(_keyProviderV1, compression, KcmCryptoConventions.CreateEnvelopeOptions()), compressionOptions));

        _sutV2 = new UserIdentityProtectionService(
            new IdentifierHasher(_keyProviderV2WithFallback),
            new ProfilePayloadProtector(new EnvelopePayloadCipher(_keyProviderV2WithFallback, compression, KcmCryptoConventions.CreateEnvelopeOptions()), compressionOptions));
    }

    [TearDown]
    public void TearDown() => _compressionProvider.Dispose();

    [TestCase("alex_silva")]
    [TestCase("ALEX_SILVA")]
    [TestCase("  Alex_Silva  ")]
    public void ComputeLoginBlindIndexes_ShouldNormalizeCaseAndWhitespace(string login)
    {
        var baseIndexes = _sutV1.ComputeLoginBlindIndexes("Alex_Silva");
        var variantIndexes = _sutV1.ComputeLoginBlindIndexes(login);

        baseIndexes.Should().HaveCount(1);
        baseIndexes[0].Should().HaveLength(64);
        variantIndexes.Should().Equal(baseIndexes);
    }

    [Test]
    public void ComputeLoginBlindIndexes_WhenBlank_ShouldReturnEmpty()
    {
        _sutV1.ComputeLoginBlindIndexes("").Should().BeEmpty();
        _sutV1.ComputeLoginBlindIndexes("   ").Should().BeEmpty();
    }

    [Test]
    public void ApplyLoginProtectionAndReadLogin_ShouldRoundTripAndRespectRotation()
    {
        var user = new UserKink { PayloadId = Guid.Empty };
        user.SetLogin("  Alex_Silva ");

        var applied = _sutV1.ApplyLoginProtection(user);

        using (Assert.EnterMultipleScope())
        {
            applied.Should().BeTrue();
            user.PayloadId.Should().NotBe(Guid.Empty);
            user.Login.Should().Be("Alex_Silva");
            user.LoginUnProtected.Should().Be("Alex_Silva");
            user.LoginBlindIndex.Should().HaveLength(64);
            user.LoginBlindIndexVersion.Should().Be(1);
            user.ProtectionFormat.Should().Be(1);
            user.KekVersion.Should().Be(1);
            user.LoginProtected.Should().StartWith("KCM1:");
        }

        // Simula nova carga do banco com Login [NotMapped] vazio.
        user.Login = string.Empty;
        var hydrated = _sutV2.HydrateLogin(user);

        hydrated.Should().BeSameAs(user);
        user.Login.Should().Be("Alex_Silva");

        var rotatedIndexes = _sutV2.ComputeLoginBlindIndexes("ALEX_SILVA");
        rotatedIndexes.Should().HaveCount(2);
        rotatedIndexes.Should().Contain(user.LoginBlindIndex!);
    }

    [Test]
    public void ApplyLoginProtection_WhenLoginIsBlank_ShouldReturnFalse()
    {
        var user = new UserKink();
        user.SetLogin("   ");

        _sutV1.ApplyLoginProtection(user).Should().BeFalse();
        user.LoginProtected.Should().BeNull();
    }

    [Test]
    public void HydrateLogin_WhenUserIsNullOrAlreadyHydrated_ShouldBeSafe()
    {
        _sutV1.HydrateLogin(null).Should().BeNull();

        var alreadySet = new UserKink { LoginProtected = "invalid-ciphertext", PayloadId = Guid.NewGuid() };
        alreadySet.SetLogin("AlreadyHydrated");

        _sutV1.HydrateLogin(alreadySet).Should().BeSameAs(alreadySet);
        alreadySet.Login.Should().Be("AlreadyHydrated");
    }

    [Test]
    public void ApplyEmailPepperAndHashes_ShouldPopulatePepperedFieldsBeIdempotentAndSupportRotation()
    {
        var email = new Email("Alex.Silva@Example.com");
        var user = new UserKink();
        user.SetEmail(email);

        var appliedV1 = _sutV1.ApplyEmailPepper(user, email);
        var hashV1 = user.EmailHashPeppered;
        var reappliedSameV1 = _sutV1.ApplyEmailPepper(user, email);

        using (Assert.EnterMultipleScope())
        {
            appliedV1.Should().BeTrue();
            reappliedSameV1.Should().BeFalse();
            user.EmailHash.Should().Be(_sutV1.ComputeLegacyEmailHash(email));
            hashV1.Should().HaveLength(64);
            user.EmailHashPepperedVersion.Should().Be(1);
        }

        var rotatedHashes = _sutV2.ComputePepperedEmailHashes(new Email("alex.silva@example.com"));
        rotatedHashes.Should().HaveCount(2);
        rotatedHashes.Should().Contain(hashV1!);

        var upgradedToV2 = _sutV2.ApplyEmailPepper(user, email);
        using (Assert.EnterMultipleScope())
        {
            upgradedToV2.Should().BeTrue();
            user.EmailHashPepperedVersion.Should().Be(2);
            user.EmailHashPeppered.Should().NotBe(hashV1);
        }
    }

    [TestCase("alex@example.com", true)]
    [TestCase("  ALEX.SILVA@EXAMPLE.COM  ", true)]
    [TestCase("", false)]
    [TestCase("   ", false)]
    [TestCase("foo@invalido", false)]
    [TestCase("@invalido", false)]
    [TestCase("foo@", false)]
    public void TryParseEmail_ShouldValidateSafelyWithoutThrowing(string candidate, bool expectedValid)
    {
        var ok = _sutV1.TryParseEmail(candidate, out var email);

        ok.Should().Be(expectedValid);
        if (expectedValid)
        {
            email.Should().NotBeNull();
        }
        else
        {
            email.Should().BeNull();
        }
    }

    [Test]
    public void ExternalSubjectMethods_ShouldHashVerifyAndHandleRotation()
    {
        var link = new UserKinkExternalLogin { Provider = ExternalIdentityProvider.Google };

        _sutV1.BuildExternalSubjectCanonicalInput(ExternalIdentityProvider.Google, "sub-123")
            .Should().Be("google|sub-123");

        _sutV1.ApplyExternalSubjectHash(link, "sub-123").Should().BeTrue();
        _sutV1.ApplyExternalSubjectHash(link, "sub-123").Should().BeFalse();

        using (Assert.EnterMultipleScope())
        {
            link.ProviderSubjectHash.Should().HaveLength(64);
            link.ProviderSubjectHashVersion.Should().Be(1);
            _sutV1.ExternalSubjectMatches(link, "sub-123").Should().BeTrue();
            _sutV1.ExternalSubjectMatches(link, "other-sub").Should().BeFalse();
            _sutV2.ExternalSubjectMatches(link, "sub-123").Should().BeTrue();
            _sutV2.ComputeExternalSubjectHashes(ExternalIdentityProvider.Google, "sub-123")
                .Should().Contain(link.ProviderSubjectHash);
            _sutV2.ComputeExternalSubjectHashes(ExternalIdentityProvider.None, "sub-123").Should().BeEmpty();
            _sutV2.ComputeExternalSubjectHashes(ExternalIdentityProvider.Google, " ").Should().BeEmpty();
        }
    }
}
