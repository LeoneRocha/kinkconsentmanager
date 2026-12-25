using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Tests.Infrastructure;

[TestFixture]
public sealed class LoggerInvocationTextTests
{
    [Test]
    public void FlattenInvocations_WhenSecretIsInsideParamsArray_ShouldExposeIt()
    {
        // Cenário: Segredo passado como parâmetro de template ou como exceção do log.
        // Objetivo: Garantir que as asserções de "não vaza no log" falham quando há vazamento.
        var loggerMock = new Mock<IAppLogger>();
        loggerMock.Object.LogError("Failed ({Detail}).", "leaked-secret");
        loggerMock.Object.LogError(new InvalidOperationException("leaked-exception"), "Failed.");

        var loggedText = loggerMock.FlattenInvocations();

        using (Assert.EnterMultipleScope())
        {
            loggedText.Should().Contain("leaked-secret");
            loggedText.Should().Contain("leaked-exception");
        }
    }
}
