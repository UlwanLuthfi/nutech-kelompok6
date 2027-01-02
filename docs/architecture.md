# Diagram Arsitektur Sistem (NuTech Digital E-Commerce)

Dokumentasi ini menjelaskan arsitektur menyeluruh pipeline DevSecOps serta alur CI/CD, deployment, monitoring, dan logging terpusat untuk aplikasi e-commerce berbasis Node.js (Express) dan PostgreSQL.

## 1. Arsitektur Sistem End-to-End

Diagram berikut memetakan hubungan antar komponen mulai dari repository GitHub hingga runtime staging/production, monitoring Prometheus/Grafana, dan logging ELK Stack.

```mermaid
flowchart TB
    subgraph REPO["1. Repository dan GitFlow (GitHub)"]
        FEAT["Branch feature/*"] -->|"PR + min 1 reviewer"| DEV["Branch develop"]
        DEV -->|"PR ke main"| MAIN["Branch main"]
        HOT["Branch hotfix/*"] -->|"PR darurat"| MAIN
        HOT -.->|"Bawa perubahan balik"| DEV
    end

    subgraph CI["2. Continuous Integration dan Keamanan"]
        JEN["Jenkins Multibranch (:8090)"]
        SQ["SonarQube (:9000)"]
        DISC1["Discord Webhook (Status Build)"]
        JEN -->|"SAST dan Quality Gate"| SQ
        SQ -.->|"sonarqube-webhook"| JEN
        JEN -->|"Notifikasi berhasil atau gagal"| DISC1
    end

    subgraph CD["3. Registry dan Configuration Management"]
        GHCR["GHCR (ghcr.io/ulwanluthfi/nutech-app:sha-*)"]
        ANS["Ansible (deploy.yml + Vault)"]
    end

    subgraph RUNTIME["4. Runtime Server (Ubuntu + Docker Compose)"]
        subgraph STG["Staging (nutech-staging-net)"]
            NS["nginx-staging (:8081)"] --> AS["app-staging (:3000)"]
            AS --> DS["db-staging (PostgreSQL :5432)"]
        end
        subgraph PRD["Production (nutech-prod-net)"]
            NP["nginx-prod (:8080)"] --> AP["app-prod (:3000)"]
            AP --> DP["db-prod (PostgreSQL :5432)"]
        end
    end

    subgraph MON["5. Monitoring dan Alerting (nutech-obs-net)"]
        NE["node-exporter (:9100)"]
        CA["cAdvisor (:8085)"]
        NXE["nginx-exporter (:9113)"]
        PROM["Prometheus (:9090)"]
        GRAF["Grafana (:3030, 8 panel)"]
        AM["Alertmanager (:9093, 5 rule)"]
        DISC2["Discord Webhook (Alert)"]
        PROM -->|"Scrape metrik host"| NE
        PROM -->|"Scrape metrik container"| CA
        PROM -->|"Scrape metrik Nginx"| NXE
        PROM --> GRAF
        PROM --> AM
        AM --> DISC2
    end

    subgraph LOG["6. Centralized Logging (ELK Stack)"]
        FB["Filebeat (autodiscover)"]
        LS["Logstash (:5044, filter Grok)"]
        ES["Elasticsearch (:9200)"]
        KB["Kibana (:5601, 5 visualisasi dan 1 alert)"]
        FB -->|"Push Beats :5044"| LS
        LS -->|"Indeks nginx-logs-* dan app-logs-*"| ES
        ES --> KB
    end

    DEV -->|"GitHub Webhook via Tunnel"| JEN
    MAIN -->|"GitHub Webhook via Tunnel"| JEN
    JEN -->|"Build dan Push tag SHA"| GHCR
    JEN -->|"Trigger deploy"| ANS
    ANS -->|"inventory/staging"| STG
    ANS -->|"inventory/production"| PRD
    GHCR -->|"Pull image"| STG
    GHCR -->|"Pull image"| PRD

    PROM -->|"Scrape /metrics"| AS
    PROM -->|"Scrape /metrics"| AP
    NXE -->|"/nginx_status :8082"| NP

    STG -.->|"Log container dan Nginx"| FB
    PRD -.->|"Log container dan Nginx"| FB
```

## 2. Alur Pipeline CI/CD dan Rollback Otomatis

