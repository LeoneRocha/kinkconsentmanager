# Guia de Configuração — Azure App Service (`KinkConsentManager.API`)

Este guia detalha **exclusivamente as novas variáveis de ambiente** introduzidas pelas Ondas 0–5 e 10 de proteção de dados (`KcmCrypto`, `KcmProtection` e `DataMigration`) para o backend `KinkConsentManager.API` no **Azure App Service**, diferenciando:

- **Obrigatórias:** as chaves criptográficas (`KcmCrypto__Pepper__Keys__1` e `KcmCrypto__Kek__Keys__1`) que **não existem** no `appsettings.json` (ficam vazias `""` no repositório).
- **Opcionais (já vêm configuradas no `appsettings.json`):** flags de `KcmProtection`, parâmetros de `DataMigration` e versões `CurrentVersion = 1` de `KcmCrypto` já possuem padrão no repositório; só cadastre no App Service quando quiser **sobrescrever** (ex.: desligar `DataMigration` após a primeira migração, fazer rollback de alguma flag ou rotacionar chaves).

> [!CAUTION]
> **Nunca** copie chaves reais, senhas ou *connection strings* para este guia ou para o repositório Git. Todos os valores abaixo são **apenas exemplos / placeholders**.

---

## 1. Convenção de Nomes no Azure App Service

O `KinkConsentManager.API` roda em App Service (Linux ou Windows). Para garantir compatibilidade em ambos os sistemas operacionais, **substitua sempre `:` por `__` (duplo underscore)** ao cadastrar variáveis hierárquicas em `Settings -> Environment variables -> App settings`:

| Estrutura JSON (`appsettings.json`) | Nome no Azure App Service |
| :--- | :--- |
| `KcmCrypto:Pepper:Keys:1` | `KcmCrypto__Pepper__Keys__1` |
| `KcmProtection:Checklist:EnvelopeWrite` | `KcmProtection__Checklist__EnvelopeWrite` |
| `DataMigration:Mode` | `DataMigration__Mode` |

---

## 2. Proteção de Dados e Chaves Criptográficas (`KcmCrypto`)

Como `KcmProtection` e `DataMigration` já vêm ativos por padrão no `appsettings.json`, a API valida as chaves no startup (`KcmCryptoOptions`) e **falha ao iniciar** se as chaves da versão corrente não estiverem configuradas.

### Obrigatórias vs. Opcionais (`KcmCrypto`)

| Variável | Status | Padrão no `appsettings.json` | Exemplo / Placeholder no App Service | Descrição |
| :--- | :---: | :---: | :--- | :--- |
| `KcmCrypto__Pepper__Keys__1` | **Obrigatória** | `""` (vazio) | `<CHAVE_PEPPER_V1_BASE64_32_BYTES>` | Chave HMAC-SHA256 em Base64 (mínimo 32 bytes) para *blind index* de login, e-mail e `ProviderSubjectHash`. |
| `KcmCrypto__Kek__Keys__1` | **Obrigatória** | `""` (vazio) | `<CHAVE_KEK_V1_BASE64_32_BYTES>` | Key Encryption Key (AES-256) em Base64 (mínimo 32 bytes) para embrulhar as DEKs dos envelopes `KCM1`. |
| `KcmCrypto__Provider` | Opcional | `Configuration` | `Configuration` | Só cadastre se alterar o provedor futuramente. |
| `KcmCrypto__Pepper__CurrentVersion` | Opcional | `1` | `1` (ou `2` na rotação) | Só cadastre ao rotacionar a versão ativa do *pepper*. |
| `KcmCrypto__Kek__CurrentVersion` | Opcional | `1` | `1` (ou `2` na rotação) | Só cadastre ao rotacionar a versão ativa da KEK. |

### Como Gerar Chaves de 256 bits (32 bytes) em Base64

Execute localmente para gerar chaves novas (use **uma chave distinta** para `Pepper` e outra para `Kek`):

**PowerShell:**
```powershell
$bytes = New-Object byte[] 32
[System.Security.Cryptography.RandomNumberGenerator]::Fill($bytes)
[Convert]::ToBase64String($bytes)
```

**Bash / OpenSSL:**
```bash
openssl rand -base64 32
```

