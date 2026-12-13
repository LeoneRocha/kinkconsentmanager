# Logs Serilog no Container App — pasta, volume e retenção de 3 dias

**Como usar:** o Container App e o Storage são configurados **no portal**. A pasta do arquivo de log muda por **variável de ambiente**. O `appsettings.json` versionado permanece com o caminho do App Service.

**Regra de retenção:** arquivo de log do Serilog fica no máximo **3 dias**. Arquivo com mais de 3 dias é apagado. O share não pode acumular log além desse prazo.

Guia do Container App: [PASSO_A_PASSO_CRIAR_PLANO_E_SERVICO_AZURE.md](./PASSO_A_PASSO_CRIAR_PLANO_E_SERVICO_AZURE.md).  
Variáveis: [GUIA_VARIAVEIS_APP_SERVICE.md](../../../ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md).

---

## 1. O que muda e o que fica

O sink **Console** continua indo para **Monitoramento → Fluxo de log**. Isso não depende de volume.

O sink **File** hoje está em `appsettings.json`:

`C:/home/LogKinkConsentManagerAPI/KinkConsentManagerAPI_logs.txt`

Esse caminho é do App Service Windows. A imagem da API é Linux, usuário `kinkconsent`, pasta `/app`. No Container App a pasta do arquivo precisa ser Linux.

A variável abaixo vale **só** no lugar onde for cadastrada:

| Onde | Efeito |
|---|---|
| Variável no Container App `kinkconsentmanager-api` | Só essa API em container. App Service e máquina local não mudam. |
| `-e` no `docker run` ou `environment` do Compose | Só aquele container local. |
| `ENV` no Dockerfile | Entra na imagem e vale em todo container que usar essa imagem. Não use isso para o caminho de produção. |

Índice `1` é o sink **File** (`WriteTo[0]` = Console, `WriteTo[1]` = File).

---

## 2. Variáveis só no Container App

Portal → `kinkconsentmanager-api` → **Containers** → **Edit and deploy** → container `api` → **Environment variables**.

Cadastre com **Manual entry**:

| Nome | Valor | Função |
|---|---|---|
| `Serilog__WriteTo__1__Args__path` | `/app/logs/KinkConsentManagerAPI_logs.txt` | Pasta e arquivo do log. O Serilog acrescenta a data: `KinkConsentManagerAPI_logsYYYYMMDD.txt`. |
| `Serilog__WriteTo__1__Args__rollingInterval` | `Day` | Um arquivo base por dia. |
| `Serilog__WriteTo__1__Args__retainedFileTimeLimit` | `3.00:00:00` | Apaga arquivo com mais de 3 dias, enquanto o processo está gravando. |
| `Serilog__WriteTo__1__Args__fileSizeLimitBytes` | `10485760` | Teto de 10 MB por arquivo. |
| `Serilog__WriteTo__1__Args__rollOnFileSizeLimit` | `true` | Abre outro arquivo no mesmo dia se passar de 10 MB. O sufixo extra não pode fazer o arquivo passar de 3 dias. |

Não cadastre `retainedFileCountLimit` neste corte. O teto de 3 **arquivos** apaga log de ontem quando o dia gera mais de um arquivo por causa dos 10 MB. O teto pedido é de **3 dias**, não de 3 arquivos.

A imagem já cria `/app/logs` com dono `kinkconsent`. Sem volume, essa pasta some quando a réplica para. Com o mínimo de réplicas em **0**, o app pode dormir e o arquivo local some. O volume do passo 4 guarda o arquivo entre restarts, e a retenção de 3 dias continua valendo.

Salve. Espere a revisão nova ficar **Running**.

Conferência no **Console** da revisão:

```bash
ls -la /app/logs
```

Depois de uma requisição, deve existir `KinkConsentManagerAPI_logsYYYYMMDD.txt` com a data de hoje.

---

## 3. Docker local — mudar só a pasta do Serilog

A imagem não precisa ser reconstruída. A variável entra na execução.

### 3.1 `docker run`

