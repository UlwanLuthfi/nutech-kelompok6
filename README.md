# NuTech Digital E-Commerce (Capstone DevSecOps)

Pipeline DevSecOps end-to-end untuk aplikasi e-commerce berbasis Node.js (Express) dan PostgreSQL (katalog produk, keranjang, dan checkout). Proyek ini mengintegrasikan GitFlow, Jenkins CI/CD, SonarQube SAST, otomasi Ansible, container multi-stage Docker, monitoring Prometheus/Grafana, dan centralized logging dengan ELK Stack.

## Struktur Repository

```text
.
â”œâ”€â”€ app/                         # Aplikasi Node.js Express, koneksi PostgreSQL, dan unit test Jest
â”œâ”€â”€ jenkins/                     # Dokumentasi konfigurasi Jenkins dan helper notifikasi
â”œâ”€â”€ ansible/
â”‚   â”œâ”€â”€ inventory/
â”‚   â”‚   â”œâ”€â”€ staging/
â”‚   â”‚   â””â”€â”€ production/
â”‚   â”œâ”€â”€ provision.yml
â”‚   â””â”€â”€ deploy.yml
â”œâ”€â”€ nginx/                       # Konfigurasi nginx.conf kustom (stub_status dan $request_time)
â”œâ”€â”€ monitoring/                  # prometheus.yml dan alert.rules.yml
â”œâ”€â”€ grafana/
â”‚   â””â”€â”€ provisioning/dashboards/ # YAML provider dan JSON dashboard 8 panel
â”œâ”€â”€ elk/                         # logstash.conf, filebeat.yml, dan saved objects Kibana
â”œâ”€â”€ docs/                        # Diagram arsitektur dan dokumentasi teknis kelompok
â”œâ”€â”€ Jenkinsfile                  # Declarative Multibranch Pipeline
â””â”€â”€ docker-compose.yml           # Stack runtime lokal dan terintegrasi
```

## Alur Arsitektur

```text
feature/* -> Pull Request -> develop -> Jenkins: Checkout -> Build -> Unit Test
  -> SAST SonarQube -> Archive -> Build & Push Image (tag SHA)
  -> Deploy Staging -> Health Check (/health)

develop -> Pull Request -> main -> CI -> Merge -> CI -> Production Gate (input)
  -> Deploy Production -> Health Check -> (gagal) Rollback otomatis

Runtime: Nginx -> App -> PostgreSQL
Metrik:  App (/metrics), node-exporter, cAdvisor, nginx-exporter -> Prometheus -> Grafana / Alertmanager
Log:     Container (Filebeat) -> Logstash (5044) -> Elasticsearch -> Kibana
```

Detail diagram interaktif (Mermaid) dan penjelasan tiap layer tersedia di `docs/architecture.md`, sedangkan panduan alur kerja branch tersedia di `docs/gitflow.md`. Aset diagram statis tersimpan di `docs/architecture.svg` dan `docs/pipeline.svg`.

## Kontrak Teknis Bersama

Seluruh anggota wajib mengikuti daftar nama service, port, variabel environment, network, dan format log di bawah ini agar integrasi antara Compose, Nginx, Ansible, Jenkins, Prometheus, dan ELK berjalan tanpa bentrok.

### 1. Daftar Service dan Port

| Service | Host Port | Container Port | Keterangan |
| :--- | :--- | :--- | :--- |
| `nginx-prod` | `8080` | `80` | Entry point production (`stub_status` internal di port `8082`) |
| `nginx-staging` | `8081` | `80` | Entry point staging |
| `app-prod` | `3002` (debug saja) | `3000` | Container Node.js Express production |
| `app-staging` | `3001` (debug saja) | `3000` | Container Node.js Express staging |
| `db-prod` | internal saja | `5432` | PostgreSQL `nutech_prod` (opsional bind localhost `5434:5432`) |
| `db-staging` | internal saja | `5432` | PostgreSQL `nutech_staging` (opsional bind localhost `5433:5432`) |
| `jenkins` | `8090` | `8080` | Digeser dari `8080` agar tidak bentrok dengan `nginx-prod` (port agent `50000`) |
| `sonarqube` | `9000` | `9000` | Gunakan mode severity Standard Experience |
| `cadvisor` | `8085` | `8080` | Exporter metrik container |
| `node-exporter` | `9100` | `9100` | Exporter metrik sistem host |
| `nginx-exporter` | `9113` | `9113` | Scrape `stub_status` Nginx |
| `prometheus` | `9090` | `9090` | Scrape app, host, cAdvisor, dan Nginx |
| `alertmanager` | `9093` | `9093` | Meneruskan alert ke Discord Webhook tim |
| `grafana` | `3030` | `3000` | Digeser dari `3000` agar tidak bentrok dengan `app` |
| `elasticsearch` | `9200` (localhost) | `9200` | Mode single-node (`discovery.type=single-node`) |
| `logstash` | `5044` | `5044` | Input Beats dari Filebeat |
| `kibana` | `5601` | `5601` | Dashboard dan alert rule (>10 error / 5 menit) |