> [!WARNING]
> **Regras Críticas de Chaves:**
> 1. **Mantenha `SecuritySettings__AesGcmSettings__Key` (chave v0 legada):** não remova nem altere a chave v0 enquanto houver registros antigos ou durante a leitura/re-cifragem da Onda 10.
> 2. **Nunca perca as chaves que cifraram o banco:** se você já migrou um banco (ex.: Supabase/PostgreSQL conectado em homologação ou produção), o App Service que acessa esse mesmo banco **precisa** receber exatamente as mesmas `KcmCrypto__Pepper__Keys__1` e `KcmCrypto__Kek__Keys__1` usadas na migração. Caso contrário, os dados cifrados não poderão ser decifrados nem os hashes validados.
> 3. **Não confundir com `DataProtection__KeysPath`:** o anel `DataProtection` é do ASP.NET Core (cookies/tokens antiforgery); `KcmCrypto` é exclusivo dos envelopes `KCM1` e HMACs da aplicação.

---

## 3. Flags de Proteção (`KcmProtection`) — Todas Opcionais (já ativas no `appsettings.json`)

As flags das Ondas 1–4 **já vêm ligadas (`true`) no `appsettings.json`**, mantendo *dual-write* com as colunas legadas (decisão D-10). Você **não precisa** cadastrá-las no App Service, a menos que precise desligar alguma em caso de rollback (`false`) ou habilitar o job periódico opcional.

| Variável | Status | Padrão no `appsettings.json` | Quando sobrescrever |
| :--- | :---: | :---: | :--- |
| `KcmProtection__ExternalLogin__Enabled` | Opcional | `true` | Definir `false` apenas em rollback de `ProviderSubjectHash` (Onda 1). |
| `KcmProtection__EmailHash__Enabled` | Opcional | `true` | Definir `false` apenas em rollback de `EmailHashPeppered` (Onda 1 / D-03). |
| `KcmProtection__Checklist__EnvelopeWrite` | Opcional | `true` | Definir `false` apenas em rollback de `AnswersJsonProtected` (Onda 2). |
| `KcmProtection__Profile__EnvelopeWrite` | Opcional | `true` | Definir `false` apenas em rollback de `ProfileSnapshotProtected` / perfil protegido (Onda 3). |
| `KcmProtection__Account__LoginBlindIndex` | Opcional | `true` | Definir `false` apenas em rollback de `LoginProtected` + `LoginBlindIndex` (Onda 4). |
| `KcmProtection__Account__EncryptDisplayName` | Opcional | `true` | Definir `false` apenas em rollback de `DisplayNameProtected` (Onda 4). |
| `KcmProtection__Migration__Enabled` | Opcional | `false` | Apenas se quiser ligar o `BackgroundService` periódico além do `DataMigration` de startup. |
| `KcmProtection__Migration__DryRun` | Opcional | `false` | Quando `true` (com job habilitado), apenas lê e contabiliza sem gravar. |
| `KcmProtection__Migration__BatchSize` | Opcional | `200` | Ajuste de lote do job periódico. |
| `KcmProtection__Migration__IntervalMinutes` | Opcional | `5` | Intervalo do job periódico em minutos. |

---

## 4. Assistente de Migração e Validação (`DataMigration`) — Opcional no 1º Deploy (Override pós-migração)

O `appsettings.json` **já vem configurado** para executar a migração e validação automaticamente na inicialização (`Enabled = true`, `RunOnStartup = true`, `Mode = "MigrateAndValidate"`, `BlockStartupUntilComplete = true`). O assistente usa *advisory lock* no PostgreSQL (`pg_try_advisory_lock`) para evitar concorrência entre instâncias.

| Variável | Status | Padrão no `appsettings.json` | Pós-migração sugerido | Observação |
| :--- | :---: | :---: | :---: | :--- |
| `DataMigration__Enabled` | Opcional | `true` | `false` | Desative no App Service depois que confirmar nos logs `Failed=0` e `ReadyForPurge=True`. |
| `DataMigration__RunOnStartup` | Opcional | `true` | `false` | Alternativa: manter `Enabled=true`, `RunOnStartup=false` ou `Mode=ValidateOnly`. |
| `DataMigration__Mode` | Opcional | `MigrateAndValidate` | `ValidateOnly` | Modos válidos: `DryRun`, `MigrateOnly`, `ValidateOnly`, `MigrateAndValidate`. |
| `DataMigration__BlockStartupUntilComplete` | Opcional | `true` | `false` | Se o banco for grande e puder estourar o timeout de *startup probe* do App Service, defina `false` antes do deploy. |
| `DataMigration__BatchSize` | Opcional | `200` | `200` | Tamanho do lote por execução de cada *step*. |
| `DataMigration__MaxBatchesPerRun` | Opcional | `100` | `100` | Limite máximo de lotes por *step* por inicialização. |
| `DataMigration__ContinueOnStepFailure` | Opcional | `false` | `false` | Se `true`, executa os próximos *steps* mesmo após erro em um *step*. |
| `DataMigration__GenerateMissingKeysInDevelopment` | Opcional | `false` | `false` | Ignorado fora de `Development`; mantenha `false`. |
| `DataMigration__AdvisoryLockKey` | Opcional | `7420910001` | `7420910001` | Chave numérica do lock distribuído no PostgreSQL. |
| `DataMigration__LockTimeoutSeconds` | Opcional | `30` | `30` | Timeout em segundos para adquirir o lock. |

