# Onda 0 — Pré-requisitos

**Projeto:** KinkConsentManager · **Tema:** Proteção de dados do perfil, do checklist e do login  
**Dependências:** Nenhuma  
**Migrations:** Nenhuma  
**Status:** ⬜ Pendente  
**Documentos de referência:** [Checklist Geral](../CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Levantamento](../LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano Backend](../PLANO_IMPLEMENTACAO_BACKEND.md) · [Plano Frontend](../PLANO_IMPLEMENTACAO_FRONTEND.md)

---

## 1. Objetivo

Deixar prontos o provedor de chaves, a configuração (`KcmCrypto`), a limpeza de segredos fora do Git e as decisões de produto (D-01 a D-11) antes de iniciar a Onda 1. **Não há etapa de backup** (decisão D-10): a migração das ondas 1 a 9 grava em colunas novas e as colunas legadas ficam intactas até a Onda 10.

---

## 2. Escopo Backend e Infraestrutura

### 2.1 Provedor de chaves e configuração (`KcmCrypto`)
- Criar a seção nova `KcmCrypto` (não confundir com `DataProtection:KeysPath` do ASP.NET):
  - `KcmCrypto:Pepper:CurrentVersion` e `KcmCrypto:Pepper:Keys:{n}` (env `KcmCrypto__Pepper__Keys__1`);
  - `KcmCrypto:Kek:CurrentVersion` e `KcmCrypto:Kek:Keys:{n}` (env `KcmCrypto__Kek__Keys__1`);
- Criar `IVersionedKeyProvider` (`GetCurrent(KeyKind)` / `Get(KeyKind, int version)`, `WrapDek`/`UnwrapDek`) e `ConfigurationVersionedKeyProvider`, já preparado para um futuro `AzureKeyVaultKeyProvider` (decisão D-08, troca só via DI com `KcmCrypto:Provider = Configuration | AzureKeyVault`).
- Validação no startup com falha rápida se faltar a versão corrente ou alguma versão referenciada.

### 2.2 Chave atual (v0)
- Manter o valor de `SecuritySettings:AesGcmSettings:Key` (env `SecuritySettings__AesGcmSettings__Key`) configurado como **v0 (somente leitura)** até a Onda 10, porque a leitura dos checklists legados depende dele.
- Guardar a chave v0 em local seguro com acesso restrito e testar a decifragem de um checklist de homologação.

### 2.3 SEC-01 — Segredos fora do Git
- Zerar valores sensíveis em `appsettings.Development.json` (placeholders vazios):
  - `ConnectionStrings:DefaultConnection`
  - `TokenConfigurations:Secret`
  - `SecuritySettings:AesGcmSettings:Key`
  - `SmartCoreHub:NotificationDispatch:ApiKey` / `CryptographyKey`
  - `Authentication:Microsoft:ClientSecret`
- Usar `dotnet user-secrets` localmente e App Settings em produção.
- Se qualquer valor real foi para o Git, considerá-lo comprometido e rotacioná-lo.

### 2.4 Inventário de formato (somente leitura)
```sql
SELECT left("AnswersJson"::text, 1) AS inicio, count(*) FROM kink_consent."UserKinkCheclists" GROUP BY 1;
SELECT left("Metadata"::text, 1)    AS inicio, count(*) FROM kink_consent."UserKinkProfiles"   GROUP BY 1;
SELECT count(*) FROM kink_consent."UserKinkExternalLogins";
SELECT count(*) FROM kink_consent."UserKinks" WHERE "EmailHash" IS NOT NULL;
```
> `{` = JSON puro; `"` = string base64 (cifrada ou só comprimida).

### 2.5 Congelamento de flags legadas
- Congelar `ChecklistProtection:*` e `Compression:Algorithm` até o fim da Onda 2 (risco R-04).

---

## 3. Escopo Frontend

Nenhum.

---

## 4. Decisões a registrar (D-01 a D-11)

- D-01: Escolha de expiração para **todos** os planos (✅ resolvida).
- D-02: Guardar `EmailProtected`? Recomendado: não (⬜ pendente).
- D-03: Política para contas dormentes com `EmailHash` legado (⬜ a confirmar).
- D-04: Removida — sem backup de migração (D-10).
- D-05: `Login` e `DisplayName` cifrados em repouso; exibidos decifrados pelo backend via HTTPS (✅ aceita).
- D-06: E-mail só como hash, agora HMAC-SHA256 com pepper versionado na Onda 1 (✅ aceita).
- D-07: `ShareToken` mantido sem hash (✅ aceita).
- D-08: Azure Key Vault não agora; desenho preparado via `IVersionedKeyProvider` (✅ aceita).
- D-09: Free = 1 link reutilizando a mesma linha; Paid = vários links com histórico (✅ aceita).
- D-10: Sem backup de migração; legado intacto até a Onda 10 (✅ aceita).
- D-11: Downgrade Paid → Free (⬜ a confirmar; padrão proposto: histórico somente leitura, apenas o link ativo mais recente continua ativo).

---

## 5. Critérios de pronto

Provedor de chaves configurado e validado no startup; chave v0 testada (decifrar um checklist de homologação); nenhum segredo real no Git; inventário inicial executado; decisões registradas.

---

## 6. Checklist de Progresso

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| O0-02 | [ ] | Provedor de chaves e configuração `KcmCrypto` prontos; chave atual (v0) guardada em local seguro e testada (decifrar um checklist de homologação) | BE Onda 0 | ⬜ | |
| O0-03 | [ ] | SEC-01: zerar segredos em `appsettings.Development.json`; usar user-secrets/App Settings; rotacionar o que esteve no Git | R-12 | ⬜ | |
| O0-04 | [ ] | Rodar o inventário de formato (`{` vs `"`) e as contagens iniciais | BE Onda 0 | ⬜ | |
| O0-05 | [ ] | Congelar `ChecklistProtection:*` e `Compression:Algorithm` até o fim da Onda 2 | R-04 | ⬜ | |
| O0-06 | [ ] | Registrar as decisões D-01 a D-11 com o dono do produto | BE §1.2 | ⬜ | |