### 2. Penamaan Image, Tag, dan Network

* **Registry:** GitHub Container Registry (`GHCR`)
* **Nama Image Aplikasi:** `ghcr.io/ulwanluthfi/nutech-app` (wajib huruf kecil)
* **Kebijakan Tag:** Selalu build dan deploy menggunakan tag commit SHA (contoh: `sha-<short_sha>`). Jangan hanya mengandalkan tag `latest`.
* **Docker Networks:**
  * `nutech-staging-net` (runtime staging)
  * `nutech-prod-net` (runtime production)
  * `nutech-obs-net` (network eksternal bersama yang menghubungkan app/Nginx ke Prometheus, Grafana, dan ELK)
* **Nama Project Compose:** `nutech-staging`, `nutech-prod`, dan `nutech-obs`

### 3. Kontrak Variabel Environment

Dilarang melakukan commit nilai sensitif atau file `.env`. Simpan semua secret di Ansible Vault atau Jenkins Credentials.

| Variabel | Contoh (Staging) | Contoh (Production) | Keterangan |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | `production` | `production` | Mode runtime Node.js |
| `DEPLOY_ENV` | `staging` | `production` | Label environment untuk Compose/Ansible (belum dibaca langsung oleh `app/`) |
| `APP_PORT` | `3000` | `3000` | Catatan: `app/src/server.js` saat ini hardcode listen di port `3000`; variabel `app_port` Ansible dipakai untuk mapping port host |
| `APP_VERSION` | `sha-0000000` | `sha-0000000` | Tag image yang di-inject Ansible dan dikembalikan oleh `GET /health` (default `dev`) |
| `DB_HOST` | `db-staging` | `db-prod` | Hostname service PostgreSQL (default `localhost`) |
| `DB_PORT` | `5432` | `5432` | Catatan: `app/src/db.js` belum membaca `DB_PORT`, sehingga port internal PostgreSQL wajib `5432` |
| `DB_NAME` | `nutech_staging` | `nutech_prod` | Nama database (default kode adalah `nutech`, wajib diisi eksplisit) |
| `DB_USER` | `nutech_app` | `nutech_app` | User database (default kode adalah `nutech`, wajib diisi eksplisit) |
| `DB_PASSWORD` | *(secret Vault)* | *(secret Vault)* | Password database |
| `FORCE_UNHEALTHY` | `false` | `false` | Set ke `true` untuk memaksa `GET /health` mengembalikan HTTP `500` saat uji rollback (menggantikan nama lama `SIMULATE_UNHEALTHY`) |

### 4. Kontrak Endpoint, Logging, dan Runtime Aplikasi

* **Health Check (`GET /health`):**
  * Sehat: HTTP `200` dengan body `{"status":"ok","version":"<APP_VERSION>"}`.
  * Database mati/tidak terjangkau: HTTP `503` dengan body `{"status":"db_down"}`.
  * Simulasi gagal (`FORCE_UNHEALTHY=true`): HTTP `500` dengan body `{"status":"forced"}`.
* **Metrics (`GET /metrics`):** Format eksposisi Prometheus yang mengekspor:
  * `http_requests_total` (Counter, label `method`, `route`, `status`).
  * `http_request_duration_seconds` (Histogram, label `method`, `route`, `status`).
  * `http_active_requests` (Gauge, request aktif saat ini).
* **Format Log Aplikasi:** JSON satu baris ke stdout dengan field `time` (ISO 8601, bukan `timestamp`), `level` (`INFO`, `WARN`, atau `ERROR`), `message`, dan field tambahan (`method`, `url`, `status`, atau `error`). Field `service` dan `env` belum dicetak aplikasi, sehingga pemisahan log staging/production di ELK memakai metadata container Filebeat. Scrape `/metrics` dan `/health` juga tercatat sebagai `INFO` (opsional difilter di Logstash agar Top 10 URL Kibana tidak penuh).
* **Format Log Nginx:** `log_format` kustom wajib memuat `$request_time` untuk parsing Grok di Logstash.
* **Label Filebeat Autodiscover:** Setiap container yang dipantau di `docker-compose.yml` wajib diberi label berikut:
  ```yaml
  labels:
    co.elastic.logs/enabled: "true"
  ```