---

## 5. Modelos Prontos para *Advanced Edit* (Azure Portal)

### A) Mínimo Obrigatório (Somente as Novas Chaves)

Como `KcmProtection` e `DataMigration` já vêm ativos no `appsettings.json`, este bloco contém **apenas as duas novas chaves obrigatórias** a adicionar no App Service:

```json
[
  { "name": "KcmCrypto__Pepper__Keys__1", "value": "<CHAVE_PEPPER_V1_BASE64_32_BYTES>", "slotSetting": false },
  { "name": "KcmCrypto__Kek__Keys__1", "value": "<CHAVE_KEK_V1_BASE64_32_BYTES>", "slotSetting": false }
]
```

### B) Override Opcional Pós-Migração (Desligar Migração Automática Depois do 1º Boot)

Após validar nos logs que a migração inicial concluiu com `ReadyForPurge=True`, adicione estas chaves no App Service para evitar reexecução na inicialização sem precisar alterar código:

```json
[
  { "name": "DataMigration__Enabled", "value": "false", "slotSetting": false },
  { "name": "DataMigration__RunOnStartup", "value": "false", "slotSetting": false }
]
```

> [!NOTE]
> Se o App Service possuir *deployment slots* (ex.: `staging` e `production`), ajuste `"slotSetting": true` nas variáveis específicas de cada ambiente (como chaves distintas por ambiente).

---

## 6. Verificação Pós-Deploy e Rotação de Chaves

### Checklist de Logs no Primeiro Boot

Confirme no **Log Stream** do App Service (ou arquivo em `/home/LogKinkConsentManagerAPI/...`):

1. `DataMigration key bootstrap completed (Success=True, ...)`
2. Todos os *steps* (`Kcm.ExternalLoginSubjectHash`, `Kcm.ChecklistReencryption`, `Kcm.ProfilePayloadReencryption`, `Kcm.AccountProtection`) finalizando com `Success=True` e `Failed=0`.
3. Validadores obrigatórios (`Kcm.ExternalLoginValidator`, `Kcm.ChecklistValidator`, `Kcm.ProfileAndShareValidator`, `Kcm.AccountProtectionValidator`) com `Valid=True, Pending=0, Failed=0`.
4. `Kcm.EmailHashValidator` pode exibir `Valid=False` com `Pending > 0` caso existam contas legadas dormentes que ainda não fizeram login após a ativação da Onda 1 — isso é esperado pela regra D-03 (`RequiredForPurge = false`).
5. Linha final: `DataMigrationAssistant finished (MigrateAndValidate): ReadyForPurge=True.`
6. Endpoints `GET /health` e `GET /ready` respondendo HTTP `200`.

### Como Rotacionar `Pepper` ou `Kek` Sem Downtime

1. **Adicione a nova versão** mantendo a antiga no App Service:
   - Ex.: adicione `KcmCrypto__Kek__Keys__2 = <NOVA_CHAVE_KEK_V2_BASE64_32_BYTES>` **sem remover** `KcmCrypto__Kek__Keys__1`.
2. **Atualize a versão corrente** para gravar usando a chave nova:
   - `KcmCrypto__Kek__CurrentVersion = 2`.
3. **Re-cifre gradualmente** reativando `DataMigration__Enabled = true`, `DataMigration__RunOnStartup = true`, `DataMigration__Mode = MigrateAndValidate` para atualizar registros ainda vinculados à versão `1`.
4. **Só remova `Keys__1`** após validar nos dados e nos validadores que nenhum registro ativo depende mais da versão anterior.
