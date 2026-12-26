# Plano de Implementação Backend: Formulário de Contato

**Projeto:** KinkConsentManager · **Feature:** `FormularioContato`
**Versão:** 0.4 · **Criado em:** 26/12/2026 · **Atualizado em:** 26/12/2026
**Status:** implementado (v0.5).  
**Mudança PO v0.5 (prevalece sobre os trechos da v0.4):** a mensagem segue como **texto simples** (`MessageText`), sem Markdig no envio e sem codificação HTML no KCM (o SmartCoreHub codifica). **Imagens desativadas** por padrão e recusadas pela API: são funcionalidade futura, dependente de anexo no SmartCoreHub ([melhoria](./MELHORIA_SMARTCOREHUB_ANEXOS.md)). Descrição de 20 a 10.000 caracteres do texto aparado, igual na tela e na API; cada variável é limitada a 16.384 (`CONTACT_DESCRIPTION_TOO_LONG`).
**Escopo:** API .NET 10, domínio, testes NUnit, template de e-mail e configuração.
**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

> Contratos, códigos de erro e critérios de aceite estão no Levantamento (seções 8 e 11) e não são repetidos aqui.
> Nenhum teste envia e-mail real. Nenhum dado da mensagem, e-mail ou IP vai para log.

`Core` = `backend/Core/KinkConsentManager.Core` · `API` = `backend/APIs/KinkConsentManager.API`

---

## 1. Fluxo

```mermaid
sequenceDiagram
  participant W as Frontend
  participant C as ContactController
  participant H as SubmitContactHandler
  participant G as ContactSubmissionGuard
  participant E as Serviço de e-mail
  W->>C: POST /api/v1/contact
  C->>H: Command (dados, IP, userId opcional)
  Note over C,H: FluentValidation antes do handler
  H->>H: Honeypot, assinatura, validade, idade e solução
  H->>G: Consumir desafio (atômico)
  H->>H: Normalizar e sanitizar o Markdown
  H->>G: Reservar vaga (atômico)
  Note over H: Com imagem: validar e recriar só em memória após a reserva
  alt 3 vagas ocupadas
    G-->>W: 429 + Retry-After
  else vaga livre
    H->>E: Enviar (até 15 s, imagens inline base64 no MessageHtml)
    E-->>H: Aceito, recusado ou incerto
    H->>G: Se recusado, liberar a vaga
    H-->>W: 202 ou 503
  end
```

A sanitização vem antes da reserva para que uma falha nela não ocupe vaga.

---

## 2. Regras do projeto que se aplicam

| Regra | Efeito aqui |
|---|---|
| CQRS (diretrizes 3.1) | Controller só chama `IApplicationDispatcher`; lógica em handlers |
| DI por feature (3.4) | `AddKcmContactSupport` em `Service/API/DI/Extensions/`, e não em `AccountNotificationExtensions` |
| Envelope | `ServiceResponse<T>`; controller devolve `StatusCode(response.StatusCode, response)` |
| Localização | `ValidationMessageService` escolhe o resx pelo prefixo da chave. **Sem registrar `Contact.`, as mensagens novas nunca são lidas** |
| Enum em JSON | O converter global não aplica snake_case; cada valor precisa de `[JsonStringEnumMemberName]` |
| Pacotes | Versão em `backend/Directory.Packages.props` |

---

## 3. Ondas

### 3.0 Pré-requisitos

- Respostas de D3, D7, D8, D9, D10, D12 e D14.
- Confirmar com o SmartCoreHub: escape de variáveis, tamanho máximo, existência de chave de idempotência e retenção do outbox.

### 3.1 BE-1: contratos, opções e localização

**Arquivos novos**