```bash
docker run --rm -p 8081:8080 \
  -e Serilog__WriteTo__1__Args__path=/app/logs/KinkConsentManagerAPI_logs.txt \
  -e Serilog__WriteTo__1__Args__rollingInterval=Day \
  -e Serilog__WriteTo__1__Args__retainedFileTimeLimit=3.00:00:00 \
  -e Serilog__WriteTo__1__Args__fileSizeLimitBytes=10485760 \
  -e Serilog__WriteTo__1__Args__rollOnFileSizeLimit=true \
  -v kinkconsentmanager-api-logs:/app/logs \
  kinkconsentmanager-api:local
```

O volume nomeado `kinkconsentmanager-api-logs` fica no disco da máquina. Arquivo com mais de 3 dias também precisa ser apagado aí (passo 7).

### 3.2 Compose

No serviço `kinkconsentmanager-api`, acrescente:

```yaml
environment:
  Serilog__WriteTo__1__Args__path: /app/logs/KinkConsentManagerAPI_logs.txt
  Serilog__WriteTo__1__Args__rollingInterval: Day
  Serilog__WriteTo__1__Args__retainedFileTimeLimit: 3.00:00:00
  Serilog__WriteTo__1__Args__fileSizeLimitBytes: "10485760"
  Serilog__WriteTo__1__Args__rollOnFileSizeLimit: "true"
volumes:
  - kinkconsentmanager-api-logs:/app/logs
```

E, no fim do arquivo Compose:

```yaml
volumes:
  kinkconsentmanager-api-logs:
```

Essas linhas valem só para o Compose local. Não altere o Dockerfile para fixar a pasta de produção.

### 3.3 Ler o arquivo no container local

```bash
docker exec kinkconsentmanager-api ls -la /app/logs
docker exec kinkconsentmanager-api sh -c "tail -n 200 /app/logs/KinkConsentManagerAPI_logs$(date -u +%Y%m%d).txt"
```

O Serilog usa a data do processo. Se o container estiver em UTC, o sufixo é a data UTC.

---

## 4. Criar a Storage Account

1. Portal → **Create a resource** → **Storage account** → **Create**.
2. **Basics**:
   - Subscription: a mesma do Container App
   - Resource group: `kinkconsentmanagerrg`
   - Storage account name: `kinkconsentmanagerlogs`  
     Só minúsculas e números, 3 a 24 caracteres. Se o nome estiver ocupado, use `kinkconsentmanagerlog` e anote o nome real.
   - Region: **Brazil South**, a mesma do ambiente `kinkconsentmanager-cae`
   - Primary service: **Azure Files**
   - Performance: **Standard**
   - Redundancy: **LRS**
3. **Advanced**:
   - Require secure transfer: **Enabled**
   - Allow storage account key access: **Enabled** (o Container Apps usa a chave para montar o share)
   - Minimum TLS: **1.2**
   - Hierarchical namespace: **Disabled**
4. **Networking**:
   - Public access: **Enabled from all networks** neste corte, porque o ambiente Container Apps não está em VNet
5. **Data protection**:
   - Soft delete de file share: **Disabled**, ou retenção de soft delete **1 dia** se o portal exigir um valor. Soft delete longo mantém arquivo apagado além dos 3 dias.
   - Não ligue backup com retenção maior que 3 dias para este share.
6. **Review + create** → **Create**. Espere **Succeeded**.

A chave da conta fica em **Security + networking** → **Access keys**. Não cole a chave em arquivo do Git, chat ou documento.

---

## 5. Criar o File share

1. Abra a Storage Account → **Data storage** → **File shares** → **+ File share**.
2. Preencha:
   - Name: `kcm-api-logs`
   - Tier: **Transaction optimized** (ou **Hot**, se o portal mostrar só Hot/Cool)
   - Quota: **1 GiB** basta para 3 dias de log com teto de 10 MB por arquivo. Suba só se o portal recusar a cota mínima da conta.
   - Backup: **desligado** neste share
3. **Create**.

Não grave outro tipo de arquivo neste share. A limpeza de 3 dias apaga qualquer arquivo do share com mais de 3 dias.

---

## 6. Montar o share no Container App

### 6.1 Registrar o share no ambiente

1. Portal → ambiente `kinkconsentmanager-cae`.
2. **Settings** → **Azure Files** (em alguns portais: **Storages**).
3. **Add**:
   - Name: `kcm-api-logs`
   - Storage account: a conta do passo 4
   - Storage account key: a chave atual
   - File share: `kcm-api-logs`
   - Access mode: **Read/Write**
