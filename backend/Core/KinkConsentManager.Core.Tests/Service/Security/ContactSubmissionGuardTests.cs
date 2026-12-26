using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Service.Security;
using Microsoft.Extensions.Options;
using NUnit.Framework;

namespace KinkConsentManager.Core.Tests.Service.Security;

[TestFixture]
public sealed class ContactSubmissionGuardTests
{
    private static readonly DateTimeOffset BaseTime = new(2026, 12, 26, 18, 0, 0, TimeSpan.Zero);

    [Test]
    public void TryReserve_WhenThreeSubmissionsThenFourth_ShouldAllowThreeAndBlockFourthWithValidRetryAfter()
    {
        // Cenário: 3 envios iguais dentro da janela de 60 s seguidos por um 4º envio.
        // Objetivo: Permitir os 3 primeiros e bloquear o 4º com RetryAfterSeconds entre 1 e 60.
        var clock = new TestTimeProvider(BaseTime);
        var sut = CreateGuard(clock);

        var r1 = sut.TryReserve("origin-1", "content-1");
        clock.Advance(TimeSpan.FromSeconds(5));
        var r2 = sut.TryReserve("origin-1", "content-1");
        clock.Advance(TimeSpan.FromSeconds(5));
        var r3 = sut.TryReserve("origin-1", "content-1");
        clock.Advance(TimeSpan.FromSeconds(3));
        var r4 = sut.TryReserve("origin-1", "content-1");

        r1.IsAllowed.Should().BeTrue();
        r2.IsAllowed.Should().BeTrue();
        r3.IsAllowed.Should().BeTrue();
        r4.IsAllowed.Should().BeFalse();
        r4.IsGlobalLimitExceeded.Should().BeFalse();
        r4.RetryAfterSeconds.Should().Be(47);
    }

    [Test]
    public async Task TryReserve_WhenTenConcurrentRequests_ShouldAllowAtMostThree()
    {
        // Cenário: 10 requisições simultâneas com mesma origem e mesmo conteúdo.
        // Objetivo: Garantir atomicidade sob lock permitindo exatamente 3 reservas.
        var clock = new TestTimeProvider(BaseTime);
        var sut = CreateGuard(clock);

        var tasks = Enumerable.Range(0, 10)
            .Select(_ => Task.Run(() => sut.TryReserve("origin-race", "content-race")));
        var results = await Task.WhenAll(tasks);

        results.Count(r => r.IsAllowed).Should().Be(3);
        results.Count(r => !r.IsAllowed).Should().Be(7);
    }

    [Test]
    public void TryReserve_WhenBlockedAttemptOccurs_ShouldNotRenewWindow()
    {
        // Cenário: Após atingir 3 envios, ocorrem tentativas bloqueadas e o relógio avança até 60 s do 1º envio.
        // Objetivo: Tentativas bloqueadas não renovam a janela móvel.
        var clock = new TestTimeProvider(BaseTime);
        var sut = CreateGuard(clock);

        sut.TryReserve("origin-1", "content-1").IsAllowed.Should().BeTrue();
        sut.TryReserve("origin-1", "content-1").IsAllowed.Should().BeTrue();
        sut.TryReserve("origin-1", "content-1").IsAllowed.Should().BeTrue();

        clock.Advance(TimeSpan.FromSeconds(30));
        sut.TryReserve("origin-1", "content-1").IsAllowed.Should().BeFalse();

        clock.Advance(TimeSpan.FromSeconds(30));
        sut.TryReserve("origin-1", "content-1").IsAllowed.Should().BeTrue();
    }

    [Test]
    public void Release_WhenCalledMultipleTimes_ShouldBeIdempotentAndReleaseOnlyOwnSlot()
    {
        // Cenário: 3 reservas ativas; Release chamado duas vezes para a primeira reserva.
        // Objetivo: Liberar exatamente 1 vaga, permitindo apenas 1 nova reserva.
        var clock = new TestTimeProvider(BaseTime);
        var sut = CreateGuard(clock);

        var r1 = sut.TryReserve("origin-1", "content-1");
        var r2 = sut.TryReserve("origin-1", "content-1");
        var r3 = sut.TryReserve("origin-1", "content-1");

        r1.IsAllowed.Should().BeTrue();
        r2.IsAllowed.Should().BeTrue();
        r3.IsAllowed.Should().BeTrue();

        sut.Release(r1);
        sut.Release(r1);

        sut.TryReserve("origin-1", "content-1").IsAllowed.Should().BeTrue();
        sut.TryReserve("origin-1", "content-1").IsAllowed.Should().BeFalse();
    }

    [Test]
    public void TryConsumeChallenge_WhenChallengeAlreadyConsumed_ShouldRejectSecondUse()
    {
        // Cenário: Mesmo desafio consumido duas vezes antes de expirar.
        // Objetivo: Consumo atômico permite uso único.
        var clock = new TestTimeProvider(BaseTime);
        var sut = CreateGuard(clock);
        var expiry = BaseTime.AddMinutes(5);

        sut.TryConsumeChallenge("abc123", expiry).Should().BeTrue();
        sut.TryConsumeChallenge("ABC123", expiry).Should().BeFalse();

        clock.Advance(TimeSpan.FromMinutes(6));
        sut.TryConsumeChallenge("abc123", clock.GetUtcNow().AddMinutes(5)).Should().BeTrue();
    }