| Arquivo | Conteúdo |
|---|---|
| `Core/Domain/Options/ContactSupportOptions.cs` | Chaves da seção 10 do Levantamento e limites dos campos, com validação de faixas na inicialização |
| `Core/Domain/Enums/ContactSupportCategory.cs` | 10 valores com `[JsonStringEnumMemberName]` |
| `Core/Domain/DTOs/Contact/ContactChallengeResponseDto.cs` | Desafio emitido |
| `Core/Domain/DTOs/Contact/ContactChallengeSolutionDto.cs` | Desafio devolvido com `Number` |
| `Core/Domain/DTOs/Contact/ContactSubmissionRequestDto.cs` | `Category` **anulável**, para distinguir ausência do valor 0 |
| `Core/Domain/DTOs/Contact/ContactSubmissionResultDto.cs` | `Accepted` e `RetryAfterSeconds`; erros ficam no envelope |
| `Core/Domain/DTOs/Contact/ContactEmailPayload.cs` | Dados já normalizados e sanitizados |
| `Core/Domain/Validators/Contact/SubmitContactCommandValidator.cs` | Regras da seção 5.1 do Levantamento |
| `Core/Domain/Localization/MessageKeys/ContactMessageKeys.cs` | Chaves `Contact.*` |
| `Core/Infrastructure/Localization/Resources/ContactMessages{,.pt-BR,.es-ES}.resx` | Mensagens e nomes das categorias |

**Arquivos alterados**

- `Core/Service/Localization/ValidationMessageService.cs`: prefixo `Contact.` e seu `ResourceManager`.
- `Core/Domain/Options/ApiRateLimitingOptions.cs`: constantes, enum, `switch` de `GetPolicyName`, getter de `Policy` e `Defaults` para `contact-submit` (5/60 s) e `contact-challenge` (30/60 s).
- `API/appsettings.json`: `RateLimiting:Policies` e seção `ContactSupport`, com destinatário vazio.
- `backend/Directory.Packages.props` e csproj do Core: `Markdig` e `HtmlSanitizer`. Conferir versão, licença, CVE e dependências transitivas na hora da adição.

**Chaves mínimas:** `Contact.Accepted`, `Contact.CategoryRequired`, `Contact.CategoryInvalid`, `Contact.SubjectLength`, `Contact.SubjectSingleLine`, `Contact.IdentityLength`, `Contact.ReplyEmailInvalid`, `Contact.DescriptionLength`, `Contact.ChallengeInvalid`, `Contact.ChallengeExpired`, `Contact.ChallengeTooFast`, `Contact.ChallengeAlreadyUsed`, `Contact.DuplicateBlocked`, `Contact.DispatchFailed`, `Contact.NotProvided` e `Contact.Category.<Valor>`.

**Pronto quando:** compila, a paridade dos 3 resx tem teste e uma chave `Contact.*` é resolvida nos 3 idiomas.

### 3.2 BE-2: proteção e sanitização

**`IContactChallengeService`** (`Core/Service/Security/ContactChallengeService.cs`)
- `Issue()` gera salt de 16 bytes e número com `RandomNumberGenerator`.
- `Validate(solution)` não guarda estado. Confere algoritmo, assinatura, expiração, idade mínima e solução.
- A assinatura cobre `algorithm`, `salt`, `challenge`, `maxNumber`, emissão, expiração e versão do pepper, em formato canônico com separador fixo.
- Usa `IIdentifierHasher` com a finalidade nova `contact-challenge` em `KeyPurposes`. O pepper nunca é lido diretamente.

**`IContactSubmissionGuard`** (`Core/Service/Security/ContactSubmissionGuard.cs`), singleton em memória

```csharp
public interface IContactSubmissionGuard
{
    bool TryConsumeChallenge(string challenge, DateTimeOffset expiresAtUtc);
    ContactReservation TryReserve(string originHash, string contentHash);
    void Release(ContactReservation reservation);
}
```

- `TryReserve` descarta horários com mais de 60 s, conta e reserva **sob o mesmo lock**. Se cheio, devolve `RetryAfterSeconds` arredondado para cima, entre 1 e 60.
- `TryConsumeChallenge` é um "adicionar se ausente", mantido até a expiração.
- `Release` remove só aquela reserva e pode ser chamado mais de uma vez.
- O teto global por hora fica no mesmo guarda.
- Usa `TimeProvider`, para testar sem esperar.
- Limpa entradas vencidas e limita o total de chaves. Ao atingir o limite, **recusa** em vez de liberar.
- Trocar por Redis depois exige só outra implementação da interface (**D9**).

