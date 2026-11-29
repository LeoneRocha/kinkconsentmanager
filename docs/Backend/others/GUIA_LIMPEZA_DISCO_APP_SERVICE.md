# Guia Passo a Passo — Limpeza de Disco (`C:\home`) em Lote nos Azure App Services

Este documento explica como diagnosticar e limpar o espaço compartilhado de **`C:\home`** (1.024 MB no plano Free F1) em **todos os App Services Windows** de um Resource Group de uma só vez, usando o script pronto [cleanup-appservice-home.ps1](../../ci-cd/manualdeploy/cleanup-appservice-home.ps1).

---

## 1. Entendendo o Espaço em Disco no Azure App Service

| Diretório | Escopo | Cota (Plano Free F1) | Uso Recomendado |
| --- | --- | --- | --- |
| **`C:\home`** | **Compartilhado** por todos os App Services do mesmo App Service Plan | 1.024 MB | Código da aplicação, `data-protection-keys`, pacotes ativos |
| **`C:\local`** | **Isolado (único)** por App Service / instância | 500 MB | Arquivos temporários e logs locais (`C:\local\Temp\...`) |

Quando `C:\home` fica quase cheio (ex.: 55 MB livres), novos deploys via `zipDeploy` ou gravação de histórico no Kudu passam a falhar com **`HTTP 500 Internal Server Error`**.

---

## 2. Pré-requisitos

- **Azure CLI (`az`)** instalado localmente (ou usar o **Azure Cloud Shell** direto no ícone `>_` do Portal do Azure escolhendo **PowerShell**).
- Permissão de **Contributor** ou **Website Contributor** no Resource Group alvo (ex.: `kinkconsentmanagerrg`).

---

## 3. Passo a Passo de Execução

### Passo 1 — Autenticar no Azure CLI (somente em máquina local)

Se estiver usando o **Azure Cloud Shell**, pule este passo. Na máquina local:

```powershell
az login
```

### Passo 2 — Simular primeiro (`-DryRun`) para ver o uso de cada App Service

O modo `-DryRun` **não apaga nada**; apenas lista o tamanho de cada subpasta de `C:\home` em todos os App Services Windows do Resource Group:

```powershell
.\ci-cd\manualdeploy\cleanup-appservice-home.ps1 `
  -ResourceGroup "kinkconsentmanagerrg" `
  -DryRun
```

### Passo 3 — Executar a limpeza segura em todos os App Services

```powershell
.\ci-cd\manualdeploy\cleanup-appservice-home.ps1 `
  -ResourceGroup "kinkconsentmanagerrg" `
  -LogRetentionDays 3 `
  -KeepDeployments 2
```

### Passo 4 — Conferir o espaço livre atualizado

Abra no navegador a página de informações do sistema do Kudu de qualquer App Service do plano:

```text
https://kinkconsentmanagerappapi.scm.azurewebsites.net/Env.cshtml
```

Verifique em **System info** o novo valor de **`C:\home usage: 1,024 MB total; XXX MB free`**.

---

## 4. O que o Script Apaga vs. O que Ele Preserva

| Item | Ação do Script | Segurança |
| --- | --- | --- |
| `C:\home\data\SitePackages\*.zip` antigos | **Apaga** | Preserva automaticamente o `.zip` ativo apontado em `packagename.txt` |
| `C:\home\LogFiles\**` com mais de `-LogRetentionDays` dias | **Apaga** | Mantém os logs recentes (padrão: últimos 3 dias) |
| `C:\home\site\deployments\*` antigos | **Apaga** | Preserva o deployment `active` + últimos `-KeepDeployments` (padrão: 2) |
| `C:\home\site\wwwroot` | **Preserva** | Nunca removido (seguro para apps com `zipDeploy` e `runFromPackage`) |
| `C:\home\data-protection-keys` | **Preserva** | Mantém intactas as chaves do ASP.NET Core Data Protection |
| App Services Linux ou parados (`Stopped`) | **Ignora** | Exibidos como aviso sem erro |

---

## 5. Parâmetros Disponíveis no Script

| Parâmetro | Padrão | Descrição |
| --- | --- | --- |
| `-ResourceGroup` | `kinkconsentmanagerrg` | Nome do Resource Group onde estão os App Services |
| `-LogRetentionDays` | `3` | Dias de retenção para arquivos em `C:\home\LogFiles` |
| `-KeepDeployments` | `2` | Quantidade de históricos de deploy mantidos além do ativo |
| `-DryRun` | *(desligado)* | Apenas inspeciona e imprime o tamanho por pasta sem excluir arquivos |
