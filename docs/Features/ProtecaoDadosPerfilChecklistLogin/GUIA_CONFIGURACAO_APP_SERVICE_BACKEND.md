# Guia de Configuração — Azure App Service (`KinkConsentManager.API`)

Este guia lista todas as variáveis de ambiente (Application Settings / Connection Strings) necessárias para executar o backend `KinkConsentManager.API` no **Azure App Service**, com foco especial nas seções introduzidas pelas Ondas 0–5 e 10 de proteção de dados (`KcmCrypto`, `KcmProtection` e `DataMigration`).

> [!CAUTION]
> **Nunca** copie chaves reais, senhas ou *connection strings* para este guia ou para o repositório Git. Todos os valores abaixo são **apenas exemplos / placeholders**.

---

## 1. Convenção de Nomes no Azure App Service

O `KinkConsentManager.API` roda principalmente em App Service (Linux ou Windows). Para garantir compatibilidade em ambos os sistemas operacionais, **substitua sempre `:` por `__` (duplo underscore)** ao cadastrar variáveis hierárquicas no Azure Portal (`Settings -> Environment variables -> App settings`):

| Estrutura JSON (`appsettings`) | Nome no Azure App Service |
| :--- | :--- |
| `KcmCrypto:Pepper:Keys:1` | `KcmCrypto__Pepper__Keys__1` |
| `KcmProtection:Checklist:EnvelopeWrite` | `KcmProtection__Checklist__EnvelopeWrite` |
| `DataMigration:Mode` | `DataMigration__Mode` |
| `Cors:AllowedOrigins:0` | `Cors__AllowedOrigins__0` |

> **Nota sobre `ConnectionStrings`:** No App Service, `ConnectionStrings__DefaultConnection` pode ser cadastrada tanto em **App settings** quanto na aba **Connection strings** (tipo `PostgreSQL` ou `Custom`, nome `DefaultConnection`).

---

## 2. Proteção de Dados e Chaves Criptográficas (`KcmCrypto`) — Obrigatório

Quando qualquer flag de `KcmProtection` ou `DataMigration` estiver habilitada, a aplicação valida a presença e o formato das chaves no startup (`KcmCryptoOptions`).

### Tabela de Variáveis `KcmCrypto`

| Variável | Exemplo / Placeholder | Obrigatório | Descrição |
| :--- | :--- | :---: | :--- |
| `KcmCrypto__Provider` | `Configuration` | Sim | Provedor de chaves (`Configuration` lê das variáveis de ambiente). |
| `KcmCrypto__Pepper__CurrentVersion` | `1` | Sim | Versão ativa do *pepper* usada nas novas gravações de HMAC. |
| `KcmCrypto__Pepper__Keys__1` | `<CHAVE_PEPPER_V1_BASE64_32_BYTES>` | Sim | Chave HMAC-SHA256 em Base64 (mínimo 32 bytes) para *blind index* de login, e-mail e `ProviderSubjectHash`. |
| `KcmCrypto__Kek__CurrentVersion` | `1` | Sim | Versão ativa da KEK usada nos novos envelopes `KCM1`. |
| `KcmCrypto__Kek__Keys__1` | `<CHAVE_KEK_V1_BASE64_32_BYTES>` | Sim | Key Encryption Key (AES-256) em Base64 (mínimo 32 bytes) para embrulhar as DEKs dos payloads protegidos. |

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

## 3. Flags de Proteção (`KcmProtection`)

As flags controlam a leitura/gravação nas novas colunas protegidas mantendo as colunas legadas atualizadas (*dual-write*, decisão D-10). Em caso de incidente, **desligar uma flag (`false`) faz rollback seguro para leitura legada**.