* **Pola Indeks Elasticsearch:** `nginx-logs-*` dan `app-logs-*`.
* **Runtime dan Dependensi Startup:** Aplikasi dibangun dan diaudit dengan Node.js `v24` (disarankan base image `node:24-alpine` untuk Dockerfile). Saat startup, `init(db)` langsung memanggil `process.exit(1)` bila PostgreSQL belum siap, sehingga Compose wajib memakai `depends_on` ke `db` dengan `condition: service_healthy` dan `restart: unless-stopped`.
* **Perintah CI & Laporan Coverage:** Jalankan `npm ci`, `npm run build`, dan `npm test` dari folder `app/`. Laporan coverage untuk SonarQube berada di `app/coverage/lcov.info`.

---

## Verifikasi Akses Git dan Alur Kontribusi

Setiap anggota kelompok wajib memiliki **minimal 5 commit bermakna (non-merge)** dari akun GitHub masing-masing (targetkan 6 sampai 7 commit sebagai cadangan).

### 1. Terima Undangan Collaborator dan Atur Identitas Git

1. Terima undangan collaborator repository `nutech-kelompok6` dari email atau notifikasi GitHub.
2. Pastikan `user.email` sama persis dengan email yang terdaftar dan terverifikasi di akun GitHub masing-masing:

```bash
git config --global user.name "Nama Lengkap Kamu"
git config --global user.email "email-terverifikasi-github@example.com"
git config user.email
```

### 2. Clone Repository dan Uji Push Branch Fitur

```bash
git clone https://github.com/UlwanLuthfi/nutech-kelompok6.git
cd nutech-kelompok6
git fetch --all
git checkout develop
git pull origin develop
git checkout -b feature/<kode-peran>-<tugas-singkat>
```

Contoh nama branch: `feature/a2-health-endpoint`, `feature/a3-dockerfile`.

1. Kerjakan perubahan bermakna pada folder atau file sesuai pembagian tugas.
2. Stage, commit (disarankan memakai format Conventional Commits), lalu push branch fitur:

```bash
git add <file-atau-folder-kamu>
git commit -m "feat(app): add /health endpoint"
git push -u origin feature/<kode-peran>-<tugas-singkat>
```

Jika `git push` berhasil tanpa error `403` atau masalah permission, berarti akses Git sudah terverifikasi. (Direct push ke `main` dan `develop` sengaja diblokir oleh branch protection.)

### 3. Aturan Pull Request dan Perhitungan Commit

* Buat Pull Request dari branch `feature/*` ke `develop` (hanya `develop` atau `hotfix/*` yang diarahkan ke `main`).
* Tunggu minimal **1 approval reviewer** sesuai pasangan review (pembuat PR tidak boleh menyetujui PR sendiri):
  * `A1 <-> A2`
  * `A3 <-> A7`
  * `A4 <-> A5`
  * `A6 <-> A7`
  * `A8 <-> A9`
* **WAJIB klik "Create a merge commit".** Jangan memakai Squash Merge agar beberapa commit dalam satu PR tidak melebur menjadi 1 commit.
* Cek jumlah commit non-merge sebelum rilis final ke `main`:

```bash
git shortlog -sne --no-merges origin/main
```

## Menjalankan Proyek Secara Lokal

1. Pastikan **Docker Desktop** sudah berjalan (*Engine running*).
2. Salin template environment dengan `cp .env.example .env` lalu sesuaikan password lokal bila perlu.
3. Jalankan seluruh stack (`db`, `app`, `nginx`, `prometheus`) dengan `docker compose up -d --build`, lalu cek statusnya dengan `docker compose ps` hingga semua service berstatus `healthy`.
4. Verifikasi endpoint lokal:
   * Aplikasi via Nginx: `http://localhost:8080` dan `http://localhost:8080/health`
   * API produk (uji koneksi PostgreSQL): `http://localhost:8080/api/products`
   * Prometheus UI: `http://localhost:9090`
5. Hentikan stack dengan `docker compose down` (data volume tetap tersimpan).

## Cara Men-trigger Pipeline CI/CD

*(Akan dilengkapi oleh A4/A7 setelah Multibranch Pipeline Jenkins dan tunnel webhook aktif pada H3-H4.)*

