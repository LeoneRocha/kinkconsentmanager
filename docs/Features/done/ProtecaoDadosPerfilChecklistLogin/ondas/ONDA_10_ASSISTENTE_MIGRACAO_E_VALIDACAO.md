# Onda 10 — Assistente de Migração, Geração de Chaves e Validador na Inicialização

**Projeto:** KinkConsentManager · **Tema:** Proteção de dados do perfil, do checklist e do login  
**Dependências:** Ondas 1 a 9 implementadas (colunas novas e flags aditivas já existentes)  
**Precede:** [Onda 11 — Expurgo final dos legados](./ONDA_11_EXPURGO_FINAL_LEGADOS.md)  
**Migration:** Nenhuma obrigatória (opcional: tabela de histórico/lock de execução, ou PostgreSQL `pg_try_advisory_lock`)  
**Status:** ✅ Concluída  
**Documentos de referência:** [Checklist Geral](../CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Plano Backend](../PLANO_IMPLEMENTACAO_BACKEND.md)

---

## 1. Objetivo

Antes do expurgo definitivo ([Onda 11](./ONDA_11_EXPURGO_FINAL_LEGADOS.md)), criar um **Assistente de Migração reutilizável** com classes isoladas que:
1. **Rode na inicialização da aplicação** (opt-in por configuração, seguro para múltiplas instâncias via lock distribuído);
2. **Garanta/valide (e gere quando aplicável) as chaves necessárias** antes de processar os dados;
3. **Execute a migração completa para as novas colunas** em ordem de dependência, sem alterar as colunas legadas (decisão D-10);
4. **Execute um Validador pós-migração isolado** que comprove integridade por linha e emita o relatório de prontidão para o expurgo.

A arquitetura é genérica e desacoplada por interfaces, permitindo reutilizar o mesmo motor para **qualquer outro processo futuro de migração/backfill** apenas registrando novos *steps* e *validators* via DI.

---

## 2. Arquitetura Reutilizável (classes isoladas)

Local sugerido: `Core/KinkConsentManager.Core/Infrastructure/Migrations/Assistant/` (ou `SmartCoreHub.Core.SDK` no futuro).

### 2.1 Contratos principais

```csharp
public enum DataMigrationRunMode
{
    DryRun = 0,              // só lê, simula e valida; não grava
    MigrateOnly = 1,         // executa bootstrap de chaves + steps
    MigrateAndValidate = 2,  // executa bootstrap + steps + validadores
    ValidateOnly = 3         // roda apenas os validadores (prontidão para expurgo)
}

public interface IDataMigrationKeyBootstrap
{
    Task<KeyBootstrapResult> EnsureReadyAsync(DataMigrationContext context, CancellationToken ct);
}

public interface IDataMigrationStep
{
    string Name { get; }
    int Order { get; }
    IReadOnlyCollection<string> DependsOn { get; }
    Task<DataMigrationStepResult> ExecuteAsync(DataMigrationContext context, CancellationToken ct);
}

public interface IDataMigrationValidator
{
    string Name { get; }
    int Order { get; }
    Task<DataMigrationValidationResult> ValidateAsync(DataMigrationContext context, CancellationToken ct);
}

public interface IDataMigrationAssistant
{
    Task<DataMigrationReport> RunAsync(DataMigrationRunMode mode, CancellationToken ct);
}
```

### 2.2 Componentes isolados do núcleo (reutilizáveis)
- **`DataMigrationOptions`:** `Enabled`, `RunOnStartup`, `Mode` (`DryRun` | `MigrateOnly` | `MigrateAndValidate` | `ValidateOnly`), `BatchSize` (padrão `200`), `MaxBatchesPerRun`, `ContinueOnStepFailure`, `AdvisoryLockKey` / `LockTimeoutSeconds`.
- **`DataMigrationAssistant` (`IDataMigrationAssistant`):**
  1. Adquire lock distribuído (ex.: `pg_try_advisory_lock` no PostgreSQL) para evitar corrida entre réplicas do App Service;
  2. Executa `IDataMigrationKeyBootstrap` (quando aplicável);
  3. Ordena `IEnumerable<IDataMigrationStep>` por `Order` / `DependsOn` e executa cada step em lotes idempotentes;
  4. Executa `IEnumerable<IDataMigrationValidator>` após os steps (nos modos `MigrateAndValidate` e `ValidateOnly`);
  5. Consolida `DataMigrationReport` (`StartedAtUtc`, `FinishedAtUtc`, resultados por step, resultados por validador, `ReadyForPurge`).
