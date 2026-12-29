using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Models.Checklists;
using NUnit.Framework;

namespace KinkConsentManager.Core.Tests.Domain.Models;

[TestFixture]
public sealed class ChecklistVersionTransitionsTests
{
    [TestCase(ChecklistVersionType.Minimal, ChecklistVersionType.Minimal, false, true)]
    [TestCase(ChecklistVersionType.Minimal, ChecklistVersionType.Complete, true, true)]
    [TestCase(ChecklistVersionType.Minimal, ChecklistVersionType.Simplified, false, false)]
    [TestCase(ChecklistVersionType.Complete, ChecklistVersionType.Minimal, false, false)]
    [TestCase(ChecklistVersionType.Complete, ChecklistVersionType.Complete, false, true)]
    [TestCase(ChecklistVersionType.Complete, ChecklistVersionType.Simplified, false, false)]
    [TestCase(ChecklistVersionType.Simplified, ChecklistVersionType.Minimal, false, false)]
    [TestCase(ChecklistVersionType.Simplified, ChecklistVersionType.Complete, true, true)]
    [TestCase(ChecklistVersionType.Simplified, ChecklistVersionType.Simplified, false, true)]
    public void Transitions_WhenEditionsAreMinimalCompleteOrSimplified_ShouldMatchTheExplicitMatrix(
        ChecklistVersionType from,
        ChecklistVersionType to,
        bool expectedUpgrade,
        bool expectedAllowed)
    {
        // Cenário: As nove combinações das edições 0 (Mínima), 1 (Completa) e 4 (Simplificada).
        // Objetivo: O número da edição não indica ordem; só a mesma edição ou a subida para a Completa é permitida.
        // Arrange
        // Act
        var isUpgrade = ChecklistVersionTransitions.IsUpgrade(from, to);
        var isAllowed = ChecklistVersionTransitions.IsAllowed(from, to);

        // Assert
        using (Assert.EnterMultipleScope())
        {
            isUpgrade.Should().Be(expectedUpgrade);
            isAllowed.Should().Be(expectedAllowed);
        }
    }
}