| Variável | Valor Recomendado | Descrição |
| :--- | :---: | :--- |
| `KcmProtection__ExternalLogin__Enabled` | `true` | Passa a gravar e buscar primeiro por `ProviderSubjectHash` (Onda 1). |
| `KcmProtection__EmailHash__Enabled` | `true` | Usa `EmailHashPeppered` com fallback para `EmailHash` legado e upgrade automático no login (Onda 1 / D-03). |
| `KcmProtection__Checklist__EnvelopeWrite` | `true` | Grava `AnswersJsonProtected` no formato envelope `KCM1` (Onda 2). |
| `KcmProtection__Profile__EnvelopeWrite` | `true` | Grava `ProfileSnapshotProtected` e payloads protegidos de perfil no formato `KCM1` (Onda 3). |
| `KcmProtection__Account__LoginBlindIndex` | `true` | Grava `LoginProtected` + `LoginBlindIndex` e consulta pelo índice cego primeiro (Onda 4). |
| `KcmProtection__Account__EncryptDisplayName` | `true` | Grava `DisplayNameProtected` e lê o nome de exibição decifrado (Onda 4). |

### Job Periódico Opcional (`KcmProtection:Migration`)

Se preferir depender apenas do `DataMigration` na inicialização (Onda 10), mantenha o job em segundo plano desligado:

| Variável | Valor Recomendado | Descrição |
| :--- | :---: | :--- |
| `KcmProtection__Migration__Enabled` | `false` | Habilita `BackgroundService` periódico de migração em segundo plano (`false` quando usar apenas `DataMigration` no startup). |
| `KcmProtection__Migration__DryRun` | `false` | Quando `true`, apenas lê e contabiliza sem persistir alterações. |
| `KcmProtection__Migration__BatchSize` | `200` | Quantidade de registros processados por lote. |
| `KcmProtection__Migration__IntervalMinutes` | `5` | Intervalo em minutos entre execuções do job. |

---

## 4. Assistente de Migração e Validação (`DataMigration` — Onda 10)

Controla o `StartupDataMigrationHostedService` e o `DataMigrationAssistant`. O assistente usa *advisory lock* no PostgreSQL (`pg_try_advisory_lock`) para evitar execução concorrente entre múltiplas instâncias.

| Variável | Primeiro Deploy | Operação Contínua | Descrição |
| :--- | :---: | :---: | :--- |
| `DataMigration__Enabled` | `true` | `false` (ou `true` com `ValidateOnly`) | Habilita o pipeline do assistente de migração. |
| `DataMigration__RunOnStartup` | `true` | `false` | Executa o assistente automaticamente durante o boot da API. |
| `DataMigration__Mode` | `MigrateAndValidate` | `ValidateOnly` | Modos válidos: `DryRun`, `MigrateOnly`, `ValidateOnly`, `MigrateAndValidate`. |
| `DataMigration__BlockStartupUntilComplete` | `true` | `false` | Aguarda conclusão antes de liberar tráfego HTTP (atenção ao timeout de startup probe do App Service em bancos grandes). |
| `DataMigration__BatchSize` | `200` | `200` | Tamanho do lote de registros por execução de cada *step*. |
| `DataMigration__MaxBatchesPerRun` | `100` | `100` | Limite máximo de lotes por *step* em uma única inicialização. |
| `DataMigration__ContinueOnStepFailure` | `false` | `false` | Se `true`, continua nos próximos *steps* mesmo após falha em um *step*. |
| `DataMigration__GenerateMissingKeysInDevelopment` | `false` | `false` | **Sempre `false` fora de Development** (ignorado fora de `Development`). |
| `DataMigration__AdvisoryLockKey` | `7420910001` | `7420910001` | Chave numérica do lock distribuído no PostgreSQL. |
| `DataMigration__LockTimeoutSeconds` | `30` | `30` | Timeout em segundos para aguardar o lock distribuído. |

> [!TIP]
> **Estratégia recomendada no App Service:**
> 1. No primeiro deploy com dados pendentes (ou ao testar em homologação), suba com `DataMigration__Mode=MigrateAndValidate`, `Enabled=true`, `RunOnStartup=true`. Se o volume de dados for alto, considere `BlockStartupUntilComplete=false` para não estourar o limite de inicialização do App Service.
> 2. Após confirmar nos logs `Failed=0` e `ReadyForPurge=True`, você pode alterar `DataMigration__RunOnStartup=false` (ou `DataMigration__Mode=ValidateOnly`) para acelerar reinicializações futuras.

