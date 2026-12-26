namespace KinkConsentManager.Core.Domain.Options;

/// <summary>Opções de configuração do formulário público de contato e suporte.</summary>
public sealed class ContactSupportOptions
{
    /// <summary>Nome da seção no <c>appsettings.json</c> e variáveis de ambiente.</summary>
    public const string SectionName = "ContactSupport";

    /// <summary>E-mail destinatário da equipe de suporte. Vazio recusa o envio com 503.</summary>
    public string RecipientEmail { get; set; } = string.Empty;

    /// <summary>Chave do template de e-mail cadastrado no SmartCoreHub.</summary>
    public string TemplateKey { get; set; } = "kcm_ContactSupportMessage";

    /// <summary>E-mail alternativo exibido ao usuário em caso de indisponibilidade do serviço.</summary>
    public string SupportEmailFallback { get; set; } = "support@kinkconsentmanager.com";

    /// <summary>Cultura fixa do e-mail enviado à equipe de suporte (decisão D10).</summary>
    public string EmailCultureCode { get; set; } = "pt-BR";

    /// <summary>Tempo mínimo (em segundos) entre a emissão do desafio e o envio.</summary>
    public int MinSubmitElapsedSeconds { get; set; } = 3;

    /// <summary>Valor máximo permitido para o número da prova de trabalho.</summary>
    public int ChallengeMaxNumber { get; set; } = 200_000;

    /// <summary>Validade (em segundos) do desafio anti-bot.</summary>
    public int ChallengeTtlSeconds { get; set; } = 300;

    /// <summary>Janela móvel (em segundos) para bloqueio de envios repetidos.</summary>
    public int DuplicateWindowSeconds { get; set; } = 60;

    /// <summary>Quantidade máxima de envios do mesmo conteúdo pela mesma origem na janela.</summary>
    public int MaxDuplicateSubmissionsPerWindow { get; set; } = 3;

    /// <summary>Quantidade máxima de chaves rastreadas em memória pelo guarda anti-abuso.</summary>
    public int MaxTrackedKeys { get; set; } = 10_000;

    /// <summary>Orçamento máximo total (em segundos) para o despacho do e-mail.</summary>
    public int DispatchTimeoutSeconds { get; set; } = 15;

    /// <summary>Quantidade de retentativas no despacho do e-mail de contato.</summary>
    public int DispatchRetryCount { get; set; } = 2;

    /// <summary>Atraso (em segundos) entre tentativas de despacho.</summary>
    public int DispatchRetryDelaySeconds { get; set; } = 2;

    /// <summary>Teto de envios aceitos por hora para a mesma origem (IP).</summary>
    public int OriginHourlyLimit { get; set; } = 10;

    /// <summary>Teto global de envios aceitos por hora (decisão D14).</summary>
    public int GlobalHourlyLimit { get; set; } = 60;

    /// <summary>Opções de processamento e armazenamento de imagens anexadas pelo usuário.</summary>
    public ContactImageOptions Images { get; set; } = new();
}

/// <summary>Opções de imagens anexadas no formulário de contato (processadas exclusivamente em memória).</summary>
public sealed class ContactImageOptions
{
    /// <summary>
    /// Indica se o envio de imagens está habilitado na API. Desligado: o SmartCoreHub ainda não aceita anexo.
    /// O validador de opções impede ligar enquanto não houver entrega de imagem.
    /// </summary>
    public bool Enabled { get; set; }

    /// <summary>Quantidade máxima de imagens por mensagem.</summary>
    public int MaxCount { get; set; } = 3;

    /// <summary>Soma máxima (em bytes) das imagens por mensagem.</summary>
    public int MaxTotalBytes { get; set; } = 900_000;

    /// <summary>Quantidade máxima de decodificações/recriações simultâneas de imagem.</summary>
    public int MaxConcurrentProcessing { get; set; } = 2;

    /// <summary>Tempo máximo (em segundos) para o processamento das imagens de um envio.</summary>
    public int ProcessingTimeoutSeconds { get; set; } = 10;
}
