#!/usr/bin/env bash
# Resolve usuário/token do Docker Hub para o Container App.
# Ordem:
#   1. DOCKERHUB_USERNAME + DOCKERHUB_PASSWORD (opcional, override)
#   2. Sessão já autenticada no Docker (service connection / docker login)
# Não imprime o token.

set -euo pipefail

if [ -n "${DOCKERHUB_USERNAME:-}" ] && [ -n "${DOCKERHUB_PASSWORD:-}" ]; then
  export DOCKERHUB_USERNAME DOCKERHUB_PASSWORD
  return 0 2>/dev/null || exit 0
fi

CONFIG_DIR="${DOCKER_CONFIG:-${HOME}/.docker}"
CONFIG_FILE="${CONFIG_DIR}/config.json"
if [ ! -f "${CONFIG_FILE}" ]; then
  return 0 2>/dev/null || exit 0
fi

if ! command -v python3 >/dev/null 2>&1; then
  return 0 2>/dev/null || exit 0
fi

CREDS="$(python3 - "${CONFIG_FILE}" <<'PY'
import base64, json, sys
path = sys.argv[1]
with open(path, encoding="utf-8") as fh:
    cfg = json.load(fh)
auths = cfg.get("auths") or {}
keys = (
    "https://index.docker.io/v1/",
    "https://index.docker.io/v1",
    "index.docker.io",
    "docker.io",
    "https://registry-1.docker.io",
)
entry = None
for key in keys:
    if key in auths:
        entry = auths[key]
        break
if not entry:
    for key, value in auths.items():
        if "docker.io" in key:
            entry = value
            break
if not entry:
    sys.exit(0)
user = entry.get("username") or ""
password = entry.get("password") or ""
auth = entry.get("auth") or ""
if (not user or not password) and auth:
    decoded = base64.b64decode(auth).decode("utf-8")
    user, _, password = decoded.partition(":")
if user and password:
    sys.stdout.write(user + "\n" + password)
PY
)"

if [ -n "${CREDS}" ]; then
  DOCKERHUB_USERNAME="$(printf '%s' "${CREDS}" | sed -n '1p')"
  DOCKERHUB_PASSWORD="$(printf '%s' "${CREDS}" | sed -n '2p')"
  export DOCKERHUB_USERNAME DOCKERHUB_PASSWORD
fi
