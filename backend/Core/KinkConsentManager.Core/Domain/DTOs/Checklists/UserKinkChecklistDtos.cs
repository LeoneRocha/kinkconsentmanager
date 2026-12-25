using System.Collections.Immutable;
using System.Text.Json.Serialization;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Models;

namespace KinkConsentManager.Core.Domain.DTOs.Checklists;

/// <summary>
/// Dados de entrada para criação ou atualização (upsert) do checklist único do usuário autenticado.
/// </summary>
/// <param name="SchemaVersion">Versão do schema do checklist (ex.: "3.1"; aceita também "3.0", "2.0", "1.0.0" e "1.1.0").</param>
/// <param name="Language">Idioma ativo no preenchimento ("pt-BR", "en-US" ou "es-ES").</param>
/// <param name="AnswersJson">Objeto JSON serializado contendo apenas IDs e respostas do checklist.</param>
/// <param name="ClientUpdatedAtUtc">Data/hora UTC da última edição no cliente.</param>
/// <param name="ExpectedVersion">Versão otimista esperada para detecção de conflito em atualizações (nulo na primeira criação ou sobrescrita explícita).</param>
/// <param name="VersionType">Versão do checklist inteiro; nulo preserva a salva (ou Mínima no primeiro save).</param>
public sealed record UpsertUserKinkChecklistRequestDto(
    string SchemaVersion,
    string Language,
    string AnswersJson,
    DateTime ClientUpdatedAtUtc,
    int? ExpectedVersion = null,
    [property: JsonConverter(typeof(JsonNumberEnumConverter<ChecklistVersionType>))] ChecklistVersionType? VersionType = null);

/// <summary>
/// Dados de entrada para iniciar uma nova sessão de checklist (current vazio).
/// A política create-vs-replace é decidida internamente pelo service/plano — não pelo cliente.
/// </summary>
/// <param name="SchemaVersion">Versão opcional do schema (padrão "3.1").</param>
/// <param name="Language">Idioma opcional do novo preenchimento (padrão "pt-BR").</param>
/// <param name="VersionType">Versão do checklist inteiro (padrão Mínima).</param>
public sealed record StartNewUserKinkChecklistRequestDto(
    string? SchemaVersion = null,
    string? Language = null,
    [property: JsonConverter(typeof(JsonNumberEnumConverter<ChecklistVersionType>))] ChecklistVersionType? VersionType = null);

/// <summary>
/// Representação pública do checklist persistido na tabela <c>kink_consent.UserKinkCheclists</c>.
/// </summary>
/// <param name="Id">Identificador único do checklist persistido.</param>
/// <param name="SchemaVersion">Versão do schema do checklist.</param>
/// <param name="Language">Idioma ativo no preenchimento ("pt-BR", "en-US" ou "es-ES").</param>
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
/// <param name="ShareLabel">Rótulo do link ativo (nulo se sem share).</param>
/// <param name="ShareExpiresAtUtc">Expiração UTC do link ativo (nulo = sem expiração ou sem share).</param>
/// <param name="CanEditShareMetadata">True quando o plano permite editar Label/Expires (pago).</param>
/// <param name="ShareIncludeProfile">Indica se o link ativo inclui snapshot público do perfil.</param>
/// <param name="ShareStatus">Estado do compartilhamento (<c>none</c>, <c>active</c>, <c>expiring</c>, <c>expired</c>, <c>revoked</c>).</param>
/// <param name="ShareExpiredAtUtc">Data/hora UTC em que o link expirou (quando aplicável).</param>
/// <param name="ServerUtcNow">Relógio UTC do servidor para contagem regressiva precisa.</param>
/// <param name="VersionType">Versão do checklist inteiro (Mínima = 0).</param>
/// <param name="ShareAllowPartnerExport">Indica se o link ativo permite que quem o abrir exporte ou imprima (padrão <c>true</c>).</param>
public sealed record UserKinkChecklistDto(
    long Id,
    string SchemaVersion,
    string Language,
    string AnswersJson,
    DateTime ClientUpdatedAtUtc,
    int Version,
    ChecklistCompletionStatusType Status,
    bool IsComplete,
    DateTime? CompletedAtUtc,
    bool IsShareEnabled,
    Guid? ShareToken,
    DateTime? SharedAtUtc,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    bool IsCurrent = true,
    string? ShareLabel = null,
    DateTime? ShareExpiresAtUtc = null,
    bool CanEditShareMetadata = false,
    bool ShareIncludeProfile = false,
    string? ShareStatus = null,
    DateTime? ShareExpiredAtUtc = null,
    DateTime? ServerUtcNow = null,
    [property: JsonConverter(typeof(JsonNumberEnumConverter<ChecklistVersionType>))] ChecklistVersionType VersionType = ChecklistVersionType.Minimal,
    bool ShareAllowPartnerExport = true);