---

## 5. Demais Variáveis Essenciais do Backend no App Service

Além das seções de proteção de dados acima, garanta que as variáveis base do backend estejam configuradas no App Service:

| Categoria | Variável | Exemplo / Placeholder | Observação |
| :--- | :--- | :--- | :--- |
| **Ambiente** | `ASPNETCORE_ENVIRONMENT` | `Production` | Ou `Staging` conforme o slot/ambiente. |
| **Banco de Dados** | `DatabaseProvider` | `PostgreSQL` | Provedor configurado no projeto. |
| **Banco de Dados** | `Database__SkipInitialization` | `false` | Controla inicialização automática no startup. |
| **Banco de Dados** | `ConnectionStrings__DefaultConnection` | `<POSTGRES_CONNECTION_STRING>` | Ex.: `Host=<HOST>;Port=5432;Database=<DB>;Username=<USER>;Password=<PASSWORD>;SSL Mode=Require;Trust Server Certificate=true`. |
| **JWT / Tokens** | `TokenConfigurations__Secret` | `<JWT_SECRET_BASE64_MIN_64_BYTES>` | Segredo de assinatura JWT. |
| **JWT / Tokens** | `TokenConfigurations__Issuer` | `KinkConsentManager.API` | Emissor esperado nos tokens. |
| **JWT / Tokens** | `TokenConfigurations__Audience` | `KinkConsentManager.Client` | Audiência esperada nos tokens. |
| **Cripto Legada (v0)** | `SecuritySettings__CryptoType` | `AesGcm` | Algoritmo legado v0. |
| **Cripto Legada (v0)** | `SecuritySettings__AesGcmSettings__Key` | `<CHAVE_LEGADA_V0_BASE64_32_BYTES>` | Necessária para compatibilidade e migração de registros v0. |
| **Checklist** | `ChecklistProtection__EnableCompress` | `true` | Ativa compressão de payload. |
| **Checklist** | `ChecklistProtection__EnableCryptography` | `true` | Ativa criptografia no payload de checklist. |
| **Checklist** | `ChecklistProtection__CryptoAlgorithm` | `AesGcm` | Algoritmo de criptografia de payload. |
| **Auth Externa** | `Authentication__Microsoft__Enabled` | `true` | Habilita OAuth Microsoft (se usado). |
| **Auth Externa** | `Authentication__Microsoft__ClientId` | `<MICROSOFT_CLIENT_ID>` | App Registration Client ID. |
| **Auth Externa** | `Authentication__Microsoft__ClientSecret` | `<MICROSOFT_CLIENT_SECRET>` | Client Secret do App Registration. |
| **Auth Externa** | `Authentication__ExternalIdentity__Providers__Microsoft__Enabled` | `true` | Validação de token externo Microsoft. |
| **Auth Externa** | `Authentication__ExternalIdentity__Providers__Microsoft__ClientIds__0` | `<MICROSOFT_CLIENT_ID>` | Client ID permitido para login externo. |
| **Auth Externa** | `Authentication__ExternalIdentity__Providers__Google__Enabled` | `false` | Defina `true` + `ClientIds__0` se habilitar Google Sign-In. |
| **URLs / CORS** | `ApplicationUrls__FrontendPublicBaseUrl` | `https://<SEU_FRONTEND_DOMINIO>` | URL pública usada em links de ativação/recuperação. |
| **URLs / CORS** | `Cors__AllowedOrigins__0` | `https://<SEU_FRONTEND_DOMINIO>` | Origens permitidas no CORS (adicione `__1`, `__2` se precisar). |
| **Notificações** | `SmartCoreHub__NotificationDispatch__ServiceEndpointUrl` | `https://<URL_SERVICO_NOTIFICACAO>` | URL do serviço de dispatch de e-mail/notificações. |
| **Notificações** | `SmartCoreHub__NotificationDispatch__ApiKey` | `<SMARTCOREHUB_API_KEY>` | Chave da API de notificações. |
| **DataProtection** | `DataProtection__ApplicationName` | `KinkConsentManager` | Identificador da aplicação no ASP.NET Data Protection. |
| **DataProtection** | `DataProtection__KeysPath` | `/home/site/data-protection-keys` | Caminho persistente no App Service (Linux `/home` é persistido entre restarts). |

