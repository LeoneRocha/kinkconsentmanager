namespace KinkConsentManager.Core.Domain.Localization.MessageKeys;

/// <summary>Chaves canônicas de mensagens do fluxo do formulário público de contato.</summary>
public static class ContactMessageKeys
{
    /// <summary>Mensagem recebida e aceita para despacho.</summary>
    public const string Accepted = "Contact.Accepted";

    /// <summary>Categoria não informada.</summary>
    public const string CategoryRequired = "Contact.CategoryRequired";

    /// <summary>Categoria inválida ou desconhecida.</summary>
    public const string CategoryInvalid = "Contact.CategoryInvalid";

    /// <summary>Assunto fora do tamanho permitido (5 a 150 caracteres).</summary>
    public const string SubjectLength = "Contact.SubjectLength";

    /// <summary>Assunto contém quebra de linha.</summary>
    public const string SubjectSingleLine = "Contact.SubjectSingleLine";

    /// <summary>Identificação excede o tamanho permitido (até 120 caracteres).</summary>
    public const string IdentityLength = "Contact.IdentityLength";

    /// <summary>Identificação contém quebra de linha.</summary>
    public const string IdentitySingleLine = "Contact.IdentitySingleLine";

    /// <summary>E-mail de retorno inválido ou acima de 254 caracteres.</summary>
    public const string ReplyEmailInvalid = "Contact.ReplyEmailInvalid";

    /// <summary>Descrição fora do tamanho permitido (20 a 10.000 caracteres).</summary>
    public const string DescriptionLength = "Contact.DescriptionLength";

    /// <summary>Texto longo demais (descrição acima de 10.000 ou variável acima do limite do Hub).</summary>
    public const string DescriptionTooLong = "Contact.DescriptionTooLong";

    /// <summary>Desafio anti-bot inválido ou adulterado.</summary>
    public const string ChallengeInvalid = "Contact.ChallengeInvalid";

    /// <summary>Desafio anti-bot expirado.</summary>
    public const string ChallengeExpired = "Contact.ChallengeExpired";

    /// <summary>Envio realizado antes do tempo mínimo do desafio.</summary>
    public const string ChallengeTooFast = "Contact.ChallengeTooFast";

    /// <summary>Desafio anti-bot já utilizado.</summary>
    public const string ChallengeAlreadyUsed = "Contact.ChallengeAlreadyUsed";

    /// <summary>Envio repetido bloqueado temporariamente na janela de 60 segundos.</summary>
    public const string DuplicateBlocked = "Contact.DuplicateBlocked";

    /// <summary>Teto de envios por hora da mesma origem atingido.</summary>
    public const string OriginLimit = "Contact.OriginLimit";

    /// <summary>Falha ou indisponibilidade ao despachar o e-mail de suporte.</summary>
    public const string DispatchFailed = "Contact.DispatchFailed";

    /// <summary>Texto exibido no e-mail quando campo opcional não foi preenchido.</summary>
    public const string NotProvided = "Contact.NotProvided";

    /// <summary>Imagens enviadas com o recurso desabilitado na API.</summary>
    public const string ImagesDisabled = "Contact.ImagesDisabled";

    /// <summary>Imagem inválida, corrompida, com formato não suportado ou referência inconsistente.</summary>
    public const string ImageInvalid = "Contact.ImageInvalid";

    /// <summary>Quantidade ou tamanho total de imagens acima do limite.</summary>
    public const string ImageLimit = "Contact.ImageLimit";

    /// <summary>Corpo da requisição ou parte JSON acima do tamanho permitido.</summary>
    public const string PayloadTooLarge = "Contact.PayloadTooLarge";

    /// <summary>Corpo da requisição ou JSON de payload inválido.</summary>
    public const string PayloadInvalid = "Contact.PayloadInvalid";

    /// <summary>Rótulo da categoria Sugestão.</summary>
    public const string CategorySuggestion = "Contact.Category.Suggestion";

    /// <summary>Rótulo da categoria Reclamação.</summary>
    public const string CategoryComplaint = "Contact.Category.Complaint";

    /// <summary>Rótulo da categoria Ajuda.</summary>
    public const string CategoryHelp = "Contact.Category.Help";

    /// <summary>Rótulo da categoria Dúvida de uso.</summary>
    public const string CategoryUsageQuestion = "Contact.Category.UsageQuestion";

    /// <summary>Rótulo da categoria Erro técnico.</summary>
    public const string CategoryTechnicalBug = "Contact.Category.TechnicalBug";

    /// <summary>Rótulo da categoria Conta e acesso.</summary>
    public const string CategoryAccountAccess = "Contact.Category.AccountAccess";

    /// <summary>Rótulo da categoria Privacidade e dados.</summary>
    public const string CategoryPrivacyLgpd = "Contact.Category.PrivacyLgpd";

    /// <summary>Rótulo da categoria Segurança ou abuso.</summary>
    public const string CategorySecurityAbuse = "Contact.Category.SecurityAbuse";

    /// <summary>Rótulo da categoria Parceria e imprensa.</summary>
    public const string CategoryPartnershipPress = "Contact.Category.PartnershipPress";

    /// <summary>Rótulo da categoria Outro.</summary>
    public const string CategoryOther = "Contact.Category.Other";
}

/// <summary>Códigos estáveis de erro da API do formulário de contato (contrato §8.3).</summary>
public static class ContactErrorCodes
{
    /// <summary>Assinatura, formato ou solução do desafio inválida.</summary>
    public const string ChallengeInvalid = "CONTACT_CHALLENGE_INVALID";

    /// <summary>Desafio expirado.</summary>
    public const string ChallengeExpired = "CONTACT_CHALLENGE_EXPIRED";

    /// <summary>Envio anterior ao tempo mínimo.</summary>
    public const string ChallengeTooFast = "CONTACT_CHALLENGE_TOO_FAST";

    /// <summary>Desafio já consumido anteriormente.</summary>
    public const string ChallengeAlreadyUsed = "CONTACT_CHALLENGE_ALREADY_USED";

    /// <summary>Envio repetido bloqueado na janela móvel.</summary>
    public const string DuplicateBlocked = "CONTACT_DUPLICATE_BLOCKED";

    /// <summary>Teto de envios por hora da mesma origem atingido.</summary>
    public const string OriginLimit = "CONTACT_ORIGIN_LIMIT";

    /// <summary>Serviço de e-mail indisponível, não configurado ou teto global atingido.</summary>
    public const string DispatchFailed = "CONTACT_DISPATCH_FAILED";

    /// <summary>Imagens enviadas com recurso desligado na API.</summary>
    public const string ImagesDisabled = "CONTACT_IMAGES_DISABLED";

    /// <summary>Imagem inválida ou referência inconsistente.</summary>
    public const string ImageInvalid = "CONTACT_IMAGE_INVALID";

    /// <summary>Quantidade ou soma das imagens acima do limite.</summary>
    public const string ImageLimit = "CONTACT_IMAGE_LIMIT";

    /// <summary>Payload ausente ou malformado.</summary>
    public const string PayloadInvalid = "CONTACT_PAYLOAD_INVALID";

    /// <summary>Payload acima do limite permitido.</summary>
    public const string PayloadTooLarge = "CONTACT_PAYLOAD_TOO_LARGE";

    /// <summary>Texto longo demais para envio.</summary>
    public const string DescriptionTooLong = "CONTACT_DESCRIPTION_TOO_LONG";
}