4. Salve.

### 6.2 Volume e montagem

1. Container App `kinkconsentmanager-api` → **Volumes** → **Add**.
2. Volume name: `serilog-logs`
3. Volume type: **Azure file volume**
4. File share: `kcm-api-logs`
5. Salve a revisão se o portal pedir.
6. **Containers** → **Edit and deploy** → container `api` → **Volume mounts**:
   - Volume: `serilog-logs`
   - Mount path: `/app/logs`
7. Confirme que as variáveis do passo 2 continuam no container.
8. **Save** / **Create**. Espere a revisão **Running**.

### 6.3 Permissão de escrita

O processo roda como `kinkconsent`, não como root. No **Console**:

```bash
id
touch /app/logs/write-test && rm /app/logs/write-test
ls -la /app/logs
```

Se `touch` responder `Permission denied`, o share foi montado sem permissão para esse usuário. Anote `uid` e `gid` de `id` e, nas opções de montagem do volume, use `uid=<uid>,gid=<gid>,file_mode=0640,dir_mode=0750`. Salve e teste o `touch` de novo.

### 6.4 Ver o que foi gravado

No portal da Storage Account → **File shares** → `kcm-api-logs` → **Browse**. Os arquivos `KinkConsentManagerAPI_logsYYYYMMDD.txt` aparecem ali. Dá para abrir ou baixar o arquivo do dia.

No Container App, **Console**:

```bash
ls -la /app/logs
tail -n 200 /app/logs/KinkConsentManagerAPI_logsYYYYMMDD.txt
```

Troque `YYYYMMDD` pela data do arquivo.

---

## 7. Retenção: no máximo 3 dias

Três controles juntos. Um só não fecha o prazo.

| Controle | O que faz | Limite |
|---|---|---|
| `retainedFileTimeLimit` = `3.00:00:00` | O Serilog apaga arquivo com mais de 3 dias **enquanto a API está gravando** | 3 dias |
| Limpeza do share | Apaga no share qualquer arquivo com **Last modified** anterior a agora menos 3 dias | 3 dias |
| Soft delete / backup do share | Desligado, ou no máximo 1 dia | Não pode guardar cópia além de 3 dias |

O Azure Files **não** tem a mesma política de ciclo de vida do Blob para apagar arquivo por idade. Por isso a limpeza do share é obrigatória. Se a API dormir (mínimo de réplicas 0) ou a revisão parar, o Serilog não apaga o que já está no share.

### 7.1 Limpeza no portal, todo dia

1. Storage Account → **File shares** → `kcm-api-logs` → **Browse**.
2. Veja a coluna de data de cada arquivo.
3. Apague todo arquivo cuja data seja anterior a **hoje menos 3 dias**.
4. Esvazie a lixeira do share se o soft delete estiver ligado.
5. Confirme que restaram só arquivos dos últimos 3 dias.

Faça isso uma vez por dia enquanto o share existir. Arquivo do dia corrente e dos 2 dias anteriores pode ficar. O quarto dia sai.

### 7.2 Docker local

No host, o volume nomeado também respeita 3 dias. Liste e remova o que passou do prazo:

```bash
docker run --rm -v kinkconsentmanager-api-logs:/logs alpine sh -c "find /logs -type f -mtime +2 -print -delete"
```

`-mtime +2` apaga arquivo com mais de 3 dias. Rode no máximo a cada dia em que o volume local existir.

### 7.3 O que não fazer

- Não aumente `retainedFileTimeLimit` acima de `3.00:00:00`.
- Não copie o share para outro storage “para guardar histórico”.
- Não ligue snapshot ou backup do share com retenção maior que 3 dias.
- Não deixe o caminho `C:/home/...` no Container App. Esse caminho não é a pasta montada em `/app/logs`.

---

## 8. Conferência final

1. Variáveis do passo 2 estão no Container App, não só no App Service.
2. Volume `serilog-logs` montado em `/app/logs`.
3. `touch` no Console funciona.
4. Depois de chamar `/health`, o Browse do share mostra o arquivo do dia.
5. **Fluxo de log** continua mostrando o sink Console.
6. Nenhum arquivo do share tem mais de 3 dias.
7. Soft delete e backup não guardam log além de 3 dias.