---

## 6. Bloco JSON de Exemplo para *Advanced Edit* (Azure Portal)

No Azure Portal em **Environment variables -> App settings -> Advanced edit**, você pode incluir as novas variáveis usando este modelo (substituindo apenas os placeholders `<...>` pelos valores reais):

```json
[
  { "name": "KcmCrypto__Provider", "value": "Configuration", "slotSetting": false },
  { "name": "KcmCrypto__Pepper__CurrentVersion", "value": "1", "slotSetting": false },
  { "name": "KcmCrypto__Pepper__Keys__1", "value": "<CHAVE_PEPPER_V1_BASE64_32_BYTES>", "slotSetting": false },
  { "name": "KcmCrypto__Kek__CurrentVersion", "value": "1", "slotSetting": false },
  { "name": "KcmCrypto__Kek__Keys__1", "value": "<CHAVE_KEK_V1_BASE64_32_BYTES>", "slotSetting": false },

  { "name": "KcmProtection__ExternalLogin__Enabled", "value": "true", "slotSetting": false },
  { "name": "KcmProtection__EmailHash__Enabled", "value": "true", "slotSetting": false },
  { "name": "KcmProtection__Checklist__EnvelopeWrite", "value": "true", "slotSetting": false },
  { "name": "KcmProtection__Profile__EnvelopeWrite", "value": "true", "slotSetting": false },
  { "name": "KcmProtection__Account__LoginBlindIndex", "value": "true", "slotSetting": false },
  { "name": "KcmProtection__Account__EncryptDisplayName", "value": "true", "slotSetting": false },
  { "name": "KcmProtection__Migration__Enabled", "value": "false", "slotSetting": false },

  { "name": "DataMigration__Enabled", "value": "true", "slotSetting": false },
  { "name": "DataMigration__RunOnStartup", "value": "true", "slotSetting": false },
  { "name": "DataMigration__Mode", "value": "MigrateAndValidate", "slotSetting": false },
  { "name": "DataMigration__BlockStartupUntilComplete", "value": "true", "slotSetting": false },
  { "name": "DataMigration__BatchSize", "value": "200", "slotSetting": false },
  { "name": "DataMigration__MaxBatchesPerRun", "value": "100", "slotSetting": false },
  { "name": "DataMigration__ContinueOnStepFailure", "value": "false", "slotSetting": false },
  { "name": "DataMigration__GenerateMissingKeysInDevelopment", "value": "false", "slotSetting": false },
  { "name": "DataMigration__AdvisoryLockKey", "value": "7420910001", "slotSetting": false },
  { "name": "DataMigration__LockTimeoutSeconds", "value": "30", "slotSetting": false }
]
```

> [!NOTE]
> Se o App Service possuir *deployment slots* (ex.: `staging` e `production`), ajuste `"slotSetting": true` nas variáveis específicas de cada ambiente (como URLs de frontend, `ConnectionStrings__DefaultConnection` e chaves distintas por ambiente).

---

## 7. Verificação Pós-Deploy e Rotação de Chaves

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
3. **Re-cifre gradualmente** (opcional) rodando `DataMigration__Mode = MigrateAndValidate` (ou `MigrateOnly`) para atualizar registros ainda vinculados à versão `1`.
4. **Só remova `Keys__1`** após validar nos dados e nos validadores que nenhum registro ativo depende mais da versão anterior.