- **`StartupDataMigrationHostedService` (`IHostedService`):** executa `IDataMigrationAssistant.RunAsync` na inicialização quando `DataMigration:Enabled && DataMigration:RunOnStartup` estiverem ativos (com opção `BlockStartupUntilComplete` ou execução em background).
- **DI extensível:**
  - `services.AddDataMigrationAssistant(configuration)`
  - `services.AddDataMigrationStep<TStep>()`
  - `services.AddDataMigrationValidator<TValidator>()`

---

## 3. Implementação específica para Proteção de Dados (KCM)

### 3.1 Bootstrap / Geração e Validação de Chaves (`KcmCryptoKeyBootstrap`)
- Verifica se `KcmCrypto:Pepper:CurrentVersion` e `KcmCrypto:Kek:CurrentVersion` existem e possuem material criptográfico válido (tamanho mínimo de 32 bytes) e se a chave legada **v0** (`SecuritySettings:AesGcmSettings:Key`) está acessível para leitura.
- Em ambiente **Development / Setup local** (atrás de flag explícita `GenerateMissingKeysInDevelopment = false` por padrão), pode gerar chaves Pepper/KEK aleatórias (CSPRNG 256-bit) em arquivo local / user-secrets ou logar instrução segura de geração — **nunca** gravando segredos em logs de produção e **nunca** sobrescrevendo chaves existentes em produção.

### 3.2 Steps isolados de migração (em ordem)
1. **`ExternalLoginSubjectHashMigrationStep`** (Order `10`): migra `ProviderSubject` → `ProviderSubjectHash` (`MigrationStatus = 1`).
2. **`ChecklistReencryptionMigrationStep`** (Order `20`): migra `AnswersJson` → `AnswersJsonProtected` (`KCM1`, decifra e compara antes de marcar `MigrationStatus = 1`).
3. **`ProfilePayloadReencryptionMigrationStep`** (Order `30`): migra `UserKinkProfiles.Metadata` → `MetadataProtected` e `UserKinkChecklistShares.ProfileSnapshotJson` → `ProfileSnapshotProtected`.
4. **`AccountProtectionMigrationStep`** (Order `40`): migra `Login` → `LoginProtected` + `LoginBlindIndex` e `DisplayName` → `DisplayNameProtected`.
5. **`ChecklistSnapshotBackfillStep`** (Order `50`, **condicional à Onda 6**): cria snapshots imutáveis para shares ativas ainda sem `UserKinkChecklistSnapshotId` (executa apenas se a [Onda 6](./ONDA_06_SNAPSHOTS_IMUTAVEIS_E_REVOGACAO.md) tiver sido explicitamente aprovada e habilitada).

> **Regra de ouro (D-10):** nenhum step altera ou apaga colunas legadas; todos usam lotes pequenos, compare-and-swap (CAS), verificação por linha e gravam apenas `Id`/contagens em log.

### 3.3 Validadores pós-migração isolados
1. **`ExternalLoginMigrationValidator`**: confere `MigrationStatus <> 1` ou `ProviderSubjectHash IS NULL` = `0`.
2. **`EmailHashMigrationValidator`**: reporta contagem de `EmailHashMigrationStatus <> 1` (contas dormentes, conforme política D-03).
3. **`ChecklistMigrationValidator`**: confere `MigrationStatus <> 1` ou `AnswersJsonProtected IS NULL` = `0`, além de **revalidar por amostragem/leitura** decifrando `AnswersJsonProtected` e comparando com `AnswersJson` legado.
4. **`ProfileAndShareMigrationValidator`**: confere `MetadataProtected` e `ProfileSnapshotProtected` (`MigrationStatus <> 1` = `0`) + leitura comparativa.
5. **`AccountProtectionMigrationValidator`**: confere `LoginMigrationStatus <> 1` e `DisplayNameMigrationStatus <> 1` = `0` + verificação de decifragem e `LoginBlindIndex`.
6. **`SnapshotIntegrityValidator`** (**condicional à Onda 6**): se a Onda 6 estiver habilitada, confere que toda share ativa aponta para snapshot válido e legível.

