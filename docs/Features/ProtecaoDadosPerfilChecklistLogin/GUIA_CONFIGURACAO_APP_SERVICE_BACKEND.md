# Guia de Configuração — Azure App Service (`KinkConsentManager.API`)

Este guia detalha **exclusivamente as variáveis novas** introduzidas pelas Ondas 0–5, 10 e 11 (`KcmCrypto` e `DataMigration`) para o backend `KinkConsentManager.API` no **Azure App Service** após o expurgo da Onda 11.

> [!NOTE]
> Após a **Onda 11 (Expurgo Final)**, as seções legadas `KcmProtection`, `ChecklistProtection` e `SecuritySettings` (`SecuritySettings__AesGcmSettings__Key`) foram removidas do código. Caso existam no App Service, `SecuritySettings__AesGcmSettings__Key` e as flags `KcmProtection__*` podem ser removidas com segurança após o deploy desta versão.

> [!CAUTION]
> **Nunca** copie chaves reais, senhas ou *connection strings* para este guia ou para o repositório Git. Todos os valores abaixo são **apenas exemplos / placeholders**.

---

## 1. Convenção de Nomes no Azure App Service

O `KinkConsentManager.API` roda em App Service (Linux ou Windows). Para compatibilidade em ambos os sistemas operacionais, **substitua sempre `:` por `__` (duplo underscore)** ao cadastrar variáveis hierárquicas em `Settings -> Environment variables -> App settings`:

| Estrutura JSON (`appsettings.json`) | Nome no Azure App Service |
| :--- | :--- |
| `KcmCrypto:Pepper:Keys:1` | `KcmCrypto__Pepper__Keys__1` |
| `KcmCrypto:Kek:Keys:1` | `KcmCrypto__Kek__Keys__1` |
| `DataMigration:Enabled` | `DataMigration__Enabled` |

---

## 2. Proteção de Dados e Chaves Criptográficas (`KcmCrypto`)

A aplicação valida no startup (`KcmCryptoExtensions` + `KcmCryptoOptions`) a presença das chaves correspondentes a `Pepper:CurrentVersion` e `Kek:CurrentVersion`, falhando rápido se estiverem ausentes.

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
> **Nunca perca as chaves que cifraram o banco:** o App Service conectado ao banco migrado **precisa** manter exatamente as mesmas `KcmCrypto__Pepper__Keys__1` e `KcmCrypto__Kek__Keys__1` usadas na migração. Caso contrário, logins, perfis, checklists e vínculos externos existentes não poderão ser lidos.

---

## 3. Assistente Reutilizável de Migração (`DataMigration`) — Opcional (Desativado por Padrão)

Após a Onda 11, o núcleo reutilizável `IDataMigrationAssistant` permanece registrado com todos os parâmetros desligados por padrão no `appsettings.json` para uso em futuras migrações ou validações.

| Variável | Status | Padrão no `appsettings.json` | Descrição |
| :--- | :---: | :---: | :--- |
| `DataMigration__Enabled` | Opcional | `false` | Habilita o pipeline do assistente quando houver novos *steps* registrados. |
| `DataMigration__RunOnStartup` | Opcional | `false` | Executa o assistente automaticamente durante o boot da API. |
| `DataMigration__Mode` | Opcional | `MigrateAndValidate` | Modos válidos: `DryRun`, `MigrateOnly`, `ValidateOnly`, `MigrateAndValidate`. |
| `DataMigration__BlockStartupUntilComplete` | Opcional | `false` | Aguarda conclusão antes de liberar tráfego HTTP. |
| `DataMigration__BatchSize` | Opcional | `200` | Tamanho do lote por execução de cada *step*. |
| `DataMigration__MaxBatchesPerRun` | Opcional | `100` | Limite máximo de lotes por *step* por inicialização. |
| `DataMigration__ContinueOnStepFailure` | Opcional | `false` | Continua nos próximos *steps* mesmo após falha em um *step*. |
| `DataMigration__GenerateMissingKeysInDevelopment` | Opcional | `false` | Ignorado fora de `Development`; mantenha `false`. |
| `DataMigration__AdvisoryLockKey` | Opcional | `7420910001` | Chave numérica do lock distribuído no PostgreSQL. |
| `DataMigration__LockTimeoutSeconds` | Opcional | `30` | Timeout em segundos para adquirir o lock. |

