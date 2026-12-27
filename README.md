# NuTech Digital E-Commerce - DevSecOps Capstone

End-to-end DevSecOps pipeline for a Node.js (Express) and PostgreSQL e-commerce application (product catalog, cart, and checkout), covering GitFlow, Jenkins CI/CD, SonarQube SAST, Ansible automation, Docker multi-stage containers, Prometheus/Grafana monitoring, and ELK centralized logging.

## Repository Structure

```text
.
├── app/                         # Node.js Express app, PostgreSQL client, Jest unit tests
├── jenkins/                     # Jenkins config docs and notification helpers
├── ansible/
│   ├── inventory/
│   │   ├── staging/
│   │   └── production/
│   ├── provision.yml
│   └── deploy.yml
├── nginx/                       # Custom nginx.conf with stub_status and $request_time
├── monitoring/                  # prometheus.yml and alert.rules.yml
├── grafana/
│   └── provisioning/dashboards/ # YAML provider and 8-panel JSON dashboard
├── elk/                         # logstash.conf, filebeat.yml, Kibana saved objects
├── docs/                        # Architecture diagram and team documentation
├── Jenkinsfile                  # Declarative Multibranch Pipeline
└── docker-compose.yml           # Local and integrated runtime stack
```

## Architecture Flow

```text
feature/* -> Pull Request -> develop -> Jenkins: Checkout -> Build -> Unit Test
  -> SAST SonarQube -> Archive -> Build & Push Image (SHA tag)
  -> Deploy Staging -> Health Check (/health)

develop -> Pull Request -> main -> CI -> Merge -> CI -> Production Gate (input)
  -> Deploy Production -> Health Check -> (on failure) Automated Rollback

Runtime:  Nginx -> App -> PostgreSQL
Metrics:  App (/metrics), node-exporter, cAdvisor, nginx-exporter -> Prometheus -> Grafana / Alertmanager
Logs:     Containers (Filebeat) -> Logstash (5044) -> Elasticsearch -> Kibana
```

*(Replace or embed the final architecture diagram image under `docs/` here.)*

## Shared Technical Contract

All team members must follow these names, ports, variables, and log formats so Compose, Nginx, Ansible, Jenkins, Prometheus, and ELK integrate cleanly without conflicts.

### 1. Services and Ports

| Service | Host Port | Container Port | Notes |
| :--- | :--- | :--- | :--- |
| `nginx-prod` | `8080` | `80` | Public entry for production (internal `stub_status` on `8082`) |
| `nginx-staging` | `8081` | `80` | Public entry for staging |
| `app-prod` | `3002` (debug only) | `3000` | Node.js Express production container |
| `app-staging` | `3001` (debug only) | `3000` | Node.js Express staging container |
| `db-prod` | internal only | `5432` | PostgreSQL `nutech_prod` (optional localhost bind `5434:5432`) |
| `db-staging` | internal only | `5432` | PostgreSQL `nutech_staging` (optional localhost bind `5433:5432`) |
| `jenkins` | `8090` | `8080` | Moved off `8080` to avoid colliding with `nginx-prod` (agent port `50000`) |
| `sonarqube` | `9000` | `9000` | Standard Experience severity mode enabled |
| `cadvisor` | `8085` | `8080` | Container metrics exporter |
| `node-exporter` | `9100` | `9100` | Host metrics exporter |
| `nginx-exporter` | `9113` | `9113` | Scrapes Nginx `stub_status` |
| `prometheus` | `9090` | `9090` | Scrapes app, host, cAdvisor, and Nginx |
| `alertmanager` | `9093` | `9093` | Routes alerts to team Discord webhook |
| `grafana` | `3030` | `3000` | Moved off `3000` to avoid colliding with `app` |
| `elasticsearch` | `9200` (localhost) | `9200` | Single-node mode (`discovery.type=single-node`) |
| `logstash` | `5044` | `5044` | Beats input from Filebeat |
| `kibana` | `5601` | `5601` | Dashboards and alert rule (>10 errors / 5 min) |

### 2. Image Naming, Tagging, and Networks

* **Registry:** GitHub Container Registry (`GHCR`)
* **App Image Name:** `ghcr.io/<owner>/nutech-app`
* **Tagging Policy:** Always tag and deploy using commit SHA (e.g., `sha-<short_sha>`). Do not rely solely on `latest`.
* **Docker Networks:**
  * `nutech-staging-net` (staging runtime)
  * `nutech-prod-net` (production runtime)
  * `nutech-obs-net` (shared external network connecting apps/Nginx to Prometheus, Grafana, and ELK)
