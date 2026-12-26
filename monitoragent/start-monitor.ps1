# Sobe o monitor 3D de agentes em um servidor HTTP local e abre o navegador.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

$node = Get-Command node -ErrorAction SilentlyContinue
if ($node) {
  Write-Host "Iniciando o monitor com Node.js..."
  & node (Join-Path $root "server.mjs")
  exit $LASTEXITCODE
}

$python = Get-Command python -ErrorAction SilentlyContinue
if (-not $python) { $python = Get-Command py -ErrorAction SilentlyContinue }
if ($python) {
  $port = 8787
  $url = "http://localhost:$port/"
  Write-Host "Node.js nao encontrado. Iniciando com Python em $url"
  Start-Process $url
  & $python.Source -m http.server $port --bind 127.0.0.1
  exit $LASTEXITCODE
}

Write-Host "Nao encontrei Node.js nem Python. Instale um deles ou abra index.html e use Carregar JSON local."
exit 1
