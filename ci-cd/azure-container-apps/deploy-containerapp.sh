#!/usr/bin/env bash
# Cria ou atualiza o Azure Container App da API KinkConsentManager.
# Imagem padrão: Docker Hub (leonecr/kinkconsentmanager-api), já publicada pelo projeto.
# BUILD_AND_PUSH=false reutiliza a tag no Hub. ACR só se CONTAINER_IMAGE_SOURCE=acr.
#
# Uso:
#   cp ci-cd/azure-container-apps/env.containerapps.example .env.containerapps
#   set -a && source .env.containerapps && set +a
#   bash ci-cd/azure-container-apps/deploy-containerapp.sh

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"

AZURE_RESOURCE_GROUP="${AZURE_RESOURCE_GROUP:-kinkconsentmanagerrg}"
AZURE_LOCATION="${AZURE_LOCATION:-brazilsouth}"
AZURE_LOG_ANALYTICS_NAME="${AZURE_LOG_ANALYTICS_NAME:-kinkconsentmanager-law}"
AZURE_CONTAINERAPPS_ENVIRONMENT="${AZURE_CONTAINERAPPS_ENVIRONMENT:-kinkconsentmanager-cae}"
AZURE_CONTAINERAPP_NAME="${AZURE_CONTAINERAPP_NAME:-kinkconsentmanager-api}"
CONTAINER_IMAGE_SOURCE="${CONTAINER_IMAGE_SOURCE:-dockerhub}"
CONTAINER_IMAGE_REPOSITORY="${CONTAINER_IMAGE_REPOSITORY:-leonecr/kinkconsentmanager-api}"
CONTAINER_IMAGE_TAG="${CONTAINER_IMAGE_TAG:-latest}"
CREATE_ACR="${CREATE_ACR:-false}"
BUILD_AND_PUSH="${BUILD_AND_PUSH:-false}"
DOCKERHUB_SERVER="${DOCKERHUB_SERVER:-docker.io}"

# shellcheck source=resolve-dockerhub-creds.sh
source "${SCRIPT_DIR}/resolve-dockerhub-creds.sh"

if [ -n "${AZURE_SUBSCRIPTION_ID:-}" ]; then
  az account set --subscription "${AZURE_SUBSCRIPTION_ID}"
fi

az extension add --name containerapp --upgrade --only-show-errors >/dev/null
az provider register --namespace Microsoft.App --only-show-errors >/dev/null
az provider register --namespace Microsoft.OperationalInsights --only-show-errors >/dev/null
az provider register --namespace Microsoft.ContainerRegistry --only-show-errors >/dev/null

az group create --name "${AZURE_RESOURCE_GROUP}" --location "${AZURE_LOCATION}" --only-show-errors >/dev/null

ensure_acr() {
  if [ -z "${AZURE_CONTAINER_REGISTRY_NAME:-}" ]; then
    echo "AZURE_CONTAINER_REGISTRY_NAME é obrigatório para ACR." >&2
    exit 1
  fi
  if ! az acr show --name "${AZURE_CONTAINER_REGISTRY_NAME}" --resource-group "${AZURE_RESOURCE_GROUP}" >/dev/null 2>&1; then
    echo "[ACA] Criando ACR ${AZURE_CONTAINER_REGISTRY_NAME}..."
    az acr create \
      --name "${AZURE_CONTAINER_REGISTRY_NAME}" \
      --resource-group "${AZURE_RESOURCE_GROUP}" \
      --sku Basic \
      --admin-enabled false \
      --only-show-errors >/dev/null
  fi
}

if [ "${CREATE_ACR}" = "true" ] || [ "${CONTAINER_IMAGE_SOURCE}" = "acr" ]; then
  ensure_acr
fi

