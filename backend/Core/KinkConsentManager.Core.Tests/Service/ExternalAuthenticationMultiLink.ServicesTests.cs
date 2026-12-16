using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;

namespace KinkConsentManager.Core.Tests.Service;

public sealed partial class ExternalAuthenticationServicesTests
{
    private const string MicrosoftSubject = "ms-sub-0001";

    private void ArrangeValidMicrosoftToken() =>
        _externalIdentity
            .Setup(s => s.ValidateAsync(ExternalIdentityProvider.Microsoft, "id-token", It.IsAny<CancellationToken>()))
            .ReturnsAsync(ExternalIdentityValidationResult.Success(
                new ExternalIdentityPrincipal(ExternalIdentityProvider.Microsoft, MicrosoftSubject, DateTimeOffset.UtcNow)));

    private void ArrangeMicrosoftSubjectFree() =>
        _links.Setup(r => r.GetByProviderSubjectHashesAsync(
                ExternalIdentityProvider.Microsoft,
                It.Is<IReadOnlyCollection<string>>(h => h.Contains($"hash:{MicrosoftSubject}")),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkExternalLogin?)null);

    private static UserKink TwoLinkUser(long id, bool withPassword)
    {
        var user = LinkedUser(id, active: true);
        user.ExternalLogins.Add(new UserKinkExternalLogin
        {
            Id = id * 10 + 1,
            UserKinkId = id,
            Provider = ExternalIdentityProvider.Microsoft,
            ProviderSubjectHash = $"hash:{MicrosoftSubject}"
        });
        if (withPassword)
        {
            user.PasswordHash = "$2a$11$hash";
        }

        return user;
    }

    private static UserKink PasswordlessGoogleUser(long id) => LinkedUser(id, active: true);

    private void ArrangeDeleteAccountSucceeds() =>
        _accountService
            .Setup(a => a.DeleteAccountAsync(It.IsAny<long>(), It.IsAny<DeleteAccountRequestDto>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(ServiceResponse<bool>.Ok(true, "deleted", AccountMessageKeys.Deleted));

    [Test]
    public async Task LinkAsync_WhenFlagDisabledAndOtherProviderLinked_ShouldReturnForbidden()
    {
        // Cenário: flag MultipleProvidersEnabled=false e a conta já tem Google; tenta vincular Microsoft.
        // Objetivo: 403 com a chave nova e nenhum vínculo persistido.
        ArrangeValidMicrosoftToken();
        ArrangeMicrosoftSubjectFree();
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(50, It.IsAny<CancellationToken>())).ReturnsAsync(LinkedUser(50, active: true));

        var response = await _accountSut.LinkAsync(50, ExternalIdentityProvider.Microsoft, new LinkExternalLoginRequestDto("id-token"));

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(403);
            response.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalMultipleLinksDisabled);
        }

        _links.Verify(r => r.AddAsync(It.IsAny<UserKinkExternalLogin>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task LinkAsync_WhenFlagDisabledAndNoLinks_ShouldLinkFirstProvider()
    {
        // Cenário: flag desligado e conta sem vínculos.
        // Objetivo: o primeiro provedor continua podendo ser vinculado.
        ArrangeValidMicrosoftToken();
        ArrangeMicrosoftSubjectFree();
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(51, It.IsAny<CancellationToken>())).ReturnsAsync(PasswordUser(51));
        _links.Setup(r => r.AddAsync(It.IsAny<UserKinkExternalLogin>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkExternalLogin l, CancellationToken _) => l);

        var response = await _accountSut.LinkAsync(51, ExternalIdentityProvider.Microsoft, new LinkExternalLoginRequestDto("id-token"));

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(200);
            response.Data!.LinkedProviders.Should().Equal(ExternalIdentityProvider.Microsoft);
        }
    }

    [Test]
    public async Task LinkAsync_WhenFlagEnabledAndOtherProviderLinked_ShouldLinkSecondProvider()
    {
        // Cenário: flag ligado e conta com Google; vincula Microsoft.
        // Objetivo: ambos os provedores ficam na resposta.
        _linkingValue.MultipleProvidersEnabled = true;
        ArrangeValidMicrosoftToken();
        ArrangeMicrosoftSubjectFree();
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(52, It.IsAny<CancellationToken>())).ReturnsAsync(LinkedUser(52, active: true));
        _links.Setup(r => r.AddAsync(It.IsAny<UserKinkExternalLogin>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkExternalLogin l, CancellationToken _) => l);

