# Cria ou atualiza o Azure Container App da API.
# Imagem padrão: Docker Hub. BUILD_AND_PUSH=false reutiliza a tag já publicada.
#
# Uso:
#   Copy-Item ci-cd\azure-container-apps\env.containerapps.example .env.containerapps
#   Get-Content .env.containerapps | ForEach-Object { ... }
#   .\ci-cd\azure-container-apps\deploy-containerapp.ps1

$ErrorActionPreference = 'Stop'

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$ResourceGroup = if ($env:AZURE_RESOURCE_GROUP) { $env:AZURE_RESOURCE_GROUP } else { 'kinkconsentmanagerrg' }
$Location = if ($env:AZURE_LOCATION) { $env:AZURE_LOCATION } else { 'brazilsouth' }
$LawName = if ($env:AZURE_LOG_ANALYTICS_NAME) { $env:AZURE_LOG_ANALYTICS_NAME } else { 'kinkconsentmanager-law' }
$EnvName = if ($env:AZURE_CONTAINERAPPS_ENVIRONMENT) { $env:AZURE_CONTAINERAPPS_ENVIRONMENT } else { 'kinkconsentmanager-cae' }
$AppName = if ($env:AZURE_CONTAINERAPP_NAME) { $env:AZURE_CONTAINERAPP_NAME } else { 'kinkconsentmanager-api' }
$ImageSource = if ($env:CONTAINER_IMAGE_SOURCE) { $env:CONTAINER_IMAGE_SOURCE } else { 'dockerhub' }
$ImageRepo = if ($env:CONTAINER_IMAGE_REPOSITORY) { $env:CONTAINER_IMAGE_REPOSITORY } else { 'leonecr/kinkconsentmanager-api' }
$ImageTag = if ($env:CONTAINER_IMAGE_TAG) { $env:CONTAINER_IMAGE_TAG } else { 'latest' }
$CreateAcr = if ($env:CREATE_ACR) { $env:CREATE_ACR } else { 'false' }
$BuildAndPush = if ($env:BUILD_AND_PUSH) { $env:BUILD_AND_PUSH } else { 'false' }
$DockerHubServer = if ($env:DOCKERHUB_SERVER) { $env:DOCKERHUB_SERVER } else { 'docker.io' }
$AcrName = $env:AZURE_CONTAINER_REGISTRY_NAME

function Resolve-DockerHubCreds {
  if ($env:DOCKERHUB_USERNAME -and $env:DOCKERHUB_PASSWORD) { return }
  $configDir = if ($env:DOCKER_CONFIG) { $env:DOCKER_CONFIG } else { Join-Path $env:USERPROFILE '.docker' }
  $configFile = Join-Path $configDir 'config.json'
  if (-not (Test-Path $configFile)) { return }
  $cfg = Get-Content $configFile -Raw | ConvertFrom-Json
  $auths = $cfg.auths
  if (-not $auths) { return }
  $entry = $null
  foreach ($key in @('https://index.docker.io/v1/', 'https://index.docker.io/v1', 'index.docker.io', 'docker.io', 'https://registry-1.docker.io')) {
    if ($auths.PSObject.Properties.Name -contains $key) { $entry = $auths.$key; break }
  }
  if (-not $entry) {
    foreach ($prop in $auths.PSObject.Properties) {
      if ($prop.Name -like '*docker.io*') { $entry = $prop.Value; break }
    }
  }
  if (-not $entry) { return }
  $user = [string]$entry.username
  $password = [string]$entry.password
  if ((-not $user -or -not $password) -and $entry.auth) {
    $decoded = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String([string]$entry.auth))
    $parts = $decoded.Split(':', 2)
    if ($parts.Count -eq 2) { $user = $parts[0]; $password = $parts[1] }
  }
  if ($user -and $password) {
    $env:DOCKERHUB_USERNAME = $user
    $env:DOCKERHUB_PASSWORD = $password
  }
}

Resolve-DockerHubCreds

if ($env:AZURE_SUBSCRIPTION_ID) {
  az account set --subscription $env:AZURE_SUBSCRIPTION_ID | Out-Null
}

az extension add --name containerapp --upgrade --only-show-errors | Out-Null
az provider register --namespace Microsoft.App --only-show-errors | Out-Null
az provider register --namespace Microsoft.OperationalInsights --only-show-errors | Out-Null
az provider register --namespace Microsoft.ContainerRegistry --only-show-errors | Out-Null
az group create --name $ResourceGroup --location $Location --only-show-errors | Out-Null

function Ensure-Acr {
  if ([string]::IsNullOrWhiteSpace($AcrName)) { throw 'Defina AZURE_CONTAINER_REGISTRY_NAME para ACR.' }
  $acrExists = az acr show --name $AcrName --resource-group $ResourceGroup --query name -o tsv 2>$null
  if (-not $acrExists) {
    Write-Host "[ACA] Criando ACR $AcrName..."
    az acr create --name $AcrName --resource-group $ResourceGroup --sku Basic --admin-enabled false --only-show-errors | Out-Null
  }
}