**`IContactFingerprintService`** (`Core/Service/Security/ContactFingerprintService.cs`)
- Origem: IPv4 mapeado normalizado, IPv6 em /64 e HMAC com a finalidade `contact-origin`.
- Conteúdo: normalização da seção 7.3 do Levantamento e HMAC com finalidade própria.
- IP ausente usa uma chave fixa compartilhada e registra aviso: o limite fica mais rígido, nunca desligado.

**`IContactMarkdownRenderer`** (`Core/Service/Security/ContactMarkdownRenderer.cs`)
1. **Pré-processamento:** remove só as tags `<span style="color: ...">` do plugin de cor, mantendo o texto; remove `@cols=n:` e `@rows=n:`; transforma blocos `$$chart` e `$$uml` em blocos de código.
2. **Markdig** com `DisableHtml()` e apenas tabelas, listas de tarefas e tachado. **Não usar `UseAdvancedExtensions()`**: ela inclui atributos genéricos, que permitem injetar `style` e `on*` pela sintaxe Markdown.
3. **HtmlSanitizer** com lista de permissão: `p`, `br`, `strong`, `em`, `del`, `h1` a `h4`, `ul`, `ol`, `li`, `blockquote`, `pre`, `code`, `table`, `thead`, `tbody`, `tr`, `th`, `td`, `hr` e `a`. Em `a`, só `href` com `https` ou `mailto`. Sem `class`, `style`, `id` nem `img`.
4. Itens de tarefa viram texto (`[x]` ou `[ ]`), porque `input` não é permitido.

Expressões regulares com timeout ou `GeneratedRegex` sem retrocesso, pois a entrada é pública.

**Pronto quando:** CA-06 a CA-10 e CA-14 têm testes unitários.

### 3.3 BE-3: envio, handlers e controller

**Envio.** O caminho depende de **D7**:

| | A: método no serviço atual (pedido original) | B: serviço separado (recomendado) |
|---|---|---|
| Interface | `SendContactSupportMessageAsync` em `IAccountEmailDispatchService` | `IContactEmailDispatchService` |
| Núcleo de envio | Método privado atual, com política por parâmetro | Extraído para um componente interno usado pelos dois |
| Efeito nos testes atuais | Construtor muda; ajustar `AccountEmailDispatchServiceTests` | Idem, pela extração |
| Vantagem | Menos arquivos | Interface de conta não ganha outra responsabilidade |

Nos dois casos:
- 2 retentativas (3 tentativas) e 15 s no total, com `CancellationTokenSource` ligado ao da requisição. Os e-mails de conta mantêm a política atual.
- O resultado distingue **aceito**, **recusado** e **incerto**. Timeout interno é incerto e não pode virar 500.
- Destinatário vazio: recusa, com aviso sem dados pessoais.
- Todas as variáveis de texto são codificadas em HTML **uma única vez**, conforme a confirmação do SmartCoreHub.

**CQRS** (`Core/Service/Cqrs/Contact/`)
- `Queries/IssueContactChallengeQuery` e handler.
- `Commands/SubmitContactCommand` e handler, com o fluxo da seção 1. O Command recebe IP, `userId` opcional e cultura. Sem transação de banco.

**`ContactController`** (`API/Controllers/V1/ContactController.cs`)
- Herda `BaseApiController`; `[AllowAnonymous]`, `[Route("api/v1/contact")]`, `[Produces]`.
- `GET challenge`: `contact-challenge` e `no-store`.
- `POST`: `contact-submit`, `multipart/form-data` e tamanho máximo da seção 3.4. IP por `GetApplicationIp()`; usuário por `UserClaimsHelper.TryGetUserId(User)`.
- 429 de repetição grava `Retry-After` e `data.retryAfterSeconds`.