O resultado agregado define **`ReadyForPurge = true`** somente quando todos os validadores obrigatórios retornarem `0` pendências e `0` falhas.

---

## 4. Escopo Frontend

Nenhum (processo totalmente backend/startup).

---

## 5. Flags e Rollback

- **Configuração:** `DataMigration:Enabled`, `DataMigration:RunOnStartup`, `DataMigration:Mode`, `DataMigration:BatchSize`, `DataMigration:ContinueOnStepFailure`.
- **Rollback:** desligar `DataMigration:Enabled` / `RunOnStartup`. Todas as colunas legadas permanecem intactas.

---

## 6. Testes e Critérios de Pronto

- **Testes unitários:**
  - `DataMigrationAssistant`: ordenação por `Order`/`DependsOn`, execução em `DryRun`, `MigrateOnly`, `MigrateAndValidate`, `ValidateOnly`, comportamento de `ContinueOnStepFailure`, liberação de lock mesmo em exceção;
  - `KcmCryptoKeyBootstrap`: falha controlada se faltar KEK/Pepper/v0;
  - Cada `*MigrationStep` e `*MigrationValidator`: idempotência, CAS, verificação por linha e relatório `ReadyForPurge` (`true` quando 0 pendências, `false` quando houver qualquer linha `0` ou `2`);
  - `StartupDataMigrationHostedService`: não executa quando flag desligada.
- **Critérios de pronto:** `DataMigrationAssistant` executando na inicialização com lock distribuído, todos os steps e validadores verdes, e `DataMigrationReport.ReadyForPurge == true` comprovado em homologação antes de iniciar a [Onda 11](./ONDA_11_EXPURGO_FINAL_LEGADOS.md).

---

## 7. Checklist de Progresso

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| O10-01 | [x] | Criar núcleo reutilizável (`IDataMigrationAssistant`, `IDataMigrationStep`, `IDataMigrationValidator`, `IDataMigrationKeyBootstrap`, `DataMigrationOptions`, registro via DI) | Onda 10 §2 | ✅ | 08/12/2026 |
| O10-02 | [x] | Implementar `StartupDataMigrationHostedService` com lock distribuído (`pg_try_advisory_lock`) e modos `DryRun`/`MigrateOnly`/`MigrateAndValidate`/`ValidateOnly` | Onda 10 §2.2 | ✅ | 08/12/2026 |
| O10-03 | [x] | Implementar `KcmCryptoKeyBootstrap` (validação de Pepper, KEK e v0 no startup; geração segura opt-in apenas em Development) | Onda 10 §3.1 | ✅ | 08/12/2026 |
| O10-04 | [x] | Implementar os steps isolados de migração para novas colunas (external login, checklist, perfil/snapshot share, account `Login`/`DisplayName`) sem alterar o legado | Onda 10 §3.2 | ✅ | 08/12/2026 |
| O10-05 | [x] | Implementar os validadores pós-migração isolados + `DataMigrationReport` com `ReadyForPurge` | Onda 10 §3.3 | ✅ | 08/12/2026 |
| O10-06 | [x] | Rodar em homologação no startup (`MigrateAndValidate`) e validar `ReadyForPurge == true` (zero pendências/falhas e leitura comparativa OK) | Onda 10 §6 | ✅ | 08/12/2026 (`ReadyForPurge=True`) |
| O10-07 | [x] | Testes unitários e de integração do assistente, bootstrap, steps, validadores e hosted service | Onda 10 §6 | ✅ | `DataMigrationAssistantTests` |