/// <summary>Requisição para habilitar ou regenerar o token de compartilhamento.</summary>
/// <param name="Regenerate">Quando true, gera um novo GUID invalidando o token anterior.</param>
/// <param name="ExpiresPreset">
/// Opcional (só plano pago). Padrão = sem expiração. Valores: <c>none</c> | <c>30</c> | <c>60</c> | <c>90</c> | <c>custom</c>.
/// </param>
/// <param name="ExpiresAtUtc">Obrigatório quando <paramref name="ExpiresPreset"/> = <c>custom</c>.</param>
/// <param name="IncludeProfile">
/// Quando true, grava snapshot Zero-PII do perfil no link; quando false, exclui explicitamente;
/// quando null/omitido, aplica a preferência padrão do perfil (<c>IncludeProfileInShareByDefault</c>) na criação/regeneração ou mantém o link atual.
/// </param>
/// <param name="AllowPartnerExport">
/// Quando informado, define se quem abrir o link pode exportar ou imprimir o checklist;
/// quando null/omitido, usa <c>true</c> na criação ou mantém o valor atual ao regenerar/atualizar.
/// </param>
public sealed record GenerateChecklistShareRequestDto(
    bool Regenerate = false,
    string? ExpiresPreset = null,
    DateTime? ExpiresAtUtc = null,
    bool? IncludeProfile = null,
    bool? AllowPartnerExport = null);

/// <summary>
/// Requisição para atualizar apenas rótulo e/ou expiração do link ativo (plano pago).
/// </summary>
/// <param name="Label">Novo rótulo (1–120); null = não alterar.</param>
/// <param name="ExpiresPreset">
/// <c>none</c> | <c>30</c> | <c>60</c> | <c>90</c> | <c>custom</c> | null (= não alterar expiração).
/// </param>
/// <param name="ExpiresAtUtc">Obrigatório quando <paramref name="ExpiresPreset"/> = <c>custom</c>.</param>
public sealed record UpdateChecklistShareMetadataRequestDto(
    string? Label = null,
    string? ExpiresPreset = null,
    DateTime? ExpiresAtUtc = null);

/// <summary>Retorno da habilitação/geração/atualização do token GUID de compartilhamento (sem URL hardcoded).</summary>
/// <param name="ShareToken">Token GUID v4 opaco do compartilhamento.</param>
/// <param name="IsShareEnabled">Indica se o compartilhamento está ativo.</param>
/// <param name="SharedAtUtc">Data/hora UTC da habilitação/regeneração.</param>
/// <param name="Status">Status de completude do checklist no momento da geração.</param>
/// <param name="Label">Rótulo do link.</param>
/// <param name="ExpiresAtUtc">Expiração UTC (null = sem expiração).</param>
/// <param name="CanEditShareMetadata">True quando o plano permite editar Label/Expires.</param>
/// <param name="IncludeProfile">Indica se o snapshot do perfil está incluído neste link.</param>
/// <param name="AllowPartnerExport">Indica se quem abrir o link pode exportar ou imprimir o checklist.</param>
public sealed record ChecklistShareDto(
    Guid ShareToken,
    bool IsShareEnabled,
    DateTime SharedAtUtc,
    ChecklistCompletionStatusType Status,
    string Label,
    DateTime? ExpiresAtUtc,
    bool CanEditShareMetadata,
    bool IncludeProfile = false,
    bool AllowPartnerExport = true);

