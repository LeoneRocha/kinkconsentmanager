using KinkConsentManager.Core.Infrastructure.Logging;
using KinkConsentManager.Core.Service.API.DI;
using Serilog;
using SmartCoreHub.Core.SDK.Service.API.DI.Hosting.Extensions;

namespace KinkConsentManager.API;

/// <summary>
/// Ponto de entrada e composição do host da API.
/// </summary>
public partial class Program
{
    private const string ApiName = "KinkConsentManager.API";

    /// <summary>
    /// Construtor protegido exigido por analisadores e por <c>WebApplicationFactory&lt;Program&gt;</c>.
    /// </summary>
    protected Program()
    {
    }

    /// <summary>
    /// Inicializa o processo da API.
    /// </summary>
    /// <param name="args">Argumentos recebidos pela linha de comando.</param>
    public static void Main(string[] args)
    {
        ExecuteAsync(args).GetAwaiter().GetResult();
    }

    /// <summary>
    /// Coordena configuração, execução e encerramento do host com diagnóstico de fases de startup,
    /// captura global de exceções não tratadas e registro fatal sanitizado (sem segredos) via <c>Core.SDK</c>.
    /// </summary>
    /// <param name="args">Argumentos recebidos pela linha de comando.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Tarefa que representa a execução assíncrona.</returns>
    internal static Task ExecuteAsync(string[] args, CancellationToken cancellationToken = default)
    {
        return args.RunResilientWebApiAsync(
            ApiName,
            args => FailStartupOnException(() => CreateConfiguredBuilder(args)),
            builder => FailStartupOnException(() => BuildConfiguredApplication(builder)),
            (app, token) => FailStartupOnExceptionAsync(() => RunApplicationAsync(app, token)),
            CreateBootstrapLogger,
            cancellationToken);
    }

    /// <summary>
    /// Cria e configura o construtor do host Web.
    /// </summary>
    /// <param name="args">Argumentos recebidos pela linha de comando.</param>
    /// <returns>Construtor do host com configuração, Serilog e serviços registrados.</returns>
    internal static WebApplicationBuilder CreateConfiguredBuilder(string[] args)
    {
        var builder = WebApplication.CreateBuilder(args)
            .AddStandardAppConfigurationAndSerilog(loggerConfiguration =>
                loggerConfiguration.Enrich.With<SensitiveDataRedactionEnricher>());

        builder.Host.UseSerilog();

        WebApplicationBuilderServicesConfigure.Configure(builder);

        return builder;
    }

    /// <summary>
    /// Constrói a aplicação e configura o pipeline HTTP.
    /// </summary>
    /// <param name="builder">Construtor configurado do host Web.</param>
    /// <returns>Aplicação Web pronta para execução.</returns>
    internal static WebApplication BuildConfiguredApplication(WebApplicationBuilder builder)
    {
        var app = builder.Build();
        app.ConfigurePipeline();
        return app.UseHostStartupDiagnostics(ApiName);
    }

    /// <summary>
    /// Executa a aplicação até o cancelamento.
    /// </summary>
    /// <param name="app">Aplicação Web a configurar ou executar.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Tarefa que representa a execução assíncrona.</returns>
    internal static Task RunApplicationAsync(WebApplication app, CancellationToken cancellationToken = default)
    {
        return app.RunAsync(cancellationToken);
    }

    /// <summary>
    /// Marca o processo com código de saída 1 quando uma fase do host falha,
    /// mesmo que o bootstrap do SDK encerre sem relançar a exceção.
    /// </summary>
    private static T FailStartupOnException<T>(Func<T> action)
    {
        try
        {
            return action();
        }
        catch
        {
            Environment.ExitCode = 1;
            throw;
        }
    }

    /// <summary>
    /// Mesma marcação de falha para a fase assíncrona de execução do host.
    /// </summary>
    private static async Task FailStartupOnExceptionAsync(Func<Task> action)
    {
        try
        {
            await action();
        }
        catch
        {
            Environment.ExitCode = 1;
            throw;
        }
    }

    private static Serilog.ILogger CreateBootstrapLogger() =>
        new LoggerConfiguration()
            .MinimumLevel.Information()
            .Enrich.FromLogContext()
            .Enrich.With<SensitiveDataRedactionEnricher>()
            .WriteTo.Console()
            .CreateLogger();
}
