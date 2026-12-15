using KinkConsentManager.API.Controllers.Support;
using KinkConsentManager.Core.Domain.Models.Checklists;
using Microsoft.AspNetCore.Http;
using NUnit.Framework;

namespace KinkConsentManager.API.Tests.Controllers;

[TestFixture]
public sealed class ChecklistAnswersFormatHeaderTests
{
    [TestCase(null, ChecklistAnswersFormat.Legacy)]
    [TestCase("", ChecklistAnswersFormat.Legacy)]
    [TestCase("1", ChecklistAnswersFormat.Legacy)]
    [TestCase("2", ChecklistAnswersFormat.Current)]
    [TestCase(" 3 ", ChecklistAnswersFormat.Numeric)]
    [TestCase("3", ChecklistAnswersFormat.Numeric)]
    [TestCase("4", ChecklistAnswersFormat.Legacy)]
    public void Parse_ShouldMapHeaderValueToFormat(string? headerValue, ChecklistAnswersFormat expected)
    {
        // Cenário: Cabeçalho X-KCM-Answers-Format ausente, vazio, 1, 2, 3 ou 4.
        // Objetivo: 2 resulta em Current, 3 em Numeric e qualquer outro valor em Legacy.
        var request = CreateRequest(headerValue);

        var format = ChecklistAnswersFormatHeader.Parse(request);

        format.Should().Be(expected);
    }

    [TestCase(null, ChecklistAnswersFormat.Legacy)]
    [TestCase("2", ChecklistAnswersFormat.Current)]
    [TestCase("3", ChecklistAnswersFormat.Current)]
    [TestCase("4", ChecklistAnswersFormat.Legacy)]
    public void Parse_WhenNumericIsNotAllowed_ShouldDowngradeThreeToCurrent(string? headerValue, ChecklistAnswersFormat expected)
    {
        // Cenário: Link público (allowNumeric = false) com o cabeçalho ausente, 2, 3 ou 4.
        // Objetivo: Nunca devolver Numeric; o valor 3 é rebaixado para Current (D-02).
        var request = CreateRequest(headerValue);

        var format = ChecklistAnswersFormatHeader.Parse(request, allowNumeric: false);

        format.Should().Be(expected);
    }

    [Test]
    public void Parse_WhenRequestIsNull_ShouldThrowArgumentNullException()
    {
        // Cenário: Requisição nula.
        // Objetivo: Falhar cedo com ArgumentNullException.
        var act = () => ChecklistAnswersFormatHeader.Parse(null!);

        act.Should().Throw<ArgumentNullException>();
    }

    private static HttpRequest CreateRequest(string? headerValue)
    {
        var context = new DefaultHttpContext();
        if (headerValue is not null)
        {
            context.Request.Headers[ChecklistAnswersFormatHeader.HeaderName] = headerValue;
        }

        return context.Request;
    }
}