---

## 4. Bloco JSON Mínimo Obrigatório para *Advanced Edit* (Azure Portal)

Em **Environment variables -> App settings -> Advanced edit**, apenas estas duas chaves novas são obrigatórias:

```json
[
  { "name": "KcmCrypto__Pepper__Keys__1", "value": "<CHAVE_PEPPER_V1_BASE64_32_BYTES>", "slotSetting": false },
  { "name": "KcmCrypto__Kek__Keys__1", "value": "<CHAVE_KEK_V1_BASE64_32_BYTES>", "slotSetting": false }
]
```

> [!NOTE]
> Se você já cadastrou `KcmCrypto__Pepper__Keys__1` e `KcmCrypto__Kek__Keys__1` no App Service durante a migração, nenhuma variável nova precisa ser adicionada para a Onda 11. Opcionalmente, você pode limpar `SecuritySettings__AesGcmSettings__Key`, `KcmProtection__*` e `DataMigration__*` após a atualização.

---

## 5. Como Rotacionar `Pepper` ou `Kek` Sem Downtime

1. **Adicione a nova versão** mantendo a antiga no App Service:
   - Ex.: adicione `KcmCrypto__Kek__Keys__2 = <NOVA_CHAVE_KEK_V2_BASE64_32_BYTES>` **sem remover** `KcmCrypto__Kek__Keys__1`.
2. **Atualize a versão corrente** para gravar novos registros usando a chave nova:
   - `KcmCrypto__Kek__CurrentVersion = 2`.
3. **Leitura retrocompatível automática:** `IdentifierHasher` e `EnvelopePayloadCipher` continuam lendo registros gravados com `Keys__1` enquanto novas gravações usam `Keys__2`.
4. **Só remova `Keys__1`** após re-cifrar ou confirmar que nenhum registro ativo depende mais da versão anterior.

---

## 6. Cookie `HttpOnly` de Refresh Token (`AuthCookie`) e CORS (Onda 8)

A partir da **Onda 8**, o refresh token é trafegado em cookie `HttpOnly` (`kcm_refresh_token`) e a API exige CORS explícito com `AllowCredentials` (`Cors__AllowedOrigins__0`, sem curingas `*`). Os padrões em `appsettings.json` já atendem ao cenário *same-site* (`kinkconsentmanager.com` + `api.kinkconsentmanager.com`):

| Variável | Status | Padrão no `appsettings.json` | Descrição |
| :--- | :---: | :---: | :--- |
| `Cors__AllowedOrigins__0` | **Obrigatória** | `http://localhost:4200` | Origem exata do frontend (ex.: `https://kinkconsentmanager.com`) para liberar `Access-Control-Allow-Credentials: true`. |
| `AuthCookie__CookieName` | Opcional | `kcm_refresh_token` | Nome do cookie `HttpOnly` emitido por `/api/v1/auth/*`. |
| `AuthCookie__Path` | Opcional | `/api/v1` | Escopo de caminho do cookie. |
| `AuthCookie__Domain` | Opcional | `null` | Domínio explícito apenas se API e SPA precisarem compartilhar o cookie explicitamente. |
| `AuthCookie__SameSite` | Opcional | `Strict` | Use `Strict` quando SPA e API estiverem no mesmo site; use `None` (com `Secure=true`) somente em desenvolvimento/homologação cross-site. |
| `AuthCookie__Secure` | Opcional | `true` | Mantém envio restrito a HTTPS. |
| `AuthCookie__ExposeRefreshTokenInBody` | Opcional | `false` | Mantém `refreshToken` vazio no JSON de resposta (apenas cookie `HttpOnly`). |
