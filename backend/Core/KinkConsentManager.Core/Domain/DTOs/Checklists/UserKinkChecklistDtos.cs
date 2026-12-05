using KinkConsentManager.Core.Domain.Enums;

namespace KinkConsentManager.Core.Domain.DTOs.Checklists;

/// <summary>
/// Dados de entrada para criação ou atualização (upsert) do checklist único do usuário autenticado.
/// </summary>
/// <param name="SchemaVersion">Versão SemVer do schema do checklist (ex.: "1.0.0").</param>
/// <param name="Language">Idioma ativo no preenchimento ("pt-BR", "pt-PT", "en-US", "es-ES", "zh-CN", "ja-JP", "de-DE", "fr-FR", "ru-RU" ou "it-IT").</param>
/// <param name="AnswersJson">Objeto JSON serializado contendo apenas IDs e respostas do checklist.</param>
/// <param name="ClientUpdatedAtUtc">Data/hora UTC da última edição no cliente.</param>
/// <param name="ExpectedVersion">Versão otimista esperada para detecção de conflito em atualizações (nulo na primeira criação ou sobrescrita explícita).</param>
public sealed record UpsertUserKinkChecklistRequestDto(
    string SchemaVersion,
    string Language,
    string AnswersJson,
    DateTime ClientUpdatedAtUtc,
    int? ExpectedVersion = null);

/// <summary>
/// Dados de entrada para iniciar uma nova sessão de checklist (current vazio).
/// A política create-vs-replace é decidida internamente pelo service/plano — não pelo cliente.
/// </summary>
/// <param name="SchemaVersion">Versão SemVer opcional do schema (padrão "1.0.0").</param>
/// <param name="Language">Idioma opcional do novo preenchimento (padrão "pt-BR").</param>
public sealed record StartNewUserKinkChecklistRequestDto(
    string? SchemaVersion = null,
    string? Language = null);

/// <summary>
/// Representação pública do checklist persistido na tabela <c>kink_consent.UserKinkCheclists</c>.
/// </summary>
/// <param name="Id">Identificador único do checklist persistido.</param>
/// <param name="SchemaVersion">Versão SemVer do schema do checklist.</param>
/// <param name="Language">Idioma ativo no preenchimento ("pt-BR", "pt-PT", "en-US", "es-ES", "zh-CN", "ja-JP", "de-DE", "fr-FR", "ru-RU" ou "it-IT").</param>
/// <param name="AnswersJson">Objeto JSON serializado contendo apenas IDs e respostas do checklist.</param>
/// <param name="ClientUpdatedAtUtc">Data/hora UTC da última edição registrada pelo cliente.</param>
/// <param name="Version">Versão incremental usada para controle de concorrência otimista.</param>
/// <param name="Status">Status de completude calculado exclusivamente no servidor.</param>
/// <param name="IsComplete">Indica se todas as questões do schema foram respondidas.</param>
/// <param name="CompletedAtUtc">Data/hora UTC da primeira conclusão completa (nulo se incompleto).</param>
/// <param name="IsShareEnabled">Indica se o compartilhamento público está habilitado.</param>
/// <param name="ShareToken">Token GUID opaco de compartilhamento (nulo se desabilitado).</param>
/// <param name="SharedAtUtc">Data/hora UTC da última habilitação/regeneração do compartilhamento.</param>
/// <param name="CreatedAt">Data/hora UTC de criação do registro.</param>
/// <param name="UpdatedAt">Data/hora UTC da última atualização do registro.</param>
/// <param name="IsCurrent">Indica se este registro é o checklist atual da conta.</param>
public sealed record UserKinkChecklistDto(
    long Id,
    string SchemaVersion,
    string Language,
    string AnswersJson,
    DateTime ClientUpdatedAtUtc,
    int Version,
    ChecklistCompletionStatus Status,
    bool IsComplete,
    DateTime? CompletedAtUtc,
    bool IsShareEnabled,
    Guid? ShareToken,
    DateTime? SharedAtUtc,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    bool IsCurrent = true);

/// <summary>Requisição para habilitar ou regenerar o token de compartilhamento.</summary>
/// <param name="Regenerate">Quando true, gera um novo GUID invalidando o token anterior.</param>
public sealed record GenerateChecklistShareRequestDto(bool Regenerate = false);

/// <summary>Retorno da habilitação/geração do token GUID de compartilhamento (sem URL hardcoded).</summary>
/// <param name="ShareToken">Token GUID v4 opaco do compartilhamento.</param>
/// <param name="IsShareEnabled">Indica se o compartilhamento está ativo.</param>
/// <param name="SharedAtUtc">Data/hora UTC da habilitação/regeneração.</param>
/// <param name="Status">Status de completude do checklist no momento da geração.</param>
public sealed record ChecklistShareDto(
    Guid ShareToken,
    bool IsShareEnabled,
    DateTime SharedAtUtc,
    ChecklistCompletionStatus Status);

/// <summary>
/// Payload público devolvido pela rota anônima para visualização somente leitura.
/// Expõe apenas o nick/login de exibição do dono — nunca e-mail, IDs ou hashes.
/// </summary>
/// <param name="SchemaVersion">Versão SemVer do schema do checklist.</param>
/// <param name="Language">Idioma preferido do preenchimento.</param>
/// <param name="AnswersJson">Objeto JSON descriptografado contendo apenas IDs e respostas.</param>
/// <param name="CompletedAtUtc">Data/hora UTC da conclusão completa.</param>
/// <param name="UpdatedAt">Data/hora UTC da última atualização do registro.</param>
/// <param name="Owner">Login/nick público do dono do checklist (nunca e-mail).</param>
public sealed record SharedChecklistPublicDto(
    string SchemaVersion,
    string Language,
    string AnswersJson,
    DateTime? CompletedAtUtc,
    DateTime UpdatedAt,
    string Owner);