**CORS.** Expor `Retry-After`. Testar o 429 do limitador com `Origin`: ele pode sair antes do middleware de CORS e chegar ao navegador como erro de rede. **[A confirmar]**

**DI.** `ContactSupportExtensions.AddKcmContactSupport`.

**Template.** `docs/others/tamplateemail/kcm_ContactSupportMessage/13-ContactSupportMessage.<cultura>.html`, com blocos `BEGIN/END BODY`, assunto sugerido e linha na tabela do README.

**Logs.** Só evento, categoria, resultado, contagem, tempo de espera e hash curto da origem. Nunca o Command inteiro.

**Pronto quando:** CA-05, CA-12 (lado da API), CA-13 e CA-16 têm testes.

### 3.4 BE-IMG: imagens (futuro; fora do envio na v0.5)

Requisitos nas seções 5.6, 7.4 e 8.4 do Levantamento. Imagens são **permitidas por padrão** (`ContactSupport__Images__Enabled` em `true`), processadas **exclusivamente em memória** via `SkiaSharp` e embutidas inline em base64 no `MessageHtml` do e-mail **após** a sanitização do Markdown. **Não há** `IContactImageStore`, `IContactImageLinkSigner`, blob/disco/banco nem endpoint `GET /api/v1/contact/images/{token}`.

| Peça | Responsabilidade |
|---|---|
| `ContactImageOptions` | Chave `Enabled`, `MaxCount`, `MaxTotalBytes`, `MaxConcurrentProcessing`, `ProcessingTimeoutSeconds` |
| `IContactImageProcessor` | Valida magic bytes, dimensões, quadro único e recria a imagem em memória sem metadados |

**Processamento, nesta ordem**
1. Recurso ligado, quantidade e soma. Falhou: 400 sem abrir arquivo.
2. Tipo pelos primeiros bytes: PNG, JPEG ou WebP.
3. Dimensões pelo cabeçalho, **antes** de decodificar: até 4096 px por lado e 16 milhões de pixels.
4. Um único quadro.
5. Decodificar, aplicar a orientação EXIF e recriar uma imagem nova **em memória**, sem metadados. O arquivo original nunca é guardado nem registrado em log.
6. Passar os bytes recriados para `IContactMarkdownRenderer.Render(..., inlineImagesByIndex)`, que insere `<img src="data:{contentType};base64,{base64}" alt="{htmlEncodedAlt}" style="max-width:100%;height:auto;" />` apenas **após** a sanitização (mantendo `<img>` e `data:` do usuário 100% bloqueados).

- Limitar processamentos simultâneos com `SemaphoreSlim`, porque decodificar consome memória.
- Processar só depois da reserva, para que o custo fique atrás de todas as proteções. Falha na imagem libera a vaga.
- Tempo máximo de 10 s para imagens, além dos 15 s do envio.
- Imagens não entram no hash de conteúdo. Trocar um pixel não pode burlar a regra dos 3 envios.

**Tamanho do corpo:** `POST` em `multipart/form-data` com `[RequestSizeLimit(1_048_576)]`, e `payload` limitado a 64 KB.

**Pronto quando:** CA-21 a CA-24 têm testes.

### 3.5 BE-4: testes