Diagram ini memisahkan jalur deployment otomatis ke staging (dari branch `develop`) dan jalur rilis production yang melewati `Production Gate` serta rollback otomatis (dari branch `main`).

```mermaid
flowchart TB
    subgraph S1["Alur Branch develop ke Staging"]
        P1["Push hasil merge PR ke develop"] --> C1["Checkout"]
        C1 --> C2["Build"]
        C2 --> C3["Unit Test Jest (coverage >= 70%)"]
        C3 --> C4["SAST SonarQube (Quality Gate)"]
        C4 --> C5["Archive Artifact"]
        C5 --> C6["Build dan Push Image (tag SHA)"]
        C6 --> C7["Deploy Staging (Ansible)"]
        C7 --> C8["Health Check GET /health (3 x 30 detik)"]
        C8 --> C9{"HTTP 200?"}
        C9 -->|"Ya"| OK1["Staging aktif dan terpantau"]
        C9 -->|"Tidak"| FAIL1["Pipeline gagal + notifikasi Discord"]
    end

    subgraph S2["Alur Branch main ke Production"]
        P2["PR develop ke main"] --> CI_PR["CI saja (build PR tanpa deploy)"]
        CI_PR --> MG["Merge PR ke main"]
        MG --> CI_M["CI + simpan tag SHA aktif"]
        CI_M --> GATE["Production Gate (input manual)"]
        GATE -->|"Disetujui"| DP1["Deploy Production (Ansible)"]
        DP1 --> HC_P["Health Check GET /health (3 x 30 detik)"]
        HC_P --> OK_P{"HTTP 200?"}
        OK_P -->|"Ya"| DONE["Production diperbarui"]
        OK_P -->|"Tidak"| RB["Rollback otomatis ke tag SHA lama"]
        RB --> HC_R["Verifikasi ulang GET /health"]
    end

    OK1 -.-> P2
```

## 3. Ringkasan Komponen dan Aliran Data

| Layer | Komponen Utama | Peran dan Pola Komunikasi |
| :--- | :--- | :--- |
| Source Control (a) | GitHub (`main`, `develop`, `feature/*`, `hotfix/*`) | Branch protection wajib PR + 1 reviewer, melarang direct push dan squash merge. |
| CI & Security (b) | Jenkins Multibranch, SonarQube | Menjalankan 5 stage CI wajib (gagal jika coverage < 70% atau Quality Gate gagal) dan mengirim notifikasi ke Discord. |
| Config Mgmt (c) | Ansible (`provision.yml`, `deploy.yml`, Vault) | Menginstal dependensi server, memisahkan `inventory/staging` dan `inventory/production`, serta mengenkripsi secret dengan Vault. |
| CD & Rollback (d) | GHCR, Jenkins `input`, Health Check | Memakai tag commit SHA agar rollback selalu kembali ke versi image spesifik sebelumnya. |
| Runtime (e) | Docker Compose, Nginx, Node.js Express, PostgreSQL | Multi-stage image (`alpine`/`distroless`), reverse proxy Nginx dengan `stub_status` dan `$request_time`, healthcheck di setiap service. |
| Monitoring (f) | Prometheus, exporter, Alertmanager, Grafana | Model **pull (scrape)** dari `/metrics`, `node-exporter`, `cAdvisor`, dan `nginx-exporter`; visualisasi 8 panel dan 5 alert rule ke Discord. |
| Logging (g) | Filebeat, Logstash, Elasticsearch, Kibana | Model **push** log dari container berlabel `co.elastic.logs/enabled: "true"` ke Logstash `:5044`, diparsing Grok ke `nginx-logs-*` dan `app-logs-*`. |

## 4. Cara Memperbarui dan Mengekspor Diagram

1. Ubah blok kode Mermaid di file ini langsung melalui editor teks (misalnya `micro` atau Code - OSS).
2. GitHub otomatis merender blok Mermaid di halaman file `.md` setelah perubahan di-push.
3. Untuk kebutuhan lampiran laporan PDF atau slide presentasi, salin isi di dalam blok `mermaid` ke https://mermaid.live lalu ekspor ke format SVG atau PNG (lebih ringan dibanding memasang `mermaid-cli` dan Chromium secara lokal).
