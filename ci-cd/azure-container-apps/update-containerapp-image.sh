#!/usr/bin/env bash
# Atualiza só a imagem de um Container App já existente (uso em pipeline).
# Variáveis obrigatórias:
#   AZURE_RESOURCE_GROUP
#   AZURE_CONTAINERAPP_NAME
#   CONTAINER_IMAGE   (ex.: leonecr/kinkconsentmanager-api:123
#                      ou meuacr.azurecr.io/kinkconsentmanager-api:123)
# Docker Hub:
#   padrão = credenciais já autenticadas no Docker (service connection / docker login)
#   opcional = DOCKERHUB_USERNAME / DOCKERHUB_PASSWORD
#   DOCKERHUB_SERVER (padrão docker.io)
# Opcional:
#   AZURE_CONTAINERAPP_URL
#   ENABLE_BACKEND_POST_DEPLOY_SMOKE_TEST=true

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

: "${AZURE_RESOURCE_GROUP:?}"
: "${AZURE_CONTAINERAPP_NAME:?}"
: "${CONTAINER_IMAGE:?}"

DOCKERHUB_SERVER="${DOCKERHUB_SERVER:-docker.io}"

# shellcheck source=resolve-dockerhub-creds.sh
source "${SCRIPT_DIR}/resolve-dockerhub-creds.sh"

az extension add --name containerapp --upgrade --only-show-errors >/dev/null

if [ -n "${DOCKERHUB_USERNAME:-}" ] && [ -n "${DOCKERHUB_PASSWORD:-}" ]; then
  az containerapp registry set \
    --name "${AZURE_CONTAINERAPP_NAME}" \
    --resource-group "${AZURE_RESOURCE_GROUP}" \
    --server "${DOCKERHUB_SERVER}" \
    --username "${DOCKERHUB_USERNAME}" \
    --password "${DOCKERHUB_PASSWORD}" \
    --only-show-errors >/dev/null
fi

az containerapp update \
  --name "${AZURE_CONTAINERAPP_NAME}" \
  --resource-group "${AZURE_RESOURCE_GROUP}" \
  --image "${CONTAINER_IMAGE}" \
  --only-show-errors >/dev/null

FQDN="$(az containerapp show \
  --name "${AZURE_CONTAINERAPP_NAME}" \
  --resource-group "${AZURE_RESOURCE_GROUP}" \
  --query properties.configuration.ingress.fqdn -o tsv)"

URL="${AZURE_CONTAINERAPP_URL:-https://${FQDN}}"
echo "[ACA] Revisão atualizada para ${CONTAINER_IMAGE}. URL: ${URL}"

if [ "${ENABLE_BACKEND_POST_DEPLOY_SMOKE_TEST:-false}" = "true" ]; then
  curl -fsS --retry 8 --retry-delay 10 "${URL%/}/health"
  echo
fi
