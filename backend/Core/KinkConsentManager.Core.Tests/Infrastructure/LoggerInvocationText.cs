using Moq;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Tests.Infrastructure;

/// <summary>Achata os argumentos registrados no logger (inclusive <c>params object[]</c>) para asserções de vazamento.</summary>
internal static class LoggerInvocationText
{
    public static string FlattenInvocations(this Mock<IAppLogger> loggerMock) =>
        string.Join(" | ", loggerMock.Invocations.SelectMany(inv => inv.Arguments.Select(Flatten)));

    private static string Flatten(object? argument) =>
        argument switch
        {
            null => string.Empty,
            object[] values => string.Join(",", values.Select(Flatten)),
            _ => argument.ToString() ?? string.Empty
        };
}
