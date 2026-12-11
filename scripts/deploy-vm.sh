#!/usr/bin/env bash
set -Eeuo pipefail

ACR_NAME="__ACR_NAME__"
ACR_LOGIN_SERVER="__ACR_LOGIN_SERVER__"
IDENTITY_CLIENT_ID="__IDENTITY_CLIENT_ID__"
IMAGE_TAG="__IMAGE_TAG__"
IMAGE="${ACR_LOGIN_SERVER}/ai-foundry-frontend:${IMAGE_TAG}"
CONTAINER_NAME="ai-foundry-frontend"

if ! command -v docker >/dev/null 2>&1 || ! command -v az >/dev/null 2>&1; then
  echo "Docker and Azure CLI must be installed on the VM. Deploy the backend first." >&2
  exit 1
fi

az login --identity --client-id "$IDENTITY_CLIENT_ID" --allow-no-subscriptions --output none

registry_authenticated=false
for attempt in $(seq 1 18); do
  if az acr login --name "$ACR_NAME" --output none; then
    registry_authenticated=true
    break
  fi
  sleep 10
done
if [[ "$registry_authenticated" != "true" ]]; then
  echo "The VM identity could not authenticate to ACR after retries." >&2
  exit 1
fi

docker pull "$IMAGE"
previous_image="$(docker inspect --format '{{.Config.Image}}' "$CONTAINER_NAME" 2>/dev/null || true)"

run_container() {
  docker run --detach \
    --name "$CONTAINER_NAME" \
    --restart unless-stopped \
    --publish 127.0.0.1:8080:80 \
    "$1"
}

docker rm --force "$CONTAINER_NAME" >/dev/null 2>&1 || true
run_container "$IMAGE"

healthy=false
for attempt in $(seq 1 24); do
  status="$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$CONTAINER_NAME")"
  if [[ "$status" == "healthy" ]]; then
    healthy=true
    break
  fi
  if [[ "$status" == "exited" || "$status" == "dead" ]]; then
    break
  fi
  sleep 5
done

if [[ "$healthy" != "true" ]]; then
  docker logs --tail 100 "$CONTAINER_NAME" || true
  docker rm --force "$CONTAINER_NAME" >/dev/null 2>&1 || true
  if [[ -n "$previous_image" ]]; then
    run_container "$previous_image"
  fi
  echo "New frontend container failed its health check; deployment rolled back." >&2
  exit 1
fi

systemctl reload nginx
echo "Deployed ${IMAGE} and verified /healthz."
