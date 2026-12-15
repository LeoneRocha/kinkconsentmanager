using KinkConsentManager.Core.Domain.Catalogs;
using KinkConsentManager.Core.Domain.Enums;
using NUnit.Framework;

namespace KinkConsentManager.Core.Tests.Domain.Catalogs;

[TestFixture]
public sealed class UserProfileCatalogsTests
{
    [Test]
    public void ParticipantRoles_ShouldEqualChecklistParticipantRoleMap()
    {
        // Cenário: Lista de papéis do perfil comparada ao mapa do enum ChecklistParticipantRole.
        // Objetivo: Garantir que as duas fontes de papéis nunca divergem (11 papéis, mesmos IDs).
        var fromEnum = Enum.GetValues<ChecklistParticipantRole>().Select(ChecklistEnumWire.ToLegacy).ToArray();

        UserProfileCatalogs.ParticipantRoles.Should().BeEquivalentTo(fromEnum);
        UserProfileCatalogs.ParticipantRoles.Should().HaveCount(11);
        UserProfileCatalogs.ParticipantRoles.Should().BeEquivalentTo(ChecklistEnumWire.ParticipantRoleLegacyIds);
    }
}