if [ "${CONTAINER_IMAGE_SOURCE}" = "acr" ]; then
  ACR_LOGIN_SERVER="$(az acr show --name "${AZURE_CONTAINER_REGISTRY_NAME}" --query loginServer -o tsv)"
  IMAGE_REF="${ACR_LOGIN_SERVER}/kinkconsentmanager-api:${CONTAINER_IMAGE_TAG}"
  echo "[ACA] Build da imagem no ACR: ${IMAGE_REF}"
  az acr build \
    --registry "${AZURE_CONTAINER_REGISTRY_NAME}" \
    --image "kinkconsentmanager-api:${CONTAINER_IMAGE_TAG}" \
    --file "${REPO_ROOT}/backend/APIs/KinkConsentManager.API/Dockerfile" \
    "${REPO_ROOT}/backend"
else
  IMAGE_REF="${CONTAINER_IMAGE_REPOSITORY}:${CONTAINER_IMAGE_TAG}"
  if [ "${BUILD_AND_PUSH}" = "true" ]; then
    if ! command -v docker >/dev/null 2>&1; then
      echo "[ACA] Docker não encontrado. Publique ${IMAGE_REF} no Docker Hub ou defina BUILD_AND_PUSH=false." >&2
      exit 1
    fi
    echo "[ACA] Build e push Docker Hub: ${IMAGE_REF}"
    docker build \
      -f "${REPO_ROOT}/backend/APIs/KinkConsentManager.API/Dockerfile" \
      -t "${IMAGE_REF}" \
      -t "${CONTAINER_IMAGE_REPOSITORY}:latest" \
      "${REPO_ROOT}/backend"
    docker push "${IMAGE_REF}"
    if [ "${CONTAINER_IMAGE_TAG}" != "latest" ]; then
      docker push "${CONTAINER_IMAGE_REPOSITORY}:latest"
    fi
  else
    echo "[ACA] Usando imagem já publicada no Docker Hub: ${IMAGE_REF}"
  fi
fi

if ! az monitor log-analytics workspace show \
  --resource-group "${AZURE_RESOURCE_GROUP}" \
  --workspace-name "${AZURE_LOG_ANALYTICS_NAME}" >/dev/null 2>&1; then
  echo "[ACA] Criando Log Analytics ${AZURE_LOG_ANALYTICS_NAME}..."
  az monitor log-analytics workspace create \
    --resource-group "${AZURE_RESOURCE_GROUP}" \
    --workspace-name "${AZURE_LOG_ANALYTICS_NAME}" \
    --location "${AZURE_LOCATION}" \
    --only-show-errors >/dev/null
fi

LAW_ID="$(az monitor log-analytics workspace show \
  --resource-group "${AZURE_RESOURCE_GROUP}" \
  --workspace-name "${AZURE_LOG_ANALYTICS_NAME}" \
  --query customerId -o tsv)"
LAW_KEY="$(az monitor log-analytics workspace get-shared-keys \
  --resource-group "${AZURE_RESOURCE_GROUP}" \
  --workspace-name "${AZURE_LOG_ANALYTICS_NAME}" \
  --query primarySharedKey -o tsv)"

if ! az containerapp env show \
  --name "${AZURE_CONTAINERAPPS_ENVIRONMENT}" \
  --resource-group "${AZURE_RESOURCE_GROUP}" >/dev/null 2>&1; then
  echo "[ACA] Criando ambiente ${AZURE_CONTAINERAPPS_ENVIRONMENT}..."
  az containerapp env create \
    --name "${AZURE_CONTAINERAPPS_ENVIRONMENT}" \
    --resource-group "${AZURE_RESOURCE_GROUP}" \
    --location "${AZURE_LOCATION}" \
    --logs-workspace-id "${LAW_ID}" \
    --logs-workspace-key "${LAW_KEY}" \
    --only-show-errors >/dev/null
fi

SECRET_ARGS=()
ENV_ARGS=(
  "ASPNETCORE_ENVIRONMENT=Production"
  "ASPNETCORE_URLS=http://+:8080"
  "DataProtection__KeysPath=/app/data-protection-keys"
  "DatabaseProvider=PostgreSQL"
  "Database__SkipInitialization=true"
)

