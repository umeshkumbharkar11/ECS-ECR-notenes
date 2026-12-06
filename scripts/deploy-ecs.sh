#!/usr/bin/env bash
# Manual build -> ECR -> ECS deploy. Usage: ./scripts/deploy-ecs.sh [tag]
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
PROJECT="${PROJECT:-notenest}"
TAG="${1:-$(git rev-parse --short HEAD 2>/dev/null || date +%s)}"
ACCOUNT_ID="$(aws sts get-caller-identity --query Account --output text)"
REGISTRY="${ACCOUNT_ID}.dkr.ecr.${REGION}.amazonaws.com"
IMAGE="${REGISTRY}/${PROJECT}"

aws ecr get-login-password --region "$REGION" | docker login --username AWS --password-stdin "$REGISTRY"
docker build --build-arg APP_VERSION="$TAG" -t "$IMAGE:$TAG" -t "$IMAGE:latest" .
docker push "$IMAGE:$TAG"
docker push "$IMAGE:latest"

aws ecs update-service --region "$REGION" \
  --cluster "${PROJECT}-cluster" --service "${PROJECT}-service" --force-new-deployment >/dev/null
aws ecs wait services-stable --region "$REGION" --cluster "${PROJECT}-cluster" --services "${PROJECT}-service"
echo "Deployed $IMAGE:$TAG"
