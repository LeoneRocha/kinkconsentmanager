using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.API.Tests.Integration;

[TestFixture]
public sealed class AuthApiIntegrationTests
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    private CustomWebApplicationFactory _factory = null!;
    private HttpClient _client = null!;

    [OneTimeSetUp]
    public void OneTimeSetUp()
    {
        _factory = new CustomWebApplicationFactory();
        _client = _factory.CreateClient();
    }

    [OneTimeTearDown]
    public void OneTimeTearDown()
    {
        _client.Dispose();
        _factory.Dispose();
    }

    [Test]
    public async Task HealthAndReadyEndpoints_ShouldReturn200Ok()
    {
        // Cenário: Chamada HTTP GET aos endpoints de liveness (/health) e readiness (/ready).
        // Objetivo: Verificar que a API inicializa corretamente no ambiente Testing e responde 200 OK nos health checks.
        var healthResponse = await _client.GetAsync("/health");
        var readyResponse = await _client.GetAsync("/ready");

        healthResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        readyResponse.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Test]
    public async Task Register_ValidPayloadAndDuplicateChecks_ShouldReturn201WithoutPasswordAnd409OnDuplicates()
    {
        // Cenário: Cadastro de usuário inédito seguido de tentativas duplicadas com mesmo login e mesmo e-mail.
        // Objetivo: Garantir retorno 201 Created sem expor senha/hash no JSON e 409 Conflict para login ou e-mail duplicado.
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var login = $"user_{suffix}";
        var email = $"user_{suffix}@example.com";
        const string password = "Str0ng!Password1";

        var registerRequest = new RegisterUserKinkRequestDto(
            login,
            email,
            password,
            password,
            AcceptTerms: true);

        var registerResponse = await _client.PostAsJsonAsync("/api/v1/auth/register", registerRequest);
        var rawJson = await registerResponse.Content.ReadAsStringAsync();

        registerResponse.StatusCode.Should().Be(HttpStatusCode.Created);

        using (var doc = JsonDocument.Parse(rawJson))
        {
            var dataElement = doc.RootElement.GetProperty("data");
            dataElement.TryGetProperty("password", out _).Should().BeFalse();
            dataElement.TryGetProperty("passwordHash", out _).Should().BeFalse();
            dataElement.TryGetProperty("email", out _).Should().BeFalse();
            dataElement.TryGetProperty("emailHash", out _).Should().BeFalse();
            dataElement.TryGetProperty("name", out _).Should().BeFalse();
        }

        rawJson.Should().NotContain(password);
        rawJson.Should().NotContain(email);

        var envelope = JsonSerializer.Deserialize<ServiceResponse<UserKinkDto>>(rawJson, JsonOptions);
        envelope.Should().NotBeNull();
        envelope!.Success.Should().BeTrue();
        envelope.Data.Should().NotBeNull();
        envelope.Data!.Id.Should().BeGreaterThan(0);
        envelope.Data.Login.Should().Be(login);
        envelope.Data.IsActive.Should().BeFalse("o cadastro cria conta pendente de ativação");
        envelope.Data.HasAcceptedCurrentTerms.Should().BeTrue();
        envelope.Data.AcceptedTermsVersion.Should().Be("1.1.0");
        envelope.MessageKey.Should().Be(AuthenticationMessageKeys.UserRegisteredPendingActivation);

        // Enquanto a conta está pendente, nova tentativa com o mesmo login/e-mail devolve 409 AccountPendingActivation.
        var pendingConflictResponse = await _client.PostAsJsonAsync("/api/v1/auth/register", registerRequest);
        var pendingConflictBody = await pendingConflictResponse.Content
            .ReadFromJsonAsync<ServiceResponse<UserKinkDto>>(JsonOptions);
        pendingConflictResponse.StatusCode.Should().Be(HttpStatusCode.Conflict);
        pendingConflictBody!.MessageKey.Should().Be(AuthenticationMessageKeys.AccountPendingActivation);

        await AuthFlowTestHelper.ActivateAsync(_client, _factory, email);

        var duplicateLoginRequest = new RegisterUserKinkRequestDto(
            login,
            $"other_{suffix}@example.com",
            password,
            password,
            AcceptTerms: true);
        var duplicateLoginResponse = await _client.PostAsJsonAsync("/api/v1/auth/register", duplicateLoginRequest);
        var duplicateLoginBody = await duplicateLoginResponse.Content.ReadFromJsonAsync<ServiceResponse<UserKinkDto>>(JsonOptions);

        duplicateLoginResponse.StatusCode.Should().Be(HttpStatusCode.Conflict);
        duplicateLoginBody.Should().NotBeNull();
        duplicateLoginBody!.MessageKey.Should().Be(AuthenticationMessageKeys.LoginAlreadyExists);

        var duplicateEmailRequest = new RegisterUserKinkRequestDto(
            $"other_{suffix}",
            email,
            password,
            password,
            AcceptTerms: true);
        var duplicateEmailResponse = await _client.PostAsJsonAsync("/api/v1/auth/register", duplicateEmailRequest);
        var duplicateEmailBody = await duplicateEmailResponse.Content.ReadFromJsonAsync<ServiceResponse<UserKinkDto>>(JsonOptions);

        duplicateEmailResponse.StatusCode.Should().Be(HttpStatusCode.Conflict);
        duplicateEmailBody.Should().NotBeNull();
        duplicateEmailBody!.MessageKey.Should().Be(AuthenticationMessageKeys.EmailAlreadyExists);
    }

    [Test]
    public async Task Register_InvalidPayloadWithAcceptLanguage_ShouldLocalizeDescriptionsPreservingMessageKeys()
    {
        // Cenário: Envio de payload inválido (e-mail inválido e senha fraca) com Accept-Language pt-BR e depois en-US.
        // Objetivo: Comprovar negociação multi-idioma dinâmica em errors[].description mantendo messageKey idêntica.
        var invalidPayload = new RegisterUserKinkRequestDto(
            "valid_login",
            "email-invalido",
            "weak",
            "weak");

        var ptResponse = await PostWithLanguageAsync("/api/v1/auth/register", invalidPayload, "pt-BR");
        var enResponse = await PostWithLanguageAsync("/api/v1/auth/register", invalidPayload, "en-US");

        ptResponse.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        enResponse.StatusCode.Should().Be(HttpStatusCode.BadRequest);

        var ptEnvelope = await ptResponse.Content.ReadFromJsonAsync<ServiceResponse<UserKinkDto>>(JsonOptions);
        var enEnvelope = await enResponse.Content.ReadFromJsonAsync<ServiceResponse<UserKinkDto>>(JsonOptions);

        ptEnvelope.Should().NotBeNull();
        enEnvelope.Should().NotBeNull();
        ptEnvelope!.Errors.Should().NotBeEmpty();
        enEnvelope!.Errors.Should().NotBeEmpty();

        var ptCodes = ptEnvelope.Errors.Select(e => e.Code).ToList();
        var enCodes = enEnvelope.Errors.Select(e => e.Code).ToList();
        ptCodes.Should().BeEquivalentTo(enCodes);
        ptCodes.Should().Contain("KinkConsentManager.Domain.RegisterUserKinkValidator.EmailInvalid");
        ptCodes.Should().Contain("KinkConsentManager.Domain.PasswordValidator.Rule5");

        var ptMessageKeys = ptEnvelope.Errors.Select(e => e.MessageKey).ToList();
        var enMessageKeys = enEnvelope.Errors.Select(e => e.MessageKey).ToList();
        ptMessageKeys.Should().Equal(enMessageKeys);

        foreach (var code in ptCodes.Distinct())
        {
            var ptDescriptions = ptEnvelope.Errors
                .Where(e => e.Code == code)
                .Select(e => e.Description)
                .ToList();
            var enDescriptions = enEnvelope.Errors
                .Where(e => e.Code == code)
                .Select(e => e.Description)
                .ToList();

            ptDescriptions.Should().NotBeEquivalentTo(enDescriptions);
        }

        ptEnvelope.Errors.Select(e => e.Description).Should().Contain(d => d != null && d.Contains("maiúscula", StringComparison.OrdinalIgnoreCase));
        enEnvelope.Errors.Select(e => e.Description).Should().Contain(d => d != null && d.Contains("uppercase", StringComparison.OrdinalIgnoreCase));
    }

    [Test]
    public async Task Register_WithoutAcceptingTerms_ShouldReturn400WithTermsAcceptanceRequired()
    {
        // Cenário: Tentativa de cadastro por e-mail sem marcar o aceite dos Termos de Uso.
        // Objetivo: Retornar 400 BadRequest com Validation.TermsAcceptanceRequired sem criar usuário.
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var request = new RegisterUserKinkRequestDto(
            $"noterms_{suffix}",
            $"noterms_{suffix}@example.com",
            "Str0ng!Password1",
            "Str0ng!Password1",
            AcceptTerms: false);

        var response = await _client.PostAsJsonAsync("/api/v1/auth/register", request);
        var body = await response.Content.ReadFromJsonAsync<ServiceResponse<UserKinkDto>>(JsonOptions);

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        body!.Success.Should().BeFalse();
        body.Errors.Should().Contain(e => e.MessageKey == ValidationMessageKeys.TermsAcceptanceRequired);
    }

    [Test]
    public async Task Login_DualCaseInsensitiveLoginAndEmail_ShouldReturn200WithJwtBearer()
    {
        // Cenário: Usuário cadastrado como "Alex_Silva" / "alex@example.com" autentica usando "ALEX_SILVA" e "ALEX@EXAMPLE.COM".
        // Objetivo: Comprovar autenticação dual (login e e-mail) case-insensitive retornando 200 OK e JWT Bearer.
        const string password = "Str0ng!Password1";
        var registerRequest = new RegisterUserKinkRequestDto(
            "Alex_Silva",
            "alex@example.com",
            password,
            password,
            AcceptTerms: true);

        await AuthFlowTestHelper.RegisterAndActivateAsync(
            _client, _factory, registerRequest.Login, registerRequest.Email, password);

        var loginByUpperLogin = await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginDto
        {
            LoginOrEmail = "ALEX_SILVA",
            Password = password
        });
        var loginByUpperLoginBody = await loginByUpperLogin.Content.ReadFromJsonAsync<ServiceResponse<LoginResponseDto>>(JsonOptions);

        loginByUpperLogin.StatusCode.Should().Be(HttpStatusCode.OK);
        loginByUpperLoginBody.Should().NotBeNull();
        loginByUpperLoginBody!.Success.Should().BeTrue();
        loginByUpperLoginBody.Data.Should().NotBeNull();
        loginByUpperLoginBody.Data!.TokenType.Should().Be("Bearer");
        loginByUpperLoginBody.Data.AccessToken.Should().NotBeNullOrWhiteSpace();
        loginByUpperLoginBody.Data.RefreshToken.Should().BeEmpty("refresh token deve ser emitido apenas via cookie HttpOnly");
        loginByUpperLoginBody.Data.User.Login.Should().Be("Alex_Silva");

        var (cookieValue, cookieHeader) = AuthFlowTestHelper.ExtractRefreshCookie(loginByUpperLogin);
        cookieValue.Should().NotBeNullOrWhiteSpace();
        cookieHeader.ToLowerInvariant().Should().Contain("httponly").And.Contain("secure").And.Contain("samesite=strict").And.Contain("path=/api/v1");

        var loginByUpperEmail = await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginDto
        {
            LoginOrEmail = "ALEX@EXAMPLE.COM",
            Password = password
        });
        var loginByUpperEmailBody = await loginByUpperEmail.Content.ReadFromJsonAsync<ServiceResponse<LoginResponseDto>>(JsonOptions);

        loginByUpperEmail.StatusCode.Should().Be(HttpStatusCode.OK);
        loginByUpperEmailBody.Should().NotBeNull();
        loginByUpperEmailBody!.Success.Should().BeTrue();
        loginByUpperEmailBody.Data.Should().NotBeNull();
        loginByUpperEmailBody.Data!.TokenType.Should().Be("Bearer");
        loginByUpperEmailBody.Data.AccessToken.Should().NotBeNullOrWhiteSpace();
    }

    [Test]
    public async Task Login_WithWrongPasswordOrInvalidEmailWithoutTld_ShouldReturn401WithSameMessageKey()
    {
        // Cenário: Tentativas de login com senha incorreta para usuário válido e com e-mail "invalido@semtld".
        // Objetivo: Garantir resposta uniforme 401 Unauthorized com MessageKey Auth.InvalidCredentials (anti-enumeração).
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var login = $"anti_{suffix}";
        var email = $"anti_{suffix}@example.com";
        const string password = "Str0ng!Password1";

        await RegisterUserAsync(login, email, password);

        var wrongPasswordResponse = await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginDto
        {
            LoginOrEmail = login,
            Password = "Wrong!Password9"
        });
        var wrongPasswordBody = await wrongPasswordResponse.Content.ReadFromJsonAsync<ServiceResponse<LoginResponseDto>>(JsonOptions);

        var invalidEmailResponse = await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginDto
        {
            LoginOrEmail = "invalido@semtld",
            Password = password
        });
        var invalidEmailBody = await invalidEmailResponse.Content.ReadFromJsonAsync<ServiceResponse<LoginResponseDto>>(JsonOptions);

        wrongPasswordResponse.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        invalidEmailResponse.StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        wrongPasswordBody.Should().NotBeNull();
        invalidEmailBody.Should().NotBeNull();
        wrongPasswordBody!.MessageKey.Should().Be(AuthenticationMessageKeys.InvalidCredentials);
        invalidEmailBody!.MessageKey.Should().Be(AuthenticationMessageKeys.InvalidCredentials);
    }

    [Test]
    public async Task Me_WithoutTokenAndWithValidBearerToken_ShouldReturn401Then200()
    {
        // Cenário: Requisição GET /api/v1/auth/me sem token seguida de requisição autenticada com Bearer AccessToken.
        // Objetivo: Validar proteção JWT do endpoint /me (401 sem token) e retorno do perfil do usuário (200 com token).
        var unauthenticatedResponse = await _client.GetAsync("/api/v1/auth/me");
        unauthenticatedResponse.StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        var suffix = Guid.NewGuid().ToString("N")[..8];
        var login = $"me_{suffix}";
        var email = $"me_{suffix}@example.com";
        const string password = "Str0ng!Password1";

        await RegisterUserAsync(login, email, password);
        var tokens = await LoginAsync(login, password);

        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/v1/auth/me");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", tokens.AccessToken);

        var authenticatedResponse = await _client.SendAsync(request);
        var body = await authenticatedResponse.Content.ReadFromJsonAsync<ServiceResponse<UserKinkDto>>(JsonOptions);

        authenticatedResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        body.Should().NotBeNull();
        body!.Success.Should().BeTrue();
        body.Data.Should().NotBeNull();
        body.Data!.Login.Should().Be(login);
    }

    [Test]
    public async Task Refresh_RotationAndReuseDetection_ShouldRotateTokensAndRevokeOnReuse()
    {
        // Cenário: Rotação válida de refresh token seguida de reutilização maliciosa do refresh token antigo.
        // Objetivo: Comprovar rotação (200 OK com novos tokens) e Reuse Detection (401 com Auth.RefreshTokenReused e revogação).
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var login = $"refresh_{suffix}";
        var email = $"refresh_{suffix}@example.com";
        const string password = "Str0ng!Password1";

        await RegisterUserAsync(login, email, password);
        var (initialTokens, initialRefreshCookie) = await LoginWithCookieAsync(login, password);
        initialTokens.RefreshToken.Should().BeEmpty();
        initialRefreshCookie.Should().NotBeNullOrWhiteSpace();

        var rotateResponse = await AuthFlowTestHelper.PostWithRefreshCookieAsync<object>(
            _client,
            "/api/v1/auth/refresh",
            initialRefreshCookie);
        var rotateBody = await rotateResponse.Content.ReadFromJsonAsync<ServiceResponse<LoginResponseDto>>(JsonOptions);
        var (rotatedRefreshCookie, rotatedRawHeader) = AuthFlowTestHelper.ExtractRefreshCookie(rotateResponse);

        rotateResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        rotateBody.Should().NotBeNull();
        rotateBody!.Success.Should().BeTrue();
        rotateBody.Data.Should().NotBeNull();
        rotateBody.Data!.AccessToken.Should().NotBeNullOrWhiteSpace();
        rotateBody.Data.RefreshToken.Should().BeEmpty();
        rotatedRefreshCookie.Should().NotBeNullOrWhiteSpace();
        rotatedRefreshCookie.Should().NotBe(initialRefreshCookie);
        rotatedRawHeader.ToLowerInvariant().Should().Contain("httponly").And.Contain("secure").And.Contain("samesite=strict");

        var reuseResponse = await AuthFlowTestHelper.PostWithRefreshCookieAsync<object>(
            _client,
            "/api/v1/auth/refresh",
            initialRefreshCookie);
        var reuseBody = await reuseResponse.Content.ReadFromJsonAsync<ServiceResponse<LoginResponseDto>>(JsonOptions);
        var (_, reuseClearHeader) = AuthFlowTestHelper.ExtractRefreshCookie(reuseResponse);

        reuseResponse.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        reuseBody.Should().NotBeNull();
        reuseBody!.Success.Should().BeFalse();
        reuseBody.MessageKey.Should().Be(AuthenticationMessageKeys.RefreshTokenReused);
        reuseClearHeader.ToLowerInvariant().Should().Contain("expires=thu, 01 jan 1970");

        var rotatedAfterReuseResponse = await AuthFlowTestHelper.PostWithRefreshCookieAsync<object>(
            _client,
            "/api/v1/auth/refresh",
            rotatedRefreshCookie);
        rotatedAfterReuseResponse.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Test]
    public async Task Logout_AuthenticatedSession_ShouldRevokeRefreshToken()
    {
        // Cenário: Usuário autenticado realiza logout enviando seu refresh token e depois tenta reutilizá-lo no /refresh.
        // Objetivo: Verificar que POST /api/v1/auth/logout retorna 200 OK e revoga o refresh token, falhando com 401 depois.
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var login = $"logout_{suffix}";
        var email = $"logout_{suffix}@example.com";
        const string password = "Str0ng!Password1";

        await RegisterUserAsync(login, email, password);
        var (tokens, refreshCookie) = await LoginWithCookieAsync(login, password);

        var logoutResponse = await AuthFlowTestHelper.PostWithRefreshCookieAsync(
            _client,
            "/api/v1/auth/logout",
            refreshCookie,
            new LogoutRequestDto(null),
            tokens.AccessToken);
        var logoutBody = await logoutResponse.Content.ReadFromJsonAsync<ServiceResponse<bool>>(JsonOptions);
        var (_, logoutClearHeader) = AuthFlowTestHelper.ExtractRefreshCookie(logoutResponse);

        logoutResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        logoutBody.Should().NotBeNull();
        logoutBody!.Success.Should().BeTrue();
        logoutBody.Data.Should().BeTrue();
        logoutClearHeader.ToLowerInvariant().Should().Contain("expires=thu, 01 jan 1970");

        var refreshAfterLogoutResponse = await AuthFlowTestHelper.PostWithRefreshCookieAsync<object>(
            _client,
            "/api/v1/auth/refresh",
            refreshCookie);
        refreshAfterLogoutResponse.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Test]
    public async Task Login_PendingAccount_ShouldReturn403UntilActivatedThenReturn200()
    {
        // Cenário: Conta recém-cadastrada (inativa) tenta login com senha correta; depois ativa e tenta de novo.
        // Objetivo: Garantir 403 Auth.AccountPendingActivation (somente com senha válida), 401 com senha errada e 200 após ativar.
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var login = $"pending_{suffix}";
        var email = $"pending_{suffix}@example.com";
        const string password = "Str0ng!Password1";

        var registerResponse = await _client.PostAsJsonAsync(
            "/api/v1/auth/register",
            new RegisterUserKinkRequestDto(login, email, password, password, AcceptTerms: true));
        registerResponse.StatusCode.Should().Be(HttpStatusCode.Created);
        _factory.Notifications.GetLatestActivationToken(email).Should().NotBeNullOrWhiteSpace();

        var pendingResponse = await _client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new LoginDto { LoginOrEmail = login, Password = password });
        var pendingBody = await pendingResponse.Content.ReadFromJsonAsync<ServiceResponse<LoginResponseDto>>(JsonOptions);
        pendingResponse.StatusCode.Should().Be(HttpStatusCode.Forbidden);
        pendingBody!.MessageKey.Should().Be(AuthenticationMessageKeys.AccountPendingActivation);
        pendingBody.Data.Should().BeNull();

        var wrongPasswordResponse = await _client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new LoginDto { LoginOrEmail = login, Password = "Wrong!Password9" });
        wrongPasswordResponse.StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        await AuthFlowTestHelper.ActivateAsync(_client, _factory, email);

        var activeResponse = await _client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new LoginDto { LoginOrEmail = email, Password = password });
        activeResponse.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Test]
    public async Task Activate_InvalidOrReusedToken_ShouldReturn400WithTokenInvalidKey()
    {
        // Cenário: Ativação com token inexistente e reuso do token após ativação bem-sucedida.
        // Objetivo: Garantir 400 Auth.ActivationTokenInvalid e que o token é de uso único (hash limpo após ativar).
        var invalidResponse = await _client.PostAsJsonAsync(
            "/api/v1/auth/activate",
            new ActivateAccountRequestDto("token-inexistente"));
        var invalidBody = await invalidResponse.Content.ReadFromJsonAsync<ServiceResponse<bool>>(JsonOptions);
        invalidResponse.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        invalidBody!.MessageKey.Should().Be(AuthenticationMessageKeys.ActivationTokenInvalid);

        var suffix = Guid.NewGuid().ToString("N")[..8];
        var email = $"reuse_{suffix}@example.com";
        await RegisterUserAsync($"reuse_{suffix}", email, "Str0ng!Password1");

        var usedToken = _factory.Notifications.GetLatestActivationToken(email)!;
        var reuseResponse = await _client.PostAsJsonAsync(
            "/api/v1/auth/activate",
            new ActivateAccountRequestDto(usedToken));
        var reuseBody = await reuseResponse.Content.ReadFromJsonAsync<ServiceResponse<bool>>(JsonOptions);
        reuseResponse.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        reuseBody!.MessageKey.Should().Be(AuthenticationMessageKeys.ActivationTokenInvalid);
    }

    [Test]
    public async Task ResendActivation_PendingUnknownAndActive_ShouldAlwaysReturnGeneric200AndSendOnlyForPending()
    {
        // Cenário: Reenvio de ativação para conta pendente, e-mail desconhecido e conta já ativa.
        // Objetivo: Anti-enumeração (200 idêntico) e envio de novo link apenas para conta pendente.
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var pendingEmail = $"resend_{suffix}@example.com";
        const string password = "Str0ng!Password1";

        await _client.PostAsJsonAsync(
            "/api/v1/auth/register",
            new RegisterUserKinkRequestDto($"resend_{suffix}", pendingEmail, password, password, AcceptTerms: true));
        var firstToken = _factory.Notifications.GetLatestActivationToken(pendingEmail)!;

        var pendingResponse = await _client.PostAsJsonAsync(
            "/api/v1/auth/activate/resend",
            new ResendActivationRequestDto(pendingEmail));
        var pendingBody = await pendingResponse.Content.ReadFromJsonAsync<ServiceResponse<bool>>(JsonOptions);
        pendingResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        pendingBody!.MessageKey.Should().Be(AuthenticationMessageKeys.ActivationResendAccepted);

        var secondToken = _factory.Notifications.GetLatestActivationToken(pendingEmail)!;
        secondToken.Should().NotBe(firstToken);

        var unknownEmail = $"ghost_{suffix}@example.com";
        var unknownResponse = await _client.PostAsJsonAsync(
            "/api/v1/auth/activate/resend",
            new ResendActivationRequestDto(unknownEmail));
        var unknownBody = await unknownResponse.Content.ReadFromJsonAsync<ServiceResponse<bool>>(JsonOptions);
        unknownResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        unknownBody!.MessageKey.Should().Be(AuthenticationMessageKeys.ActivationResendAccepted);
        _factory.Notifications.GetLatestActivationToken(unknownEmail).Should().BeNull();

        var activateResponse = await _client.PostAsJsonAsync(
            "/api/v1/auth/activate",
            new ActivateAccountRequestDto(secondToken));
        activateResponse.StatusCode.Should().Be(HttpStatusCode.OK);

        var countBefore = _factory.Notifications.Calls.Count;
        var activeResponse = await _client.PostAsJsonAsync(
            "/api/v1/auth/activate/resend",
            new ResendActivationRequestDto(pendingEmail));
        activeResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        _factory.Notifications.Calls.Count.Should().Be(countBefore, "conta ativa não recebe novo link");
    }

    [Test]
    public async Task ForgotAndReset_ActiveAccount_ShouldUseTemporaryPasswordOnlyToResetAndRevokeSessions()
    {
        // Cenário: Recuperação de senha de conta ativa com sessão ativa (refresh token).
        // Objetivo: Senha temporária não autentica; reset exige a temporária, troca a senha e revoga refresh tokens.
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var login = $"recover_{suffix}";
        var email = $"recover_{suffix}@example.com";
        const string password = "Str0ng!Password1";
        const string newPassword = "N3w!Password99";

        await RegisterUserAsync(login, email, password);
        var (_, sessionCookie) = await LoginWithCookieAsync(login, password);

        var forgotResponse = await _client.PostAsJsonAsync(
            "/api/v1/auth/password/forgot",
            new ForgotPasswordRequestDto(email));
        var forgotBody = await forgotResponse.Content.ReadFromJsonAsync<ServiceResponse<bool>>(JsonOptions);
        forgotResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        forgotBody!.MessageKey.Should().Be(AuthenticationMessageKeys.PasswordRecoveryAccepted);

        var temporaryPassword = _factory.Notifications.GetLatestTemporaryPassword(email);
        temporaryPassword.Should().NotBeNullOrWhiteSpace();

        var loginWithTemporary = await _client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new LoginDto { LoginOrEmail = login, Password = temporaryPassword! });
        loginWithTemporary.StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        var loginWithOldPassword = await _client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new LoginDto { LoginOrEmail = login, Password = password });
        loginWithOldPassword.StatusCode.Should().Be(HttpStatusCode.OK);

        var wrongTemporaryReset = await _client.PostAsJsonAsync(
            "/api/v1/auth/password/reset",
            new ResetPasswordWithTemporaryRequestDto(email, "Wrong!Temp123", newPassword, newPassword));
        var wrongTemporaryBody = await wrongTemporaryReset.Content.ReadFromJsonAsync<ServiceResponse<bool>>(JsonOptions);
        wrongTemporaryReset.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        wrongTemporaryBody!.MessageKey.Should().Be(AuthenticationMessageKeys.TemporaryPasswordInvalid);
        _factory.Notifications.GetLatestPasswordChangedConfirmation(email).Should().BeNull();

        var resetResponse = await _client.PostAsJsonAsync(
            "/api/v1/auth/password/reset",
            new ResetPasswordWithTemporaryRequestDto(email, temporaryPassword!, newPassword, newPassword));
        var resetBody = await resetResponse.Content.ReadFromJsonAsync<ServiceResponse<bool>>(JsonOptions);
        resetResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        resetBody!.MessageKey.Should().Be(AuthenticationMessageKeys.PasswordResetSuccessful);

        var confirmation = _factory.Notifications.GetLatestPasswordChangedConfirmation(email);
        confirmation.Should().NotBeNull();
        confirmation!.Variables["AppName"].Should().Be("Kink Consent Manager");
        confirmation.Variables["UserName"].Should().Be(login);
        confirmation.Variables["Year"].Should().Be(DateTime.UtcNow.Year.ToString(System.Globalization.CultureInfo.InvariantCulture));
        DateTime.TryParse(
            confirmation.Variables["ChangedAt"],
            System.Globalization.CultureInfo.InvariantCulture,
            System.Globalization.DateTimeStyles.AdjustToUniversal | System.Globalization.DateTimeStyles.AssumeUniversal,
            out _).Should().BeTrue();
        confirmation.Variables["IpAddress"].Should().NotBeNullOrWhiteSpace();
        confirmation.Variables["SupportEmail"].Should().Be("support@kinkconsentmanager.local");

        var reuseTemporaryReset = await _client.PostAsJsonAsync(
            "/api/v1/auth/password/reset",
            new ResetPasswordWithTemporaryRequestDto(email, temporaryPassword!, newPassword, newPassword));
        reuseTemporaryReset.StatusCode.Should().Be(HttpStatusCode.BadRequest);

        var loginWithNewPassword = await _client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new LoginDto { LoginOrEmail = login, Password = newPassword });
        loginWithNewPassword.StatusCode.Should().Be(HttpStatusCode.OK);

        var loginWithPreviousPassword = await _client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new LoginDto { LoginOrEmail = login, Password = password });
        loginWithPreviousPassword.StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        var refreshWithRevokedSession = await AuthFlowTestHelper.PostWithRefreshCookieAsync<object>(
            _client,
            "/api/v1/auth/refresh",
            sessionCookie);
        refreshWithRevokedSession.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Test]
    public async Task CorsPreflight_ForAllowedOrigin_ShouldReturnAllowCredentialsAndSpecificOrigin()
    {
        // Cenário: Preflight CORS da origem configurada http://localhost:4200 para POST /api/v1/auth/refresh.
        // Objetivo: Garantir Access-Control-Allow-Credentials=true e Access-Control-Allow-Origin específico (nunca '*').
        using var request = new HttpRequestMessage(HttpMethod.Options, "/api/v1/auth/refresh");
        request.Headers.Add("Origin", "http://localhost:4200");
        request.Headers.Add("Access-Control-Request-Method", "POST");

        var response = await _client.SendAsync(request);

        response.StatusCode.Should().Be(HttpStatusCode.NoContent);
        response.Headers.GetValues("Access-Control-Allow-Origin").Should().ContainSingle().Which.Should().Be("http://localhost:4200");
        response.Headers.GetValues("Access-Control-Allow-Credentials").Should().ContainSingle().Which.Should().Be("true");
    }

    [Test]
    public async Task Forgot_UnknownOrPendingAccount_ShouldReturnGeneric200WithoutSendingEmail()
    {
        // Cenário: Recuperação de senha para e-mail inexistente e para conta ainda pendente de ativação.
        // Objetivo: Anti-enumeração (200 genérico idêntico) e nenhum e-mail de senha temporária enviado.
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var pendingEmail = $"forgotpending_{suffix}@example.com";
        const string password = "Str0ng!Password1";

        await _client.PostAsJsonAsync(
            "/api/v1/auth/register",
            new RegisterUserKinkRequestDto($"forgotpending_{suffix}", pendingEmail, password, password, AcceptTerms: true));

        foreach (var email in new[] { $"ghost_{suffix}@example.com", pendingEmail })
        {
            var response = await _client.PostAsJsonAsync(
                "/api/v1/auth/password/forgot",
                new ForgotPasswordRequestDto(email));
            var body = await response.Content.ReadFromJsonAsync<ServiceResponse<bool>>(JsonOptions);

            response.StatusCode.Should().Be(HttpStatusCode.OK);
            body!.MessageKey.Should().Be(AuthenticationMessageKeys.PasswordRecoveryAccepted);
            _factory.Notifications.GetLatestTemporaryPassword(email).Should().BeNull();
        }
    }

    [Test]
    public async Task Forgot_InvalidEmailWithAcceptLanguage_ShouldReturn400LocalizedPreservingCodes()
    {
        // Cenário: Payload com e-mail inválido enviado com Accept-Language pt-BR e en-US.
        // Objetivo: Validação FluentValidation devolve 400 com mesmos códigos e descrições localizadas distintas.
        var payload = new ForgotPasswordRequestDto("email-invalido");

        var ptResponse = await PostWithLanguageAsync("/api/v1/auth/password/forgot", payload, "pt-BR");
        var enResponse = await PostWithLanguageAsync("/api/v1/auth/password/forgot", payload, "en-US");

        ptResponse.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        enResponse.StatusCode.Should().Be(HttpStatusCode.BadRequest);

        var ptEnvelope = await ptResponse.Content.ReadFromJsonAsync<ServiceResponse<bool>>(JsonOptions);
        var enEnvelope = await enResponse.Content.ReadFromJsonAsync<ServiceResponse<bool>>(JsonOptions);
        ptEnvelope!.Errors.Should().NotBeEmpty();
        enEnvelope!.Errors.Should().NotBeEmpty();
        ptEnvelope.Errors.Select(e => e.Code).Should().BeEquivalentTo(enEnvelope.Errors.Select(e => e.Code));
        ptEnvelope.Errors.Select(e => e.Description).Should()
            .NotBeEquivalentTo(enEnvelope.Errors.Select(e => e.Description));
    }

    private async Task<HttpResponseMessage> PostWithLanguageAsync<T>(string uri, T payload, string acceptLanguage)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, uri)
        {
            Content = JsonContent.Create(payload)
        };
        request.Headers.AcceptLanguage.ParseAdd(acceptLanguage);
        return await _client.SendAsync(request);
    }

    private Task RegisterUserAsync(string login, string email, string password) =>
        AuthFlowTestHelper.RegisterAndActivateAsync(_client, _factory, login, email, password);

    private async Task<LoginResponseDto> LoginAsync(string loginOrEmail, string password)
    {
        var (data, _) = await LoginWithCookieAsync(loginOrEmail, password);
        return data;
    }

    private async Task<(LoginResponseDto Data, string RefreshCookie)> LoginWithCookieAsync(
        string loginOrEmail,
        string password)
    {
        var response = await _client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new LoginDto
            {
                LoginOrEmail = loginOrEmail,
                Password = password
            });

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<ServiceResponse<LoginResponseDto>>(JsonOptions);
        body.Should().NotBeNull();
        body!.Data.Should().NotBeNull();
        var (cookie, _) = AuthFlowTestHelper.ExtractRefreshCookie(response);
        return (body.Data!, cookie);
    }
}
