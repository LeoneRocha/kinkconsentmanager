using System.Runtime.CompilerServices;
using KinkConsentManager.Core.Infrastructure.Caching;
using NUnit.Framework;
using Polly;
using Polly.Timeout;
using SmartCoreHub.Core.SDK.Domain.Enums;

namespace KinkConsentManager.Core.Tests.Infrastructure;

[TestFixture]
[NonParallelizable]
public sealed class SharedChecklistCacheAbandonedTaskTests
{
    private const int TimeoutMilliseconds = 20;

    [TestCase("read", 1)]
    [TestCase("write", 1)]
    [TestCase("remove", 2)]
    public async Task Policy_WhenAbandonedTaskFailsAfterTimeout_ShouldObserveItsException(string operation, int expectedAttempts)
    {
        // Cenário: O provedor estoura o tempo e só depois falha (ex.: conexão com o Redis); na remoção são duas tentativas.
        // Objetivo: A falha tardia é observada e não chega ao tratador global de exceções não observadas (RN-23 / RN-27).
        var marker = $"abandoned-{Guid.NewGuid():N}";
        var unobserved = 0;
        EventHandler<UnobservedTaskExceptionEventArgs> handler = (_, args) =>
        {
            if (args.Exception.InnerExceptions.Any(inner => inner.Message == marker))
            {
                Interlocked.Increment(ref unobserved);
                args.SetObserved();
            }
        };
        TaskScheduler.UnobservedTaskException += handler;

        try
        {
            var attempts = await FailAfterTimeoutAsync(CreatePolicy(operation), marker);
            for (var i = 0; i < 3; i++)
            {
                await Task.Delay(TimeoutMilliseconds);
                GC.Collect();
                GC.WaitForPendingFinalizers();
            }

            using (Assert.EnterMultipleScope())
            {
                attempts.Should().Be(expectedAttempts);
                unobserved.Should().Be(0);
            }
        }
        finally
        {
            TaskScheduler.UnobservedTaskException -= handler;
        }
    }

    private static IAsyncPolicy CreatePolicy(string operation)
    {
        var registry = new SharedChecklistCacheResiliencePolicyRegistry();
        return operation switch
        {
            "read" => registry.GetOrCreateReadPolicy("test", ECacheProvider.Redis, TimeoutMilliseconds, 3, 30),
            "write" => registry.GetOrCreateWritePolicy("test", ECacheProvider.Redis, TimeoutMilliseconds, 3, 30),
            _ => registry.GetOrCreateRemovePolicy("test", ECacheProvider.Redis, TimeoutMilliseconds)
        };
    }

    // Método separado para que nenhuma referência às tarefas abandonadas sobreviva até a coleta.
    [MethodImpl(MethodImplOptions.NoInlining)]
    private static async Task<int> FailAfterTimeoutAsync(IAsyncPolicy policy, string marker)
    {
        var pending = new List<TaskCompletionSource>();
        var act = () => policy.ExecuteAsync(() =>
        {
            var source = new TaskCompletionSource();
            pending.Add(source);
            return source.Task;
        });

        await act.Should().ThrowAsync<TimeoutRejectedException>();
        pending.ForEach(source => source.SetException(new InvalidOperationException(marker)));
        var attempts = pending.Count;
        pending.Clear();
        return attempts;
    }
}
