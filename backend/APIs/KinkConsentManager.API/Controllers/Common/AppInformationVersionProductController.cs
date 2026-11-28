using Microsoft.AspNetCore.Mvc;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Service.API.Helpers;

namespace KinkConsentManager.API.Controllers.Common
{
    /// <summary>
    /// Expõe metadados de versão e produto do processo em execução.
    /// EN: Exposes version and product metadata for the running process.
    /// </summary>
    [ApiController]
    [Route("api/[controller]")]
    public class AppInformationVersionProductController : ControllerBase
    {
        private readonly Func<AppInformationVersionProductDto?> _productInfoProvider;

        /// <summary>
        /// Inicializa uma nova instância de <see cref="AppInformationVersionProductController"/>.
        /// EN: Initializes a new instance of <see cref="AppInformationVersionProductController"/>.
        /// </summary>
        /// <remarks>
        /// Marcado com <see cref="ActivatorUtilitiesConstructorAttribute"/> para o DI do ASP.NET Core
        /// escolher este construtor quando também existir o overload injetável usado em testes.
        /// </remarks>
        [ActivatorUtilitiesConstructor]
        public AppInformationVersionProductController()
            : this(LogAppHelper.GetInformationVersionProduct)
        {
        }

        /// <summary>
        /// Inicializa com provedor de metadados injetável (testes / composition root).
        /// </summary>
        public AppInformationVersionProductController(Func<AppInformationVersionProductDto?> productInfoProvider)
        {
            _productInfoProvider = productInfoProvider ?? throw new ArgumentNullException(nameof(productInfoProvider));
        }

        /// <summary>
        /// Obtém a identificação textual de versão e produto.
        /// EN: Gets the textual version and product identification.
        /// </summary>
        /// <returns>Resultado HTTP correspondente ao desfecho da operação.</returns>
        /// <response code="200">Operação concluída; o corpo contém o resultado.</response>
        [HttpGet("GetAppInformationVersionProductString")]
        public async Task<ActionResult<string>> GetString()
        {
            await Task.FromResult(0);
            return Ok(LogAppHelper.ShowInformationVersionProductString());
        }

        /// <summary>
        /// Obtém os metadados estruturados de versão e produto.
        /// EN: Gets the structured version and product metadata.
        /// </summary>
        /// <returns>Resultado HTTP correspondente ao desfecho da operação.</returns>
        /// <response code="200">Operação concluída; o corpo contém o resultado.</response>
        /// <response code="404">Recurso solicitado não encontrado.</response>
        [HttpGet("GetAppInformationVersionProduct")]
        public async Task<ActionResult<List<AppInformationVersionProductDto>>> Get()
        {
            await Task.FromResult(0);
            var responseVO = _productInfoProvider();
            if (responseVO != null)
            {
                List<AppInformationVersionProductDto> response = new List<AppInformationVersionProductDto> { responseVO };
                return Ok(response);
            }
            return NotFound(responseVO);
        }
    }
}