* **Compose Project Names:** `nutech-staging`, `nutech-prod`, and `nutech-obs`

### 3. Environment Variables Contract

Never commit real values or `.env` files. Keep secrets in Ansible Vault or Jenkins Credentials.

| Variable | Example (Staging) | Example (Production) | Description |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | `production` | `production` | Runtime mode |
| `DEPLOY_ENV` | `staging` | `production` | Environment label for logs and metrics |
| `APP_PORT` | `3000` | `3000` | Internal Express listen port |
| `APP_VERSION` | `sha-0000000` | `sha-0000000` | Deployed image tag injected by Ansible |
| `DB_HOST` | `db-staging` | `db-prod` | PostgreSQL service hostname |
| `DB_PORT` | `5432` | `5432` | PostgreSQL internal port |
| `DB_NAME` | `nutech_staging` | `nutech_prod` | Database name |
| `DB_USER` | `nutech_app` | `nutech_app` | Database user |
| `DB_PASSWORD` | *(Vault secret)* | *(Vault secret)* | Database password |
| `LOG_LEVEL` | `info` | `info` | Minimum log level |
| `SIMULATE_UNHEALTHY` | `false` | `false` | Optional flag to force `/health` HTTP 500 during rollback tests |

### 4. Endpoints and Logging Contract

* **Health Check (`GET /health`):** Must return HTTP `200` with JSON `{ "status": "ok" }` when healthy (and HTTP `500` when unhealthy/simulated failure).
* **Metrics (`GET /metrics`):** Prometheus text exposition format containing HTTP request counter (labeled by status code and method/route) and request duration histogram (for p50/p95/p99).
* **Application Log Format:** Single-line JSON written to stdout containing at least `timestamp`, `level` (`INFO`, `WARN`, or `ERROR`), `service`, `env`, and `message`.
* **Nginx Access Log Format:** Custom `log_format` must include `$request_time` for Logstash Grok parsing.
* **Filebeat Autodiscover Label:** Every monitored container in `docker-compose.yml` must include:
  ```yaml
  labels:
    co.elastic.logs/enabled: "true"
  ```
* **Elasticsearch Index Patterns:** `nginx-logs-*` and `app-logs-*`.

---

## Git Access Verification and Contribution Workflow

Every team member must have **at least 5 meaningful non-merge commits** (target 6 to 7) on their own verified GitHub account.

### 1. Accept Collaborator Invite and Configure Git Identity

1. Accept the GitHub repository collaborator invitation sent to your email or GitHub notifications.
2. Verify that `user.email` matches an email address registered and verified on your GitHub account:

```bash
git config --global user.name "Your Full Name"
git config --global user.email "your-github-verified-email@example.com"
git config user.email
```

### 2. Clone and Verify Branch Push Access

```bash
git clone [https://github.com/](https://github.com/)<owner>/nutech-kelompokX.git
cd nutech-kelompokX
git fetch --all
git checkout develop
git pull origin develop
git checkout -b feature/<role>-<short-task>
```

Example branch names: `feature/a2-health-endpoint`, `feature/a3-dockerfile`.

1. Make a meaningful change inside your assigned folder or file.
2. Stage, commit (Conventional Commits format in English), and push your branch:

```bash
git add <your-file-or-folder>
git commit -m "feat(app): add /health endpoint"
git push -u origin feature/<role>-<short-task>
```

If `git push` succeeds without a 403/permission error, your access is verified. (Direct pushes to `main` and `develop` are intentionally blocked.)

### 3. Pull Request and Commit Counting Rules

* Open a Pull Request from `feature/*` targeting `develop` (only `develop` or `hotfix/*` targets `main`).
* Wait for at least **1 reviewer approval** from your review pair (authors cannot approve their own PR):
  * `A1 <-> A2`
  * `A3 <-> A7`
  * `A4 <-> A5`
  * `A6 <-> A7`
  * `A8 <-> A9`
* **ALWAYS click "Create a merge commit".** Never use Squash Merge, or multiple commits will collapse into one.
* Check non-merge commit counts before final release:

```bash
git shortlog -sne --no-merges origin/main
```

## Local Setup

*(To be completed by A1/A3 once `docker-compose.yml` is finalized on H3.)*

## Triggering the CI/CD Pipeline

*(To be completed by A4/A7 once Jenkins Multibranch Pipeline and webhook tunnel are active on H3-H4.)*
