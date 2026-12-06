# DevSecOps pipeline

Stages (see `Jenkinsfile` in this folder):

| Stage | Tool | Purpose |
|-------|------|---------|
| Secret scan | Gitleaks | Catch committed keys/tokens |
| SAST | SonarQube | Code smells, bugs, vulnerabilities |
| SCA | OWASP Dependency-Check | Vulnerable npm packages |
| Image scan | Trivy | OS/library CVEs in the Docker image (fails on CRITICAL) |
| Registry | ECR | `scanOnPush` is enabled in Terraform |
| Deploy | ECS Fargate | Rolling deploy with circuit-breaker rollback |

Jenkins prerequisites: plugins *SonarQube Scanner*, *OWASP Dependency-Check*, *AWS Credentials*;
tools `Sonar` and `OWASP` configured; Docker, AWS CLI v2, Trivy and Gitleaks installed on the agent;
credential id `aws-creds` (IAM user/role with ECR push + `ecs:UpdateService`).
