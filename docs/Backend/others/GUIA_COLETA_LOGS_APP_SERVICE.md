# Guia Passo a Passo — Como Buscar Logs no Azure App Service (Windows e Linux / Container)

Este documento mostra passo a passo como visualizar em tempo real e baixar os arquivos de log gerados pelo **Serilog** (`Console` + `File` com rotação diária `KinkConsentManagerAPI_logsYYYYMMDD.txt`) na **`KinkConsentManager.API`**, tanto em **App Service Windows (Clássico)** quanto em **App Service Linux / Container**.

> **Referências relacionadas:** [appsettings.json](../../backend/APIs/KinkConsentManager.API/appsettings.json) · [Dockerfile](../../backend/APIs/KinkConsentManager.API/Dockerfile) · [Guia de Variáveis do App Service](../../ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md)

---

## 1. Onde os Arquivos de Log Ficam Salvos

Com o `rollingInterval: "Day"`, o Serilog gera arquivos com sufixo de data no formato `KinkConsentManagerAPI_logsYYYYMMDD.txt` (exemplo: `KinkConsentManagerAPI_logs20261128.txt`).

| Ambiente | Caminho Padrão (`path: "logs/KinkConsentManagerAPI_logs.txt"`) | Caminho Recomendado no Azure (`Serilog__WriteTo__1__Args__path`) |
| --- | --- | --- |
| **App Service Windows (Clássico / IIS)** | `D:\home\site\wwwroot\logs\` *(ou `C:\home\site\wwwroot\logs\`)* | `D:\home\LogFiles\KinkConsentManagerAPI_logs.txt` |
| **App Service Linux (Código / ZIP)** | `/home/site/wwwroot/logs/` | `/home/LogFiles/KinkConsentManagerAPI_logs.txt` |
| **App Service Linux (Container Docker)** | `/app/logs/` *(efêmero — reinicia com o container)* | `/home/LogFiles/KinkConsentManagerAPI_logs.txt` *(persistente com `WEBSITES_ENABLE_APP_SERVICE_STORAGE=true`)* |
| **Docker Local / VM** | `/app/logs/` dentro do container | Volume montado em `/app/logs` |

> [!TIP]
> **Por que apontar para `LogFiles` em produção?**
> Os arquivos gravados em `D:\home\LogFiles\` (Windows) ou `/home/LogFiles/` (Linux/Container) ficam em armazenamento persistente, sobrevivem a restarts/redeploys e são incluídos automaticamente no **Log Stream** e no comando `az webapp log download`.

---

## 2. App Service Windows (Clássico / IIS)

### Opção 2.1 — Baixar arquivos pelo Portal do Azure via Kudu (Advanced Tools)

1. Acesse o **[Portal do Azure](https://portal.azure.com)** e abra o App Service da API (ex.: `kinkconsentmanagerappapi`).
2. No menu lateral esquerdo, vá em **Development Tools → Advanced Tools** e clique em **Go →** (abre o Kudu em `https://<nome-do-app>.scm.azurewebsites.net`).
3. Na barra superior do Kudu, clique em **Debug console → PowerShell** (ou **CMD**).
4. Navegue até a pasta de logs:
   - **Se estiver usando o caminho padrão do `appsettings.json`:** clique em `site` → `wwwroot` → `logs` (ou digite `cd site\wwwroot\logs`).
   - **Se tiver configurado `Serilog__WriteTo__1__Args__path` para `LogFiles`:** clique em `LogFiles` (ou digite `cd LogFiles`).
5. Na lista de arquivos:
   - Clique no ícone de **Download** ao lado de `KinkConsentManagerAPI_logsYYYYMMDD.txt` para baixar o arquivo.
   - Ou clique no ícone de **lápis (Edit)** para visualizar o conteúdo direto no navegador.
6. Para acompanhar as últimas linhas pelo console PowerShell do Kudu:
   ```powershell
   Get-Content .\KinkConsentManagerAPI_logs*.txt -Tail 100
   ```

### Opção 2.2 — Visualizar em Tempo Real no Portal (Log Stream)

1. No App Service, acesse **Monitoring → App Service logs**.
2. Em **Application logging (Filesystem)**, selecione **On**, escolha **Level: Information** e clique em **Save** *(essa opção no Windows permanece ativa por 12 horas automaticamente para evitar lotar o disco)*.
3. Acesse **Monitoring → Log stream** para acompanhar os logs em tempo real.

### Opção 2.3 — Buscar e Baixar via Azure CLI (Windows)

```powershell
# 1. Acompanhar logs em tempo real no terminal
az webapp log tail `
  --resource-group "<SEU_RESOURCE_GROUP>" `
  --name "kinkconsentmanagerappapi"

# 2. Baixar todos os arquivos de LogFiles em um único ZIP local
az webapp log download `
  --resource-group "<SEU_RESOURCE_GROUP>" `
  --name "kinkconsentmanagerappapi" `
  --log-file "logs-api-windows.zip"