append_secret() {
  local env_name="$1"
  local secret_name="$2"
  local value="${!env_name:-}"
  if [ -n "${value}" ]; then
    SECRET_ARGS+=("${secret_name}=${value}")
    ENV_ARGS+=("${env_name}=secretref:${secret_name}")
  fi
}

append_secret "ConnectionStrings__DefaultConnection" "db-connection"
append_secret "TokenConfigurations__Secret" "jwt-secret"
append_secret "KcmCrypto__Pepper__Keys__1" "kcm-pepper-1"
append_secret "KcmCrypto__Kek__Keys__1" "kcm-kek-1"
append_secret "APPLICATIONINSIGHTS_CONNECTION_STRING" "appinsights"

if [ -n "${DOCKERHUB_PASSWORD:-}" ]; then
  SECRET_ARGS+=("dockerhub-password=${DOCKERHUB_PASSWORD}")
fi

if [ -n "${Cors__AllowedOrigins__0:-}" ]; then
  ENV_ARGS+=("Cors__AllowedOrigins__0=${Cors__AllowedOrigins__0}")
fi
if [ -n "${Cors__AllowedOrigins__1:-}" ]; then
  ENV_ARGS+=("Cors__AllowedOrigins__1=${Cors__AllowedOrigins__1}")
fi
if [ -n "${ApplicationUrls__FrontendPublicBaseUrl:-}" ]; then
  ENV_ARGS+=("ApplicationUrls__FrontendPublicBaseUrl=${ApplicationUrls__FrontendPublicBaseUrl}")
fi
if [ -n "${ForwardedHeaders__KnownNetworks__0:-}" ]; then
  ENV_ARGS+=("ForwardedHeaders__KnownNetworks__0=${ForwardedHeaders__KnownNetworks__0}")
fi

# Formulário público de contato (/api/v1/contact). Guarda em memória: válido para 1 réplica.
append_secret "ContactSupport__RecipientEmail" "contact-recipient-email"
if [ -n "${ContactSupport__TemplateKey:-}" ]; then
  ENV_ARGS+=("ContactSupport__TemplateKey=${ContactSupport__TemplateKey}")
fi
if [ -n "${ContactSupport__EmailCultureCode:-}" ]; then
  ENV_ARGS+=("ContactSupport__EmailCultureCode=${ContactSupport__EmailCultureCode}")
fi
if [ -n "${ContactSupport__OriginHourlyLimit:-}" ]; then
  ENV_ARGS+=("ContactSupport__OriginHourlyLimit=${ContactSupport__OriginHourlyLimit}")
fi
if [ -n "${ContactSupport__GlobalHourlyLimit:-}" ]; then
  ENV_ARGS+=("ContactSupport__GlobalHourlyLimit=${ContactSupport__GlobalHourlyLimit}")
fi
# Sempre enviado (padrão false) para sobrescrever um valor antigo no Container App.
ENV_ARGS+=("ContactSupport__Images__Enabled=${ContactSupport__Images__Enabled:-false}")

REGISTRY_CREATE_ARGS=()
if [ "${CONTAINER_IMAGE_SOURCE}" = "acr" ]; then
  REGISTRY_CREATE_ARGS+=(--registry-server "${ACR_LOGIN_SERVER}" --registry-identity system)
elif [ -n "${DOCKERHUB_USERNAME:-}" ] && [ -n "${DOCKERHUB_PASSWORD:-}" ]; then
  REGISTRY_CREATE_ARGS+=(
    --registry-server "${DOCKERHUB_SERVER}"
    --registry-username "${DOCKERHUB_USERNAME}"
    --registry-password "${DOCKERHUB_PASSWORD}"
  )
fi

