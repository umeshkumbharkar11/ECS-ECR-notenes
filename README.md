# NoteNest - Note-taking app on AWS ECR + ECS Fargate

A Node.js/Express notes app (pinned notes, colors, tags, search, edit page, JSON API)
with everything needed to ship it through a DevSecOps pipeline to **Amazon ECR → ECS Fargate behind an ALB**.

## Project layout
| Path | Purpose |
|------|---------|
| `app.js`, `views/`, `public/` | The application (EJS + Express, JSON-file storage, `/health` endpoint) |
| `test.js` | Tests using Node's built-in runner (`npm test`) |
| `Dockerfile`, `docker-compose.yaml` | Multi-stage, non-root image with HEALTHCHECK |
| `terraform/` | VPC, ALB, ECR, ECS cluster/service/task, IAM, CloudWatch logs |
| `Jenkinsfile` | Test → build → Trivy → push ECR → deploy ECS |
| `DevSecOps/` | Extended pipeline with Gitleaks, SonarQube, OWASP, Trivy |
| `azure-pipelines.yml` | Same flow for Azure DevOps |
| `scripts/deploy-ecs.sh` | One-command manual build/push/deploy |
| `kustomize/` | Optional Kubernetes manifests (dev/prod overlays) |
| `sonar-project.properties` | SonarQube config |

## 1. Run locally
```bash
npm install
npm test
npm start            # http://localhost:3000
# or
docker compose up --build
```

## 2. Provision AWS infra (first time)
Prereqs: AWS CLI v2 configured, Terraform >= 1.5, Docker.
```bash
cd terraform
terraform init
terraform apply -target=aws_ecr_repository.app     # create the ECR repo first
cd .. && ./scripts/deploy-ecs.sh v1                # push the first image to ECR
cd terraform && terraform apply -var image_tag=v1  # create the rest (ALB, ECS, ...)
terraform output app_url                           # open this URL
```
(The ECR repo must hold an image before the ECS service can start, hence the order above.)

## 3. Deploy updates
- Manual: `./scripts/deploy-ecs.sh <tag>`
- Jenkins: create a pipeline job pointing at `Jenkinsfile` (credential id `aws-creds`)
- Azure DevOps: add `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` as secret variables

## 4. Clean up
`cd terraform && terraform destroy`

## Notes / hardening ideas
- Notes are stored in a JSON file inside the container, so they reset when a task restarts and are **not shared between tasks**. For real use, move storage to DynamoDB/RDS or mount EFS (or set `desired_count = 1`).
- Add HTTPS (ACM certificate + 443 listener) and move tasks to private subnets with a NAT/VPC endpoints.
- Default region is `ap-south-1` (Mumbai); change it in `terraform/variables.tf`, `Jenkinsfile`, `azure-pipelines.yml`.
