<#
.SYNOPSIS
    Limpa com segurança arquivos antigos em C:\home (SitePackages antigos, LogFiles antigos e histórico de deployments)
    de todos os Azure App Services Windows de um Resource Group via Kudu REST API.

.DESCRIPTION
    Preserva o pacote ativo listado em C:\home\data\SitePackages\packagename.txt, o deployment ativo
    (mais os N últimos), a pasta C:\home\site\wwwroot e C:\home\data-protection-keys.

.PARAMETER ResourceGroup
    Nome do Resource Group no Azure (padrão: kinkconsentmanagerrg).

.PARAMETER LogRetentionDays
    Quantidade de dias de logs a manter em C:\home\LogFiles (padrão: 3).

.PARAMETER KeepDeployments
    Quantidade de históricos antigos de deploy a manter em C:\home\site\deployments além do ativo (padrão: 2).

.PARAMETER DryRun
    Quando informado, apenas exibe o uso de espaço por pasta em cada App Service sem apagar nenhum arquivo.

.EXAMPLE
    .\cleanup-appservice-home.ps1 -ResourceGroup "kinkconsentmanagerrg" -DryRun

.EXAMPLE
    .\cleanup-appservice-home.ps1 -ResourceGroup "kinkconsentmanagerrg" -LogRetentionDays 3 -KeepDeployments 2
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $false)]
    [string]$ResourceGroup = "kinkconsentmanagerrg",

    [Parameter(Mandatory = $false)]
    [ValidateRange(0, 365)]
    [int]$LogRetentionDays = 3,

    [Parameter(Mandatory = $false)]
    [ValidateRange(0, 50)]
    [int]$KeepDeployments = 2,

    [Parameter(Mandatory = $false)]
    [switch]$DryRun
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

Write-Host "Verificando sessão do Azure CLI..." -ForegroundColor Cyan
$token = az account get-access-token --query accessToken -o tsv
if ([string]::IsNullOrWhiteSpace($token)) {
    throw "Não foi possível obter token do Azure CLI. Execute 'az login' antes de rodar este script."
}

$headers = @{
    Authorization  = "Bearer $token"
    "Content-Type" = "application/json"
}

$appsJson = az webapp list --resource-group $ResourceGroup --query "[].{name:name, kind:kind, state:state, scmHost:enabledHostNames[?contains(@, '.scm.')] | [0]}" -o json
$apps = $appsJson | ConvertFrom-Json

if (-not $apps -or $apps.Count -eq 0) {
    Write-Warning "Nenhum App Service encontrado no Resource Group '$ResourceGroup'."
    exit 0
}

$inspectScript = 'powershell -NoProfile -Command "Get-ChildItem C:\home -Directory -ErrorAction SilentlyContinue | ForEach-Object { $mb = [math]::Round(((Get-ChildItem $_.FullName -Recurse -Force -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum / 1MB), 2); Write-Output (\"{0}: {1} MB\" -f $_.Name, $mb) }"'

$cleanupScript = @"
powershell -NoProfile -Command "
`$activePkg = (Get-Content C:\home\data\SitePackages\packagename.txt -ErrorAction SilentlyContinue | Out-String).Trim();
`$oldZips = @(Get-ChildItem C:\home\data\SitePackages\*.zip -ErrorAction SilentlyContinue | Where-Object { `$_.Name -ne `$activePkg });
`$oldZips | Remove-Item -Force -ErrorAction SilentlyContinue;

`$oldLogs = @(Get-ChildItem C:\home\LogFiles -Recurse -File -ErrorAction SilentlyContinue | Where-Object { `$_.LastWriteTime -lt (Get-Date).AddDays(-$LogRetentionDays) });
`$oldLogs | Remove-Item -Force -ErrorAction SilentlyContinue;

`$activeDep = (Get-Content C:\home\site\deployments\active -ErrorAction SilentlyContinue | Out-String).Trim();
`$oldDeps = @(Get-ChildItem C:\home\site\deployments -Directory -ErrorAction SilentlyContinue | Where-Object { `$_.Name -ne `$activeDep } | Sort-Object LastWriteTime -Descending | Select-Object -Skip $KeepDeployments);
`$oldDeps | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue;

Write-Output ('Removidos -> SitePackages(.zip): ' + `$oldZips.Count + ' | LogFiles: ' + `$oldLogs.Count + ' | Deployments: ' + `$oldDeps.Count)
"
"@

foreach ($app in $apps) {
    $name = $app.name
    $kind = [string]$app.kind
    $state = [string]$app.state

    if ($kind -match "linux") {
        Write-Host "[-] Ignorando $name (App Service Linux — script voltado para Windows C:\home)." -ForegroundColor Yellow
        continue
    }

    if ($state -ne "Running") {
        Write-Host "[-] Ignorando $name (estado atual: $state)." -ForegroundColor Yellow
        continue
    }

    $scmHost = if ([string]::IsNullOrWhiteSpace($app.scmHost)) { "$name.scm.azurewebsites.net" } else { $app.scmHost }
    $kuduUrl = "https://$scmHost/api/command"

    Write-Host "`n============================================================" -ForegroundColor DarkGray
    Write-Host ">>> App Service: $name ($scmHost)" -ForegroundColor Cyan

    try {
        $beforeBody = @{ command = $inspectScript; dir = "C:\home" } | ConvertTo-Json
        $beforeResp = Invoke-RestMethod -Method Post -Uri $kuduUrl -Headers $headers -Body $beforeBody -TimeoutSec 60
        Write-Host "  Uso ANTES:" -ForegroundColor Gray
        $beforeResp.Output.Trim() -split "`n" | ForEach-Object { Write-Host "    $_" -ForegroundColor Gray }

        if ($DryRun) {
            Write-Host "  [DryRun] Nenhum arquivo foi removido." -ForegroundColor Yellow
            continue
        }

        $cleanBody = @{ command = $cleanupScript; dir = "C:\home" } | ConvertTo-Json
        $cleanResp = Invoke-RestMethod -Method Post -Uri $kuduUrl -Headers $headers -Body $cleanBody -TimeoutSec 120
        Write-Host "  Limpeza: $($cleanResp.Output.Trim())" -ForegroundColor Green

        $afterResp = Invoke-RestMethod -Method Post -Uri $kuduUrl -Headers $headers -Body $beforeBody -TimeoutSec 60
        Write-Host "  Uso DEPOIS:" -ForegroundColor Green
        $afterResp.Output.Trim() -split "`n" | ForEach-Object { Write-Host "    $_" -ForegroundColor Green }
    }
    catch {
        Write-Warning "  Falha ao acessar Kudu de ${name}: $_"
    }
}

Write-Host "`nConcluído! Para conferir o espaço total livre do App Service Plan, acesse https://<app>.scm.azurewebsites.net/Env.cshtml." -ForegroundColor Cyan