if az containerapp show --name "${AZURE_CONTAINERAPP_NAME}" --resource-group "${AZURE_RESOURCE_GROUP}" >/dev/null 2>&1; then
  echo "[ACA] Atualizando ${AZURE_CONTAINERAPP_NAME} → ${IMAGE_REF}"
  if [ "${#SECRET_ARGS[@]}" -gt 0 ]; then
    az containerapp secret set \
      --name "${AZURE_CONTAINERAPP_NAME}" \
      --resource-group "${AZURE_RESOURCE_GROUP}" \
      --secrets "${SECRET_ARGS[@]}" \
      --only-show-errors >/dev/null
  fi
  if [ "${CONTAINER_IMAGE_SOURCE}" = "acr" ]; then
    az containerapp registry set \
      --name "${AZURE_CONTAINERAPP_NAME}" \
      --resource-group "${AZURE_RESOURCE_GROUP}" \
      --server "${ACR_LOGIN_SERVER}" \
      --identity system \
      --only-show-errors >/dev/null
  elif [ -n "${DOCKERHUB_USERNAME:-}" ] && [ -n "${DOCKERHUB_PASSWORD:-}" ]; then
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
    --image "${IMAGE_REF}" \
    --set-env-vars "${ENV_ARGS[@]}" \
    --only-show-errors >/dev/null
else
  echo "[ACA] Criando ${AZURE_CONTAINERAPP_NAME} → ${IMAGE_REF}"
  CREATE_ARGS=(
    --name "${AZURE_CONTAINERAPP_NAME}"
    --resource-group "${AZURE_RESOURCE_GROUP}"
    --environment "${AZURE_CONTAINERAPPS_ENVIRONMENT}"
    --image "${IMAGE_REF}"
    --target-port 8080
    --ingress external
    --transport http
    --cpu 0.5
    --memory 1.0Gi
    --min-replicas 1
    --max-replicas 1
    --system-assigned
    --env-vars "${ENV_ARGS[@]}"
  )
  CREATE_ARGS+=("${REGISTRY_CREATE_ARGS[@]}")
  if [ "${#SECRET_ARGS[@]}" -gt 0 ]; then
    CREATE_ARGS+=(--secrets "${SECRET_ARGS[@]}")
  fi
  az containerapp create "${CREATE_ARGS[@]}" --only-show-errors >/dev/null
fi

if [ "${CONTAINER_IMAGE_SOURCE}" = "acr" ] || [ "${CREATE_ACR}" = "true" ]; then
  PRINCIPAL_ID="$(az containerapp show \
    --name "${AZURE_CONTAINERAPP_NAME}" \
    --resource-group "${AZURE_RESOURCE_GROUP}" \
    --query identity.principalId -o tsv)"
  if [ -n "${AZURE_CONTAINER_REGISTRY_NAME:-}" ] && [ -n "${PRINCIPAL_ID}" ]; then
    ACR_ID="$(az acr show --name "${AZURE_CONTAINER_REGISTRY_NAME}" --query id -o tsv)"
    az role assignment create \
      --assignee "${PRINCIPAL_ID}" \
      --role AcrPull \
      --scope "${ACR_ID}" \
      --only-show-errors >/dev/null || true
  fi
fi

FQDN="$(az containerapp show \
  --name "${AZURE_CONTAINERAPP_NAME}" \
  --resource-group "${AZURE_RESOURCE_GROUP}" \
  --query properties.configuration.ingress.fqdn -o tsv)"

echo "[ACA] FQDN: https://${FQDN}"
echo "[ACA] Health: https://${FQDN}/health"
curl -fsS --retry 8 --retry-delay 10 "https://${FQDN}/health" || {
  echo "[ACA] Smoke /health ainda não respondeu; confira logs, secrets e pull da imagem." >&2
  exit 1
}
echo
echo "[ACA] Pronto. Fonte da imagem: ${CONTAINER_IMAGE_SOURCE}. ACR preparado se CREATE_ACR=true ou SOURCE=acr."