        var response = await _accountSut.LinkAsync(52, ExternalIdentityProvider.Microsoft, new LinkExternalLoginRequestDto("id-token"));

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(200);
            response.Data!.LinkedProviders.Should().BeEquivalentTo(
                [ExternalIdentityProvider.Google, ExternalIdentityProvider.Microsoft]);
        }
    }

    [Test]
    public async Task LinkAsync_WhenFlagDisabledAndSameProviderLinkedWithOtherIdentity_ShouldKeepConflict409()
    {
        // Cenário: flag desligado; mesmo provedor já vinculado com outra identidade.
        // Objetivo: continua 409 ProviderAlreadyLinked (não 403).
        ArrangeValidToken();
        var user = LinkedUser(53, active: true);
        user.ExternalLogins.First().ProviderSubjectHash = "hash:other";
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(53, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _links.Setup(r => r.GetByProviderSubjectHashesAsync(
                ExternalIdentityProvider.Google,
                It.Is<IReadOnlyCollection<string>>(h => h.Contains($"hash:{Subject}")),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkExternalLogin?)null);

        var response = await _accountSut.LinkAsync(53, ExternalIdentityProvider.Google, new LinkExternalLoginRequestDto("id-token"));

        response.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalProviderAlreadyLinked);
    }

    [Test]
    public async Task UnlinkAsync_WhenFlagDisabledAndTwoLinks_ShouldStillAllowUnlink()
    {
        // Cenário: flag desligado, conta sem senha com dois vínculos remove um.
        // Objetivo: desvincular independe do flag e a conta permanece com o outro provedor.
        var user = TwoLinkUser(54, withPassword: false);
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(54, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var response = await _accountSut.UnlinkAsync(54, ExternalIdentityProvider.Microsoft, null);

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(200);
            response.Data!.LinkedProviders.Should().Equal(ExternalIdentityProvider.Google);
            response.Data.AccountDeleted.Should().BeFalse();
        }

        _links.Verify(r => r.RemoveAsync(It.Is<UserKinkExternalLogin>(l => l.Provider == ExternalIdentityProvider.Microsoft), It.IsAny<CancellationToken>()), Times.Once);
        _accountService.Verify(a => a.DeleteAccountAsync(It.IsAny<long>(), It.IsAny<DeleteAccountRequestDto>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task UnlinkAllAsync_WithPasswordAndTwoLinks_ShouldRemoveAllAndKeepCurrentSession()
    {
        // Cenário: conta com senha e dois vínculos usa "desvincular todos".
        // Objetivo: ambos removidos, sessões revogadas exceto a atual, conta permanece.
        var user = TwoLinkUser(55, withPassword: true);
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(55, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _jwt.Setup(j => j.ComputeTokenHash("current")).Returns("HASH");

        var response = await _accountSut.UnlinkAllAsync(55, "current");

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(200);
            response.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalAllUnlinked);
            response.Data!.LinkedProviders.Should().BeEmpty();
            response.Data.AccountDeleted.Should().BeFalse();
        }

        _links.Verify(r => r.RemoveAsync(It.IsAny<UserKinkExternalLogin>(), It.IsAny<CancellationToken>()), Times.Exactly(2));
        _refreshTokens.Verify(r => r.RevokeAllActiveExceptAsync(55, "HASH", It.IsAny<DateTime>(), It.IsAny<CancellationToken>()), Times.Once);
        _accountService.Verify(a => a.DeleteAccountAsync(It.IsAny<long>(), It.IsAny<DeleteAccountRequestDto>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task UnlinkAllAsync_WithoutPasswordAndWithoutConfirmation_ShouldReturnUnprocessableAndKeepAccount()
    {
        // Cenário: conta sem senha pede "desvincular todos" sem confirmar a exclusão.
        // Objetivo: 422 e nada removido nem excluído.
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(56, It.IsAny<CancellationToken>())).ReturnsAsync(TwoLinkUser(56, withPassword: false));

        var response = await _accountSut.UnlinkAllAsync(56, null);

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(422);
            response.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalUnlinkWouldLockAccount);
        }

        _links.Verify(r => r.RemoveAsync(It.IsAny<UserKinkExternalLogin>(), It.IsAny<CancellationToken>()), Times.Never);
        _accountService.Verify(a => a.DeleteAccountAsync(It.IsAny<long>(), It.IsAny<DeleteAccountRequestDto>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task UnlinkAllAsync_WithoutPasswordAndWithConfirmation_ShouldDeleteAccountWithReauth()
    {
        // Cenário: conta sem senha confirma a exclusão com reautenticação (provedor + ID token recente).
        // Objetivo: reusa DeleteAccountAsync com a mesma exigência (literal DELETE + ID token) e indica accountDeleted.
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(57, It.IsAny<CancellationToken>())).ReturnsAsync(TwoLinkUser(57, withPassword: false));
        ArrangeDeleteAccountSucceeds();

        var response = await _accountSut.UnlinkAllAsync(
            57,
            null,
            new AccountDeletionConfirmationDto(ExternalIdentityProvider.Google, "fresh-token"));

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(200);
            response.Data!.AccountDeleted.Should().BeTrue();
            response.Data.LinkedProviders.Should().BeEmpty();
        }

        _accountService.Verify(a => a.DeleteAccountAsync(
            57,
            It.Is<DeleteAccountRequestDto>(d => d.CurrentPassword == null
                && d.Confirmation == "DELETE"
                && d.ExternalProvider == ExternalIdentityProvider.Google
                && d.ExternalIdToken == "fresh-token"),
            It.IsAny<CancellationToken>()), Times.Once);
        _links.Verify(r => r.RemoveAsync(It.IsAny<UserKinkExternalLogin>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task UnlinkAllAsync_WhenReauthenticationFails_ShouldPropagateFailureAndKeepLinks()
    {
        // Cenário: confirmação sem ID token válido (a exclusão de conta recusa).
        // Objetivo: devolve a falha da exclusão (422) e não remove vínculos.
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(58, It.IsAny<CancellationToken>())).ReturnsAsync(PasswordlessGoogleUser(58));
        _accountService
            .Setup(a => a.DeleteAccountAsync(It.IsAny<long>(), It.IsAny<DeleteAccountRequestDto>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(ServiceResponse<bool>.Fail(AccountMessageKeys.DeleteRequiresCredential, 422));

        var response = await _accountSut.UnlinkAllAsync(58, null, new AccountDeletionConfirmationDto(null, null));

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(422);
            response.Data.Should().BeNull();
        }

        _links.Verify(r => r.RemoveAsync(It.IsAny<UserKinkExternalLogin>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task UnlinkAsync_LastLinkWithoutPasswordAndWithConfirmation_ShouldDeleteAccount()
    {
        // Cenário: conta sem senha com um vínculo desvincula o último com confirmação.
        // Objetivo: a conta é excluída pelo fluxo de exclusão e a resposta indica accountDeleted.
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(59, It.IsAny<CancellationToken>())).ReturnsAsync(PasswordlessGoogleUser(59));
        ArrangeDeleteAccountSucceeds();

        var response = await _accountSut.UnlinkAsync(
            59,
            ExternalIdentityProvider.Google,
            null,
            new AccountDeletionConfirmationDto(ExternalIdentityProvider.Google, "fresh-token"));

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(200);
            response.Data!.AccountDeleted.Should().BeTrue();
        }

        _accountService.Verify(a => a.DeleteAccountAsync(59, It.IsAny<DeleteAccountRequestDto>(), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Test]
    public async Task UnlinkAsync_LastLinkWithPassword_ShouldKeepAccount()
    {
        // Cenário: conta com senha desvincula o último provedor.
        // Objetivo: desvínculo comum; conta permanece.
        var user = PasswordUser(60);
        user.ExternalLogins.Add(new UserKinkExternalLogin { Id = 600, UserKinkId = 60, Provider = ExternalIdentityProvider.Google, ProviderSubjectHash = $"hash:{Subject}" });
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(60, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var response = await _accountSut.UnlinkAsync(60, ExternalIdentityProvider.Google, null);

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(200);
            response.Data!.AccountDeleted.Should().BeFalse();
        }

        _accountService.Verify(a => a.DeleteAccountAsync(It.IsAny<long>(), It.IsAny<DeleteAccountRequestDto>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task UnlinkAsync_OneOfTwo_ShouldRemoveOnlyThatProviderAndKeepAccount()
    {
        // Cenário: conta sem senha com dois vínculos remove só o Google.
        // Objetivo: só um vínculo removido, sem exclusão de conta, mesmo sem confirmação.
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(61, It.IsAny<CancellationToken>())).ReturnsAsync(TwoLinkUser(61, withPassword: false));

        var response = await _accountSut.UnlinkAsync(61, ExternalIdentityProvider.Google, null);

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(200);
            response.Data!.LinkedProviders.Should().Equal(ExternalIdentityProvider.Microsoft);
        }

        _links.Verify(r => r.RemoveAsync(It.IsAny<UserKinkExternalLogin>(), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Test]
    public async Task UnlinkAllAsync_WhenAccountHasNoLinks_ShouldReturnOkWithoutChanges()
    {
        // Cenário: conta com senha e sem vínculos pede "desvincular todos".
        // Objetivo: idempotente, 200, nada removido.
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(62, It.IsAny<CancellationToken>())).ReturnsAsync(PasswordUser(62));

        var response = await _accountSut.UnlinkAllAsync(62, null);

        response.StatusCode.Should().Be(200);
        _links.Verify(r => r.RemoveAsync(It.IsAny<UserKinkExternalLogin>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task UnlinkAllAsync_WhenUserNotFound_ShouldReturn404()
    {
        // Cenário: usuário inexistente.
        // Objetivo: 404 padrão.
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(63, It.IsAny<CancellationToken>())).ReturnsAsync((UserKink?)null);

        var response = await _accountSut.UnlinkAllAsync(63, null);

        response.StatusCode.Should().Be(404);
    }
}