    [Test]
    public void TryReserve_WhenMaxTrackedKeysReached_ShouldFailClosed()
    {
        // Cenário: Guarda configurado com MaxTrackedKeys = 2 recebe uma 3ª chave distinta.
        // Objetivo: Recusar em vez de liberar quando atingir o teto de memória.
        var clock = new TestTimeProvider(BaseTime);
        var sut = CreateGuard(clock, maxTrackedKeys: 2);

        sut.TryReserve("origin-1", "content-1").IsAllowed.Should().BeTrue();
        sut.TryReserve("origin-2", "content-2").IsAllowed.Should().BeTrue();
        var denied = sut.TryReserve("origin-3", "content-3");

        denied.IsAllowed.Should().BeFalse();
        denied.IsGlobalLimitExceeded.Should().BeFalse();
    }

    [Test]
    public void TryReserve_WhenGlobalHourlyLimitReached_ShouldReturnGlobalLimitExceeded()
    {
        // Cenário: Guarda com GlobalHourlyLimit = 2 recebe um 3º envio de outra origem/conteúdo.
        // Objetivo: Bloquear sinalizando IsGlobalLimitExceeded = true.
        var clock = new TestTimeProvider(BaseTime);
        var sut = CreateGuard(clock, globalHourlyLimit: 2);

        sut.TryReserve("origin-1", "content-1").IsAllowed.Should().BeTrue();
        sut.TryReserve("origin-2", "content-2").IsAllowed.Should().BeTrue();
        var third = sut.TryReserve("origin-3", "content-3");

        third.IsAllowed.Should().BeFalse();
        third.IsGlobalLimitExceeded.Should().BeTrue();
        third.RetryAfterSeconds.Should().BeGreaterThanOrEqualTo(1);
    }

    [Test]
    public void TryReserve_WhenOriginReachesHourlyLimit_ShouldDenyOnlyThatOriginWithoutConsumingGlobalQuota()
    {
        // Cenário: Origem A esgota o próprio teto e insiste; origem B envia depois.
        // Objetivo: Negar só a origem A, sem marcar limite global nem consumir a cota global.
        var clock = new TestTimeProvider(BaseTime);
        var sut = CreateGuard(clock, globalHourlyLimit: 3, originHourlyLimit: 2);
        sut.TryReserve("origin-a", "content-1").IsAllowed.Should().BeTrue();
        clock.Advance(TimeSpan.FromMinutes(10));
        sut.TryReserve("origin-a", "content-2").IsAllowed.Should().BeTrue();

        var denied = sut.TryReserve("origin-a", "content-3");
        var other = sut.TryReserve("origin-b", "content-4");

        denied.IsAllowed.Should().BeFalse();
        denied.IsOriginLimitExceeded.Should().BeTrue();
        denied.IsGlobalLimitExceeded.Should().BeFalse();
        denied.RetryAfterSeconds.Should().Be(3000);
        other.IsAllowed.Should().BeTrue();
    }

    [Test]
    public void Release_WhenOriginIsAtLimit_ShouldReturnOriginQuota()
    {
        // Cenário: Origem no teto libera uma reserva recusada pelo despacho.
        // Objetivo: A cota da origem é devolvida uma única vez.
        var clock = new TestTimeProvider(BaseTime);
        var sut = CreateGuard(clock, originHourlyLimit: 1);
        var first = sut.TryReserve("origin-a", "content-1");

        sut.Release(first);
        sut.Release(first);

        sut.TryReserve("origin-a", "content-2").IsAllowed.Should().BeTrue();
        sut.TryReserve("origin-a", "content-3").IsAllowed.Should().BeFalse();
    }

    [Test]
    public void TryReserve_WhenOriginWindowExpires_ShouldAllowAgainAndFreeTrackedKey()
    {
        // Cenário: Teto por origem e de chaves atingidos; passa uma hora.
        // Objetivo: Expiração libera a cota da origem e a chave rastreada.
        var clock = new TestTimeProvider(BaseTime);
        var sut = CreateGuard(clock, maxTrackedKeys: 1, originHourlyLimit: 1);
        sut.TryReserve("origin-a", "content-1").IsAllowed.Should().BeTrue();

        clock.Advance(TimeSpan.FromMinutes(2));
        var newOriginBeforeExpiry = sut.TryReserve("origin-b", "content-2");
        clock.Advance(TimeSpan.FromMinutes(58));
        var newOriginAfterExpiry = sut.TryReserve("origin-b", "content-2");

        newOriginBeforeExpiry.IsAllowed.Should().BeFalse();
        newOriginAfterExpiry.IsAllowed.Should().BeTrue();
    }

    [Test]
    public async Task TryReserve_WhenConcurrentRequestsFromSameOrigin_ShouldAllowExactlyOriginLimit()
    {
        // Cenário: 100 envios simultâneos da mesma origem com conteúdos diferentes.
        // Objetivo: O teto por origem é atômico.
        var sut = CreateGuard(new TestTimeProvider(BaseTime));
        using var start = new ManualResetEventSlim();
        var tasks = Enumerable.Range(0, 100)
            .Select(i => Task.Run(() =>
            {
                start.Wait();
                return sut.TryReserve("origin-race", $"content-{i}");
            }))
            .ToArray();

        start.Set();
        var results = await Task.WhenAll(tasks);

        results.Count(r => r.IsAllowed).Should().Be(10);
    }

    private static ContactSubmissionGuard CreateGuard(
        TimeProvider clock,
        int maxTrackedKeys = 10_000,
        int globalHourlyLimit = 60,
        int originHourlyLimit = 10) =>
        new(Options.Create(new ContactSupportOptions
        {
            DuplicateWindowSeconds = 60,
            MaxDuplicateSubmissionsPerWindow = 3,
            MaxTrackedKeys = maxTrackedKeys,
            GlobalHourlyLimit = globalHourlyLimit,
            OriginHourlyLimit = originHourlyLimit
        }), clock);
}