/// <summary>Valores canônicos de <see cref="UpdateChecklistShareMetadataRequestDto.ExpiresPreset"/>.</summary>
public static class ChecklistShareExpiresPresets
{
    /// <summary>Remove a expiração automática.</summary>
    public const string None = "none";

    /// <summary>Expira em 1 dia a partir de agora (UTC).</summary>
    public const string Days1 = "1";

    /// <summary>Expira em 7 dias a partir de agora (UTC).</summary>
    public const string Days7 = "7";

    /// <summary>Expira em 30 dias a partir de agora (UTC).</summary>
    public const string Days30 = "30";

    /// <summary>Expira em 60 dias a partir de agora (UTC).</summary>
    public const string Days60 = "60";

    /// <summary>Expira em 90 dias a partir de agora (UTC).</summary>
    public const string Days90 = "90";

    /// <summary>Usa a data enviada em <c>ExpiresAtUtc</c>.</summary>
    public const string Custom = "custom";

    /// <summary>Conjunto válido de presets (case-insensitive).</summary>
    public static readonly ImmutableHashSet<string> All = ImmutableHashSet.Create(
        StringComparer.OrdinalIgnoreCase,
        None,
        Days1,
        Days7,
        Days30,
        Days60,
        Days90,
        Custom);
}

/// <summary>
/// Perfil anexado ao checklist compartilhado — sem dados de conta (Zero-PII).
/// Papéis e experiências (teórica/prática) não são expostos: o link e os exports não os exibem.
/// </summary>
/// <param name="DisplayName">Nome de exibição público do perfil.</param>
/// <param name="PainTolerance">Tolerância à dor.</param>
/// <param name="RelationshipTypes">Tipos de relacionamento de interesse.</param>
/// <param name="Locations">Locais de interesse.</param>
/// <param name="InterestCategories">Categorias de interesse.</param>
/// <param name="CapturedAtUtc">Data/hora UTC em que o snapshot foi capturado.</param>
public sealed record SharedProfilePublicDto(
    string DisplayName,
    ProfilePainToleranceType PainTolerance,
    IReadOnlyList<ProfileRelationshipType> RelationshipTypes,
    IReadOnlyList<ProfileLocation> Locations,
    IReadOnlyList<ProfileInterestCategory> InterestCategories,
    DateTime CapturedAtUtc);

/// <summary>
/// Payload público devolvido pela rota anônima para visualização somente leitura.
/// Expõe apenas o nick/login de exibição do dono — nunca e-mail, IDs ou hashes.
/// </summary>
/// <param name="SchemaVersion">Versão do schema do checklist.</param>
/// <param name="Language">Idioma preferido do preenchimento.</param>
/// <param name="AnswersJson">Objeto JSON descriptografado contendo apenas IDs e respostas.</param>
/// <param name="CompletedAtUtc">Data/hora UTC da conclusão completa.</param>
/// <param name="UpdatedAt">Data/hora UTC da última atualização do registro.</param>
/// <param name="Owner">Nome público do dono (DisplayName do perfil; fallback Login — nunca e-mail).</param>
/// <param name="Profile">Snapshot público opt-in das preferências do perfil (nulo se não incluso).</param>
/// <param name="ExpiresAtUtc">Data/hora UTC de expiração do link compartilhado (nulo quando não expira).</param>
/// <param name="VersionType">Versão do checklist inteiro, para a página escolher o catálogo.</param>
/// <param name="AllowPartnerExport">Indica se quem abrir o link pode exportar ou imprimir o checklist.</param>
public sealed record SharedChecklistPublicDto(
    string SchemaVersion,
    string Language,
    string AnswersJson,
    DateTime? CompletedAtUtc,
    DateTime UpdatedAt,
    string Owner,
    SharedProfilePublicDto? Profile = null,
    DateTime? ExpiresAtUtc = null,
    [property: JsonConverter(typeof(JsonNumberEnumConverter<ChecklistVersionType>))] ChecklistVersionType VersionType = ChecklistVersionType.Minimal,
    bool AllowPartnerExport = true);
