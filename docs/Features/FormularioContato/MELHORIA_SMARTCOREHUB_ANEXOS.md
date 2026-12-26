# Melhoria no SmartCoreHub: anexos no despacho de notificações

**Sistema a alterar:** SmartCoreHub (API e `SmartCoreHub.Core.SDK`) · **Solicitante:** KinkConsentManager, feature `FormularioContato`
**Versão:** 1.0 · **Data:** 26/12/2026 · **Status:** proposta, não implementada

O estado atual foi lido no código-fonte local do SmartCoreHub (commit `7ed36d43`). Não foi conferido se essa é a versão publicada. **[A confirmar]** marca o que ainda precisa de teste.

---

## 1. Resumo

O endpoint `POST api/notification-dispatch` só aceita texto. O KinkConsentManager (KCM) precisa enviar ao suporte até 3 imagens por mensagem de contato, e por isso o recurso de imagem fica desativado no KCM até esta melhoria.

**Pedido:** aceitar uma lista opcional de anexos no despacho de e-mail, com validação no Hub e entrega por Resend e SMTP. Quem não usa anexos não muda nada.

**Pré-requisito:** o limite de 3 e-mails por destinatário a cada 15 minutos (seção 7.1) já afeta o formulário de contato, mesmo sem anexo, e deve ser resolvido primeiro.

## 2. Situação atual

Caminhos relativos a `backend/` do SmartCoreHub.

| Etapa | Arquivo | Limitação |
|---|---|---|
| Contrato HTTP | `Core/SmartCoreHub.Core.SDK/Client/Notifications/Models/InboundNotificationDispatchRequestDto.cs` | Sem campo de anexo |
| Client do SDK | `.../Client/Notifications/Models/NotificationDispatchCall.cs`, `NotificationDispatchClient.cs` | Sem campo de anexo |
| Validação | `Implementations/SmartCoreHub.Domain/Validators/Notifications/InboundNotificationDispatchRequestDtoValidator.cs` | Cada variável tem no máximo 16.384 caracteres; no máximo 50 variáveis |
| Modelos internos | `Implementations/SmartCoreHub.Domain/DTOs/Notifications/NotificationDispatchModels.cs` | `NotificationDispatchRequest` e `NotificationDispatchPayload` sem anexo |
| Fila | `Implementations/SmartCoreHub.Service/Notifications/Outbox/NotificationOutboxQueue.cs` | Em memória e sem limite de itens |
| Mensagem de e-mail | `Core/SmartCoreHub.Core.SDK/Domain/DTOs/Email/EmailMessageDto.cs` | Só assunto, corpo e destinatários |
| Envio | `.../Service/Email/Adapters/ResendEmailAdapter.cs`, `.../Service/Email/SmtpEmailStrategy.cs` | Não repassam anexos |

O pacote `Resend` 0.34.0, já usado pelo Hub, tem `EmailMessage.Attachments` e `EmailAttachment` (`Filename`, `Content`, `ContentType`, `ContentId`). O SMTP pode usar `System.Net.Mail.Attachment`. Não é preciso biblioteca nova.

### Por que não usar as variáveis de texto

- Uma imagem com mais de cerca de 12 KB já passa de 16.384 caracteres em base64.
- Clientes de e-mail como o Gmail bloqueiam imagens `data:` no corpo.
- Aumentar o limite de todas as variáveis abriria espaço para abuso em todos os modelos.

## 3. Escopo

**Incluído:** anexos no canal `Email`, nos modos `Enqueue` e `Sync`, por Resend e SMTP; validação, limites, configuração, testes e nova versão do SDK.

**Fora desta versão:**

- anexos em SMS, WhatsApp e push;
- arquivo por URL, que exporia o Hub a acesso indevido à rede interna (SSRF);
- armazenamento de anexos em disco, banco ou blob;
- imagem dentro do corpo por `cid:`, tratada como evolução na seção 9.

## 4. Contrato proposto

### 4.1 Requisição

Novo campo opcional `attachments`. Ausente, nulo ou vazio mantém o comportamento atual.

```json
{
  "templateKey": "kcm_ContactSupportMessage",
  "recipient": { "protection": "Plain", "value": "destinatario@example.com" },
  "variables": { "Subject": { "protection": "Plain", "value": "Dúvida" } },
  "attachments": [
    {
      "fileName": "imagem-1.jpg",
      "contentType": "image/jpeg",
      "contentBase64": "..."
    }
  ]
}
```

### 4.2 Tipos no SDK

```csharp
/// <summary>Anexo no contrato HTTP.</summary>
public sealed class InboundNotificationAttachmentDto
{
    public string FileName { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public string ContentBase64 { get; set; } = string.Empty;
}

/// <summary>Anexo informado pela aplicação cliente, em bytes.</summary>
public sealed class NotificationAttachment
{
    public required string FileName { get; init; }
    public required string ContentType { get; init; }
    public required ReadOnlyMemory<byte> Content { get; init; }
}
```