if ($CreateAcr -eq 'true' -or $ImageSource -eq 'acr') {
  Ensure-Acr
}

$AcrLogin = $null
if ($ImageSource -eq 'acr') {
  $AcrLogin = az acr show --name $AcrName --query loginServer -o tsv
  $ImageRef = "$AcrLogin/kinkconsentmanager-api:$ImageTag"
  $Dockerfile = Join-Path $RepoRoot 'backend\APIs\KinkConsentManager.API\Dockerfile'
  $BackendDir = Join-Path $RepoRoot 'backend'
  Write-Host "[ACA] Build da imagem no ACR: $ImageRef"
  az acr build --registry $AcrName --image "kinkconsentmanager-api:$ImageTag" --file $Dockerfile $BackendDir
}
else {
  $ImageRef = "${ImageRepo}:$ImageTag"
  if ($BuildAndPush -eq 'true') {
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
      throw "Docker não encontrado. Publique $ImageRef no Docker Hub ou defina BUILD_AND_PUSH=false."
    }
    Write-Host "[ACA] Build e push Docker Hub: $ImageRef"
    $Dockerfile = Join-Path $RepoRoot 'backend\APIs\KinkConsentManager.API\Dockerfile'
    $BackendDir = Join-Path $RepoRoot 'backend'
    docker build -f $Dockerfile -t $ImageRef -t "${ImageRepo}:latest" $BackendDir
    docker push $ImageRef
    if ($ImageTag -ne 'latest') { docker push "${ImageRepo}:latest" }
  }
  else {
    Write-Host "[ACA] Usando imagem já publicada no Docker Hub: $ImageRef"
  }
}

$lawExists = az monitor log-analytics workspace show --resource-group $ResourceGroup --workspace-name $LawName --query name -o tsv 2>$null
if (-not $lawExists) {
  Write-Host "[ACA] Criando Log Analytics $LawName..."
  az monitor log-analytics workspace create --resource-group $ResourceGroup --workspace-name $LawName --location $Location --only-show-errors | Out-Null
}

$LawId = az monitor log-analytics workspace show --resource-group $ResourceGroup --workspace-name $LawName --query customerId -o tsv
$LawKey = az monitor log-analytics workspace get-shared-keys --resource-group $ResourceGroup --workspace-name $LawName --query primarySharedKey -o tsv

$caeExists = az containerapp env show --name $EnvName --resource-group $ResourceGroup --query name -o tsv 2>$null
if (-not $caeExists) {
  Write-Host "[ACA] Criando ambiente $EnvName..."
  az containerapp env create --name $EnvName --resource-group $ResourceGroup --location $Location --logs-workspace-id $LawId --logs-workspace-key $LawKey --only-show-errors | Out-Null
}

$secretArgs = New-Object System.Collections.Generic.List[string]
$envArgs = New-Object System.Collections.Generic.List[string]
@(
  'ASPNETCORE_ENVIRONMENT=Production',
  'ASPNETCORE_URLS=http://+:8080',
  'DataProtection__KeysPath=/app/data-protection-keys',
  'DatabaseProvider=PostgreSQL',
  'Database__SkipInitialization=true'
) | ForEach-Object { $envArgs.Add($_) }

function Add-SecretEnv([string]$EnvNameKey, [string]$SecretName) {
  $value = [Environment]::GetEnvironmentVariable($EnvNameKey)
  if (-not [string]::IsNullOrWhiteSpace($value)) {
    $secretArgs.Add("$SecretName=$value")
    $envArgs.Add("${EnvNameKey}=secretref:$SecretName")
  }
}

Add-SecretEnv 'ConnectionStrings__DefaultConnection' 'db-connection'
Add-SecretEnv 'TokenConfigurations__Secret' 'jwt-secret'
Add-SecretEnv 'KcmCrypto__Pepper__Keys__1' 'kcm-pepper-1'
Add-SecretEnv 'KcmCrypto__Kek__Keys__1' 'kcm-kek-1'
Add-SecretEnv 'APPLICATIONINSIGHTS_CONNECTION_STRING' 'appinsights'

if ($env:DOCKERHUB_PASSWORD) { $secretArgs.Add("dockerhub-password=$($env:DOCKERHUB_PASSWORD)") }
if ($env:Cors__AllowedOrigins__0) { $envArgs.Add("Cors__AllowedOrigins__0=$($env:Cors__AllowedOrigins__0)") }
if ($env:Cors__AllowedOrigins__1) { $envArgs.Add("Cors__AllowedOrigins__1=$($env:Cors__AllowedOrigins__1)") }
if ($env:ApplicationUrls__FrontendPublicBaseUrl) { $envArgs.Add("ApplicationUrls__FrontendPublicBaseUrl=$($env:ApplicationUrls__FrontendPublicBaseUrl)") }
if ($env:ForwardedHeaders__KnownNetworks__0) { $envArgs.Add("ForwardedHeaders__KnownNetworks__0=$($env:ForwardedHeaders__KnownNetworks__0)") }

