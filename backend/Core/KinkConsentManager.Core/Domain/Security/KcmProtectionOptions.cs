namespace KinkConsentManager.Core.Domain.Security;

/// <summary>
/// Seção <c>KcmProtection</c>: flags de transição das ondas de proteção de dados. Todas começam desligadas
/// (comportamento legado preservado) e só adicionam colunas/caminhos novos (decisão D-10). O rollback é desligar a flag.
/// </summary>
public sealed class KcmProtectionOptions
{
    /// <summary>Nome da seção de configuração.</summary>
    public const string SectionName = "KcmProtection";

    /// <summary>Onda 1: hash do <c>sub</c> externo.</summary>
    public ExternalLoginProtectionOptions ExternalLogin { get; set; } = new();

    /// <summary>Onda 1: hash do e-mail com pepper.</summary>
    public EmailHashProtectionOptions EmailHash { get; set; } = new();

    /// <summary>Onda 2: envelope do checklist.</summary>
    public PayloadProtectionOptions Checklist { get; set; } = new();

    /// <summary>Onda 3: envelope do perfil e do snapshot do link.</summary>
    public PayloadProtectionOptions Profile { get; set; } = new();

    /// <summary>Onda 4: apelido e nome do perfil.</summary>
    public AccountProtectionOptions Account { get; set; } = new();

    /// <summary>Job em segundo plano das migrações de dados.</summary>
    public ProtectionMigrationJobOptions Migration { get; set; } = new();

    /// <summary>Indica se alguma flag que exige chaves está ligada (valida <c>KcmCrypto</c> no startup).</summary>
    public bool RequiresKeys =>
        ExternalLogin.Enabled || EmailHash.Enabled || Checklist.EnvelopeWrite || Profile.EnvelopeWrite
        || Account.LoginBlindIndex || Account.EncryptDisplayName || Migration.Enabled;
}

/// <summary>Flag da Onda 1 para o <c>sub</c> externo.</summary>
public sealed class ExternalLoginProtectionOptions
{
    /// <summary>Busca/grava <c>ProviderSubjectHash</c> (hash primeiro, legado depois).</summary>
    public bool Enabled { get; set; }
}

/// <summary>Flag da Onda 1 para o e-mail.</summary>
public sealed class EmailHashProtectionOptions
{
    /// <summary>Busca/grava <c>EmailHashPeppered</c> (pepper primeiro, SHA-256 legado depois).</summary>
    public bool Enabled { get; set; }
}

/// <summary>Flag de envelope (ondas 2 e 3).</summary>
public sealed class PayloadProtectionOptions
{
    /// <summary>Grava o envelope <c>KCM1</c> na coluna nova (dual-write; a legada continua atualizada).</summary>
    public bool EnvelopeWrite { get; set; }
}

/// <summary>Flags da Onda 4.</summary>
public sealed class AccountProtectionOptions
{
    /// <summary>Grava <c>LoginProtected</c> + <c>LoginBlindIndex</c> e busca pelo índice cego primeiro.</summary>
    public bool LoginBlindIndex { get; set; }

    /// <summary>Grava <c>DisplayNameProtected</c> e lê o valor decifrado.</summary>
    public bool EncryptDisplayName { get; set; }
}

/// <summary>Job de migração de dados para as colunas novas (verificação por linha, CAS, legado intacto).</summary>
public sealed class ProtectionMigrationJobOptions
{
    /// <summary>Liga o <c>BackgroundService</c> de migração.</summary>
    public bool Enabled { get; set; }

    /// <summary>Quando <c>true</c>, só lê e conta (sem gravar).</summary>
    public bool DryRun { get; set; }

    /// <summary>Tamanho do lote (padrão 200).</summary>
    public int BatchSize { get; set; } = 200;

    /// <summary>Intervalo entre ciclos em minutos (padrão 5).</summary>
    public int IntervalMinutes { get; set; } = 5;
}