- `InboundNotificationDispatchRequestDto` recebe `List<InboundNotificationAttachmentDto>? Attachments`.
- `NotificationDispatchCall` recebe `IReadOnlyList<NotificationAttachment>? Attachments`; o client converte para base64.
- `EnqueueEmailAsync` não muda. Quem precisa de anexo usa `EnqueueAsync` ou `SendSyncAsync` com `NotificationDispatchCall`. Assim nenhum consumidor atual quebra.
- O SDK compila para mais de uma versão do .NET: conferir `required` e `init` em cada alvo. **[A confirmar]**

### 4.3 Erros

| Situação | Status | Chave sugerida |
|---|---|---|
| Anexos desativados no Hub ou na aplicação | 400 | `DispatchAttachmentsDisabled` |
| Quantidade acima do limite | 400 | `DispatchAttachmentCountExceeded` |
| Arquivo ou total acima do limite | 400 | `DispatchAttachmentTooLarge` |
| Tipo não permitido ou conteúdo diferente do tipo declarado | 400 | `DispatchAttachmentTypeNotAllowed` |
| Base64 ou nome inválido | 400 | `DispatchAttachmentInvalid` |
| Canal diferente de e-mail | 400 | `DispatchAttachmentChannelNotSupported` |
| Fila sem espaço | 503 | `DispatchQueueFull` |

Cada chave precisa de texto em todos os idiomas já mantidos pelo Hub.

## 5. Regras e limites

| Regra | Valor inicial |
|---|---|
| Anexos por mensagem | 3 |
| Tamanho por arquivo, já decodificado | 1 MB |
| Total por mensagem, já decodificado | 2 MB |
| Tipos permitidos | `image/jpeg`, `image/png`, `image/webp` |

O KCM envia até 3 imagens que somam no máximo 900.000 bytes, cerca de 1,2 MB em base64.

```json
"NotificationAttachments": {
  "Enabled": false,
  "MaxCount": 3,
  "MaxBytesPerFile": 1048576,
  "MaxTotalBytes": 2097152,
  "AllowedContentTypes": [ "image/jpeg", "image/png", "image/webp" ]
}
```

O recurso nasce desligado no Hub e é habilitado por aplicação, começando pelo KCM.

### 5.1 Segurança

1. Calcular o tamanho pelo comprimento do base64 **antes** de decodificar.
2. Conferir os primeiros bytes do arquivo contra o tipo declarado. Não confiar em extensão nem em `contentType`.
3. Aceitar em `fileName` só letras, números, ponto, hífen e sublinhado, até 100 caracteres. Recusar barras, quebras de linha e caracteres de controle.
4. Recusar SVG, HTML, executáveis e compactados: ficam fora da lista de tipos.
5. Limitar o corpo da requisição nesse endpoint, por exemplo a 4 MB.
6. Exigir as mesmas permissões de ApiKey já cobradas pelo despacho.

### 5.2 Privacidade (LGPD)

- Não registrar em log nome, conteúdo ou hash do anexo. Registrar só quantidade e total de bytes.
- Não gravar anexos. Eles existem em memória até o fim do envio.
- O conteúdo trafega em base64 dentro do HTTPS. A cifra por valor (`InboundProtectedValueDto`) não cobre anexos nesta versão; registrar isso como decisão.

## 6. Alterações por componente

| # | Componente | Alteração |
|---|---|---|
| 1 | SDK, `Client/Notifications` | Tipos da seção 4.2 e conversão em `BuildWireRequest` |
| 2 | Validador do contrato | Regras da seção 5 |
| 3 | `InboundNotificationDispatchService` | Checar habilitação por aplicação, decodificar e repassar |
| 4 | `NotificationDispatchRequest` e `NotificationDispatchPayload` | Novo campo `Attachments`, em bytes |
| 5 | `NotificationDispatcherService` | Copiar os anexos para o payload |
| 6 | `NotificationOutboxQueue` | Limitar itens e bytes pendentes: 100 mensagens com 2 MB ocupam cerca de 200 MB |
| 7 | `EmailNotificationGateway` e `EmailMessageDto` | Repassar os anexos |
| 8 | `ResendEmailAdapter` | Preencher `EmailMessage.Attachments` |
| 9 | `SmtpEmailStrategy` | Adicionar `Attachment` e liberar `MailMessage`, que hoje não é descartado |
| 10 | `EmailDispatchGuard` | Incluir o hash dos anexos na deduplicação. Hoje ela usa destinatário, assunto e corpo: dois e-mails de mesmo texto e imagens diferentes seriam tratados como repetidos |
| 11 | Demais gateways | Recusar anexos com erro claro |