# Formulário público de contato (/api/v1/contact). Guarda em memória: válido para 1 réplica.
Add-SecretEnv 'ContactSupport__RecipientEmail' 'contact-recipient-email'
if ($env:ContactSupport__TemplateKey) { $envArgs.Add("ContactSupport__TemplateKey=$($env:ContactSupport__TemplateKey)") }
if ($env:ContactSupport__EmailCultureCode) { $envArgs.Add("ContactSupport__EmailCultureCode=$($env:ContactSupport__EmailCultureCode)") }
if ($env:ContactSupport__OriginHourlyLimit) { $envArgs.Add("ContactSupport__OriginHourlyLimit=$($env:ContactSupport__OriginHourlyLimit)") }
if ($env:ContactSupport__GlobalHourlyLimit) { $envArgs.Add("ContactSupport__GlobalHourlyLimit=$($env:ContactSupport__GlobalHourlyLimit)") }
# Sempre enviado (padrão false) para sobrescrever um valor antigo no Container App.
$contactImagesEnabled = if ($env:ContactSupport__Images__Enabled) { $env:ContactSupport__Images__Enabled } else { 'false' }
$envArgs.Add("ContactSupport__Images__Enabled=$contactImagesEnabled")

$appExists = az containerapp show --name $AppName --resource-group $ResourceGroup --query name -o tsv 2>$null
if ($appExists) {
  Write-Host "[ACA] Atualizando $AppName -> $ImageRef"
  if ($secretArgs.Count -gt 0) {
    az containerapp secret set --name $AppName --resource-group $ResourceGroup --secrets @($secretArgs) --only-show-errors | Out-Null
  }
  if ($ImageSource -eq 'acr') {
    az containerapp registry set --name $AppName --resource-group $ResourceGroup --server $AcrLogin --identity system --only-show-errors | Out-Null
  }
  elseif ($env:DOCKERHUB_USERNAME -and $env:DOCKERHUB_PASSWORD) {
    az containerapp registry set --name $AppName --resource-group $ResourceGroup --server $DockerHubServer --username $env:DOCKERHUB_USERNAME --password $env:DOCKERHUB_PASSWORD --only-show-errors | Out-Null
  }
  az containerapp update --name $AppName --resource-group $ResourceGroup --image $ImageRef --set-env-vars @($envArgs) --only-show-errors | Out-Null
}
else {
  Write-Host "[ACA] Criando $AppName -> $ImageRef"
  $create = @(
    'containerapp', 'create',
    '--name', $AppName,
    '--resource-group', $ResourceGroup,
    '--environment', $EnvName,
    '--image', $ImageRef,
    '--target-port', '8080',
    '--ingress', 'external',
    '--transport', 'http',
    '--cpu', '0.5',
    '--memory', '1.0Gi',
    '--min-replicas', '1',
    '--max-replicas', '1',
    '--system-assigned',
    '--env-vars'
  ) + @($envArgs)
  if ($ImageSource -eq 'acr') {
    $create += @('--registry-server', $AcrLogin, '--registry-identity', 'system')
  }
  elseif ($env:DOCKERHUB_USERNAME -and $env:DOCKERHUB_PASSWORD) {
    $create += @('--registry-server', $DockerHubServer, '--registry-username', $env:DOCKERHUB_USERNAME, '--registry-password', $env:DOCKERHUB_PASSWORD)
  }
  if ($secretArgs.Count -gt 0) {
    $create += @('--secrets') + @($secretArgs)
  }
  az @create --only-show-errors | Out-Null
}

if (($ImageSource -eq 'acr' -or $CreateAcr -eq 'true') -and $AcrName) {
  $PrincipalId = az containerapp show --name $AppName --resource-group $ResourceGroup --query identity.principalId -o tsv
  $AcrId = az acr show --name $AcrName --query id -o tsv
  az role assignment create --assignee $PrincipalId --role AcrPull --scope $AcrId --only-show-errors 2>$null | Out-Null
}

$Fqdn = az containerapp show --name $AppName --resource-group $ResourceGroup --query properties.configuration.ingress.fqdn -o tsv
Write-Host "[ACA] FQDN: https://$Fqdn"
Write-Host "[ACA] Health: https://$Fqdn/health"

$ok = $false
for ($i = 0; $i -lt 8; $i++) {
  try {
    Invoke-WebRequest -Uri "https://$Fqdn/health" -UseBasicParsing | Out-Null
    $ok = $true
    break
  }
  catch {
    Start-Sleep -Seconds 10
  }
}
if (-not $ok) {
  throw 'Smoke /health ainda não respondeu; confira logs, secrets e pull da imagem.'
}

Write-Host "[ACA] Pronto. Fonte da imagem: $ImageSource."