```

---

## 3. App Service Linux / Container (Docker)

### Opção 3.1 — Inspecionar via SSH no Portal do Azure (Ideal para Container)

1. Acesse o **[Portal do Azure](https://portal.azure.com)** e abra o App Service Linux / Container.
2. No menu lateral esquerdo, vá em **Development Tools → SSH** e clique em **Go →**.
3. No terminal aberto dentro do container, verifique os logs conforme a configuração usada:
   ```bash
   # Caso esteja usando o padrão relativo do appsettings.json (Container Docker):
   ls -lh /app/logs
   tail -n 100 /app/logs/KinkConsentManagerAPI_logs*.txt
   tail -f /app/logs/KinkConsentManagerAPI_logs*.txt

   # Caso esteja usando Linux Código (ZIP) com padrão relativo:
   ls -lh /home/site/wwwroot/logs
   tail -n 100 /home/site/wwwroot/logs/KinkConsentManagerAPI_logs*.txt

   # Caso tenha configurado Serilog__WriteTo__1__Args__path=/home/LogFiles/KinkConsentManagerAPI_logs.txt:
   ls -lh /home/LogFiles
   tail -n 100 /home/LogFiles/KinkConsentManagerAPI_logs*.txt
   ```

### Opção 3.2 — Baixar Arquivos pelo Kudu File Manager (Linux)

1. No App Service, acesse **Development Tools → Advanced Tools → Go →** (ou abra direto `https://<nome-do-app>.scm.azurewebsites.net/newui/fileManager`).
2. Navegue até `/home/LogFiles` (se redirecionado via variável de ambiente) ou `/home/site/wwwroot/logs` (no modo Linux Código).
3. Selecione o arquivo `KinkConsentManagerAPI_logsYYYYMMDD.txt` e clique no botão de **Download**.

> [!NOTE]
> Em **Web App for Containers**, o Kudu File Manager enxerga apenas o volume compartilhado `/home`. Para baixar arquivos diretamente pelo Kudu ou pelo `az webapp log download`, configure no App Service:
> - `WEBSITES_ENABLE_APP_SERVICE_STORAGE` = `true`
> - `Serilog__WriteTo__1__Args__path` = `/home/LogFiles/KinkConsentManagerAPI_logs.txt`

### Opção 3.3 — Visualizar em Tempo Real no Portal (Log Stream)

1. No App Service, acesse **Monitoring → App Service logs**.
2. Em **Application logging**, selecione **File System** (defina cota/retenção desejada, ex.: 35 MB e 7 dias) e clique em **Save**.
3. Acesse **Monitoring → Log stream** — serão exibidos automaticamente todos os eventos do sink `Console` do Serilog (stdout/stderr do container) e os logs de inicialização do Docker.

### Opção 3.4 — Buscar e Baixar via Azure CLI (Linux / Container)

```bash
# 1. Acompanhar stdout/stderr + logs do container em tempo real
az webapp log tail \
  --resource-group "<SEU_RESOURCE_GROUP>" \
  --name "<NOME_DO_APP_SERVICE>"

# 2. Baixar o pacote ZIP completo de /home/LogFiles (inclui logs Docker + arquivos Serilog se apontados para /home/LogFiles)
az webapp log download \
  --resource-group "<SEU_RESOURCE_GROUP>" \
  --name "<NOME_DO_APP_SERVICE>" \
  --log-file "logs-api-linux.zip"
```

### Opção 3.5 — Container Docker Local / VM (Fora do Azure)

```bash
# Acompanhar logs do Console (stdout/stderr) em tempo real
docker logs -f --tail 100 <NOME_OU_ID_DO_CONTAINER>

# Listar e ler arquivos de log gravados em /app/logs
docker exec <NOME_OU_ID_DO_CONTAINER> ls -lh /app/logs
docker exec <NOME_OU_ID_DO_CONTAINER> tail -n 100 /app/logs/KinkConsentManagerAPI_logs*.txt

# Copiar toda a pasta /app/logs do container para a máquina local
docker cp <NOME_OU_ID_DO_CONTAINER>:/app/logs ./logs-container
```

---

## 4. Resumo Rápido — Qual Método Escolher?

| Necessidade | App Service Windows | App Service Linux / Container |
| --- | --- | --- |
| **Ver erro agora em tempo real** | `Monitoring → Log stream` ou `az webapp log tail` | `Monitoring → Log stream` ou `az webapp log tail` |
| **Abrir/baixar arquivo `.txt` pelo navegador** | Kudu (`Debug console → PowerShell`) em `site\wwwroot\logs` ou `LogFiles` | Kudu (`newui/fileManager`) em `/home/LogFiles` ou `SSH` em `/app/logs` |
| **Baixar pacote `.zip` completo via CLI** | `az webapp log download` *(com `Serilog__WriteTo__1__Args__path` em `D:\home\LogFiles\...`)* | `az webapp log download` *(com `Serilog__WriteTo__1__Args__path` em `/home/LogFiles/...` + `WEBSITES_ENABLE_APP_SERVICE_STORAGE=true`)* |
| **Pesquisar histórico centralizado (KQL)** | Application Insights (`APPLICATIONINSIGHTS_CONNECTION_STRING`) | Application Insights (`APPLICATIONINSIGHTS_CONNECTION_STRING`) |
