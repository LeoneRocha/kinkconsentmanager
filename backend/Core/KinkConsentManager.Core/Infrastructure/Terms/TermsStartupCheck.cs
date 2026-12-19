using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Infrastructure.Terms;

/// <summary>
/// Verificação da subida: registra as versões efetivas dos Termos e falha com mensagem clara se faltar algum dos seis arquivos
/// embutidos (Termos e Política vigentes em pt-BR, en-US e es-ES), porque eles são o conteúdo gravado em cada aceite.
/// </summary>
public sealed class TermsStartupCheck : IHostedService
{
    private readonly ILegalDocumentCatalog _catalog;
    private readonly IOptions<TermsOfUseOptions> _options;
    private readonly IAppLogger _logger;

    /// <summary>Inicializa uma nova instância de <see cref="TermsStartupCheck"/>.</summary>
    /// <param name="catalog">Catálogo dos documentos vigentes.</param>
    /// <param name="options">Opções dos Termos de Uso (já validadas na subida).</param>
    /// <param name="logger">Logger transversal (nunca recebe o texto dos documentos).</param>
    public TermsStartupCheck(ILegalDocumentCatalog catalog, IOptions<TermsOfUseOptions> options, IAppLogger logger)
    {
        _catalog = catalog ?? throw new ArgumentNullException(nameof(catalog));
        _options = options ?? throw new ArgumentNullException(nameof(options));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    public Task StartAsync(CancellationToken cancellationToken)
    {
        var terms = _options.Value;
        _logger.LogInfo(
            "Terms of Use effective versions: Current={CurrentVersion}, MinimumRequired={MinimumRequiredVersion}.",
            terms.ResolveCurrentVersion(),
            terms.ResolveMinimumRequiredVersion());

        _catalog.Validate();
        return Task.CompletedTask;
    }

    /// <inheritdoc />
    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;
}