## 7. Problemas relacionados encontrados na leitura

São independentes do anexo e afetam o formulário de contato **já na versão só com texto**.

### 7.1 Mensagens de contato podem ser perdidas (prioridade alta)

- `EmailDispatchGuard` permite **3 e-mails por destinatário a cada 15 minutos** (`EmailDispatchGuard` em `APIs/SmartCoreHub.API/appsettings.json`).
- Todas as mensagens de contato vão para a **mesma caixa** de suporte. A 4ª mensagem em 15 minutos, mesmo de outra pessoa, é bloqueada.
- No modo `Enqueue`, usado pelo KCM, o Hub aceita o pedido antes dessa checagem. A pessoa vê sucesso, mas o e-mail não sai.
- `NotificationOutboxProcessor` incrementa `RetryCount`, mas não devolve a mensagem à fila. A falha fica só no log.

**Pedido:** permitir limite próprio por aplicação e modelo, por exemplo 60 por hora para `kcm_ContactSupportMessage`, e reenfileirar falhas temporárias com número máximo de tentativas. A proteção atual deve continuar valendo para os e-mails de conta.

**Confirmar em produção:** se esses valores foram alterados por variável de ambiente.

### 7.2 HTML pronto não pode ser enviado ao modelo

`NotificationTemplateEngine` codifica todas as variáveis do corpo. Isso é correto por segurança, mas impede texto formatado: a pessoa do suporte veria `<p>` escrito na mensagem.

**Pedido, opcional:** marcar no cadastro do modelo quais variáveis aceitam HTML, sempre passando pelo sanitizador do Hub. Até lá, o KCM pode enviar texto simples.

### 7.3 Falhas perdidas ao reiniciar

A fila fica em memória. Mensagens pendentes somem se o Hub reiniciar. Vale avaliar fila persistente; nesse caso, rever a regra de não gravar anexos.

### 7.4 O sanitizador apaga texto comum

`RichContentSanitizerHelper.SanitizeEmailHtml` roda sobre o corpo já preenchido e remove `data:` em qualquer lugar, sem diferenciar maiúsculas. Quem escreve "Data: 12/05" tem a palavra apagada: chega " 12/05". O mesmo ocorre com `javascript:` e com trechos como ` onde=valor`.

**Pedido:** limitar essas remoções a atributos de tags HTML, sem tocar no texto.

## 8. Critérios de aceite

1. Requisição sem `attachments` tem o mesmo resultado de hoje, inclusive com versões antigas do SDK.
2. E-mail com 3 imagens que somam 900.000 bytes chega com os 3 arquivos íntegros, por Resend e por SMTP.
3. Arquivo acima do limite é recusado antes da decodificação.
4. HTML ou SVG declarado como `image/png` é recusado.
5. Nome com barra ou quebra de linha é recusado.
6. Mesmo texto com imagens diferentes não é tratado como repetido.
7. Com a fila cheia, o Hub responde 503 e a memória não cresce sem limite.
8. Os logs não contêm nome nem conteúdo dos anexos.
9. Quatro mensagens de contato diferentes em 15 minutos chegam ao suporte.
10. Uma mensagem com "Data: 12/05" chega sem alteração.

## 9. Ordem sugerida

| Etapa | Entrega |
|---|---|
| 1 | Limite por aplicação e modelo e nova tentativa em falha temporária (7.1); sanitizador que preserva o texto (7.4) |
| 2 | Contrato, validação e configuração, com o recurso desligado |
| 3 | Entrega por Resend e SMTP, deduplicação e limite da fila |
| 4 | Testes, documentação e publicação do SDK |
| 5 | Homologação com o KCM e ativação para essa aplicação |
| Futuro | Imagem no corpo por `cid:`, usando `ContentId`. Conferir se o sanitizador do Hub preserva esse esquema **[A confirmar]** |

## 10. O que muda no KCM depois

1. Atualizar o SDK e enviar as imagens processadas em `NotificationDispatchCall.Attachments`, com nomes neutros (`imagem-1.jpg`).
2. Trocar cada `kcm-image:<n>` do texto por uma referência legível, como "[imagem 1 em anexo]".
3. Religar as imagens na configuração da API e do frontend.
4. Homologar com envio real e atualizar os documentos da feature.

## 11. Decisões pendentes

| # | Decisão | Recomendação |
|---|---|---|
| 1 | Limite de e-mails para a caixa de suporte | 60 por hora, igual ao teto global do KCM |
| 2 | Cifrar o conteúdo dos anexos além do HTTPS | Não nesta versão |
| 3 | Aceitar PDF | Não nesta versão |
| 4 | Fila persistente | Avaliar em demanda própria |