| Classe | Casos principais |
|---|---|
| `ContactSubmissionGuardTests` | 3 passam e o 4º bloqueia; **10 simultâneas resultam em 3**; bloqueio não renova a janela; liberação; expiração exata em 60 s; limite de chaves; teto global |
| `ContactChallengeServiceTests` | Válido; cada campo adulterado; expirado; menos de 3 s; número errado; versão de pepper desconhecida |
| `ContactFingerprintServiceTests` | IPv4 mapeado, IPv6 no mesmo /64, IP ausente; caixa, espaços, Unicode e caractere invisível |
| `ContactMarkdownRendererTests` | XSS por HTML, link, imagem, `data:` e atributo Markdown; cor, mesclagem, gráfico e UML; entrada de 10 mil caracteres hostil em tempo limitado |
| `ContactImageProcessorTests` | Tipo falso, SVG, GIF, animada, dimensões abusivas, arquivo truncado; imagem com metadados e código no fim do arquivo sai limpa |
| Inline base64 pós-sanitização | `<img>` e `data:` do usuário bloqueados; `kcm-image:n` recriada em memória entra como `data:image/...;base64,...` com `alt` HTML-encoded; `/images/{token}` responde 404 |
| Chave desligada | Imagem recusada na API; envio só com texto funciona |
| `SubmitContactCommandValidatorTests` | Limites de cada campo; categoria ausente, numérica e desconhecida; quebra de linha no assunto |
| `SubmitContactCommandHandlerTests` | Ordem das etapas; honeypot não envia; recusa libera e incerto mantém a vaga |
| Testes do serviço de e-mail | Template, destinatário, cultura e variáveis; orçamento de tempo; e-mails de conta sem mudança |
| `ContactControllerTests` | 202, 400, 429 com cabeçalho e corpo, 503 |
| Integração (`KinkConsentManager.API.Tests`) | Limites, 429 com CORS, corpo grande, log sem dados pessoais, dependências resolvidas |

- Sucesso usa `CapturingNotificationDispatchClient`. O `NullNotificationDispatchClient` **sempre falha com 503** e só serve para esse cenário.
- Estender `DependencyInjectionGraphTests`, `RateLimitingAndLogRedactionIntegrationTests`, `SecurityMiddlewareIntegrationTests` e `ValidationMessageServiceTests`.
- Um teste compara os códigos de categoria com os do frontend.

```powershell
# em backend/
dotnet build KinkConsentManager.sln -c Release
dotnet test KinkConsentManager.sln -c Release
```

### 3.6 CFG: ambiente e documentação

| Item | Onde |
|---|---|
| Variáveis de contato e do envio de e-mail | `API/docker-compose.yml`, `API/docker-compose.prod.yml`, `ci-cd/azure-container-apps/env.containerapps.example` |
| Repassar as mesmas variáveis e `ForwardedHeaders__KnownNetworks__0` | `ci-cd/azure-container-apps/deploy-containerapp.ps1` e o equivalente `.sh` |
| Guias | `ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md` e `ci-cd/GUIA_MIGRACAO_FLYIO_RAILWAY_AZURE_DEVOPS.md` |
| Template cadastrado | SmartCoreHub, em cada ambiente |
| Armazenamento privado com exclusão automática em `RetentionDays` | SmartCoreHub ou conta de armazenamento, em cada ambiente |
| Feature documentada | `docs/README.md` e `docs/ARCHITECTURE.md` |

A produção do frontend aponta para um App Service, enquanto os scripts descrevem Container Apps. Confirmar qual ambiente recebe as variáveis.

---

## 4. Riscos

| Risco | Efeito | Mitigação |
|---|---|---|
| Rede confiável não configurada | Todos dividem o mesmo limite, e 5 envios por minuto bloqueiam o site inteiro | Conferir o IP visto pela API em homologação antes de publicar |
| Escala para mais de uma réplica | Cada réplica conta sozinha | Documentar no deploy; migrar o guarda para Redis antes de escalar |
| Escape do SmartCoreHub desconhecido | HTML exibido como código ou injeção | D12 antes de BE-3 |
| Timeout após aceite | E-mail duplicado se a pessoa reenviar | Vaga mantida; idempotência, se o SmartCoreHub oferecer |
| Falha no decodificador de imagem | Execução de código ou queda da API | Limites antes de decodificar, biblioteca atualizada e chave para desligar |
| Imagem íntima ou ilegal enviada por anônimo | Obrigação legal e exposição da equipe | D16 antes da publicação |

**Reversão:** sem migration. Imagens: desligar a chave da API; as já guardadas expiram no prazo. Remover o link do rodapé e as rotas desliga a feature; destinatário vazio interrompe o envio.
