# Panduan GitFlow, Aturan Pull Request, dan Alur Hotfix

Dokumen ini menjadi acuan kerja Git seluruh anggota kelompok pada repository `nutech-kelompok6` agar kolaborasi aman, aturan branch protection terpenuhi, dan setiap kontribusi tercatat sebagai commit non-merge yang valid.

## 1. Struktur Branch (GitFlow)

| Branch | Asal Branch | Target Merge | Fungsi | Proteksi |
| :--- | :--- | :--- | :--- | :--- |
| `main` | - | - | Kode production-ready, memicu Production Gate dan deploy production di Jenkins | Aktif (PR wajib, min 1 approval) |
| `develop` | `main` | `main` | Integrasi fitur tim, memicu CI dan deploy otomatis ke staging di Jenkins | Aktif (PR wajib, min 1 approval) |
| `feature/*` | `develop` | `develop` | Pengerjaan fitur atau konfigurasi per anggota (contoh: `feature/a2-health-endpoint`) | Tidak (branch kerja pribadi) |
| `hotfix/*` | `main` | `main` dan `develop` | Perbaikan bug darurat di production (contoh: `hotfix/a2-fix-checkout-500`) | Tidak (branch kerja darurat) |

```mermaid
flowchart LR
    MAIN["main (production)"]
    DEV["develop (staging)"]
    FEAT["feature/*"]
    HOT["hotfix/*"]

    DEV --> FEAT
    FEAT -->|"PR + 1 reviewer (merge commit)"| DEV
    DEV -->|"PR + 1 reviewer (CI saja saat PR)"| MAIN
    MAIN --> HOT
    HOT -->|"PR darurat (merge commit)"| MAIN
    HOT -.->|"PR sinkronisasi balik"| DEV
```

## 2. Aturan Branch Protection (`main` dan `develop`)

Proteksi diterapkan pada `main` dan `develop` melalui menu Settings > Branches di GitHub dengan ketentuan berikut:

* **Require a pull request before merging:** aktif, dengan minimal **1 reviewer approval**.
* **Direct push dan force push:** dilarang untuk semua akun, termasuk admin repository.
* **Branch deletion:** dilarang.
* **Require linear history:** wajib nonaktif, karena tim harus memakai *Create a merge commit* agar riwayat commit per fitur tidak hilang.
* **Do not allow bypassing the above settings:** aktif, agar admin tetap mengikuti alur PR.
* **Require status checks to pass before merging:** diaktifkan setelah pipeline Jenkins Multibranch pertama berjalan hijau (target H3).

## 3. Alur Kerja Branch `feature/*` dan Pull Request

### a. Mulai Mengerjakan Tugas Baru

Selalu sinkronkan branch `develop` lokal sebelum membuat branch fitur baru:

```bash
git checkout develop
git pull origin develop
git checkout -b feature/<kode-peran>-<nama-fitur>
```

### b. Commit dengan Identitas Terverifikasi

Pastikan email Git sama persis dengan email terverifikasi di akun GitHub masing-masing sebelum membuat commit:

```bash
git config user.email
```

Gunakan format pesan Conventional Commits (bahasa Inggris) agar riwayat mudah diaudit:

* `feat(<scope>): ...` untuk fitur atau konfigurasi baru
* `fix(<scope>): ...` untuk perbaikan bug atau remediasi kerentanan
* `test(<scope>): ...` untuk unit test dan coverage
* `ci(<scope>): ...` atau `cd(<scope>): ...` untuk pipeline Jenkins
* `ops(<scope>): ...` untuk Ansible dan infrastruktur
* `build(<scope>): ...` untuk Dockerfile dan Compose
* `docs(<scope>): ...` untuk README, diagram, dan panduan

```bash
git add <file-atau-folder>
git commit -m "feat(app): add cart validation"
git push -u origin feature/<kode-peran>-<nama-fitur>
```

### c. Pengajuan PR, Pasangan Review, dan Cara Merge

1. Buat Pull Request di GitHub dari `feature/*` dengan base branch `develop` (hanya `develop` atau `hotfix/*` yang diarahkan ke `main`).
2. Minta minimal **1 approval** dari pasangan review resmi. Pembuat PR tidak boleh menyetujui PR sendiri:
   * `A1 <-> A2`
   * `A3 <-> A7`
   * `A4 <-> A5`
   * `A8 <-> A9`
   * `A6 <-> A7`
3. Setelah mendapat approval (dan CI hijau jika status check sudah aktif), **WAJIB klik "Create a merge commit"**. Jangan gunakan *Squash and merge* karena seluruh commit di dalam PR akan melebur menjadi 1 commit.
4. Setelah PR berhasil di-merge, sinkronkan ulang `develop` lokal dan hapus branch fitur lokal bila sudah tidak dipakai:

```bash
git checkout develop
git pull origin develop
git branch -d feature/<kode-peran>-<nama-fitur>
```

## 4. Alur `hotfix/*` (Perbaikan Darurat Production)

Karena `main` dan `develop` sama-sama dilindungi branch protection, kedua langkah merge berikut wajib melewati Pull Request (bukan `git push` langsung).

### Langkah 1: Buat Branch `hotfix/*` dari `main`

```bash
git checkout main
git pull origin main
git checkout -b hotfix/<kode-peran>-<perbaikan-singkat>
```

### Langkah 2: Perbaiki Bug, Commit, dan Push

```bash
git add <file-yang-diperbaiki>
git commit -m "fix(app): handle null cart payload on checkout"
git push -u origin hotfix/<kode-peran>-<perbaikan-singkat>
```

### Langkah 3: Merge ke `main` via PR

1. Buka Pull Request dari `hotfix/<kode-peran>-<perbaikan-singkat>` ke base branch **`main`**.
2. Minta 1 reviewer melakukan **Approve**.
3. Pastikan build CI berjalan hijau, lalu klik **Create a merge commit**.

### Langkah 4: Bawa Perubahan Kembali ke `develop`

Jangan menghapus branch `hotfix/*` di GitHub sebelum langkah ini selesai:

1. Buka Pull Request kedua dari `hotfix/<kode-peran>-<perbaikan-singkat>` ke base branch **`develop`** (atau dari `main` ke `develop` jika sudah terlanjur terhapus).
2. Jika muncul konflik dengan pekerjaan terbaru di `develop`, selesaikan konflik secara lokal lalu push ulang ke branch hotfix (atau buat branch sementara `feature/sync-hotfix-to-develop` dari `develop`, merge `origin/main`, lalu ajukan PR ke `develop`).
3. Minta 1 reviewer **Approve**, lalu klik **Create a merge commit**.
4. Hapus branch `hotfix/*` jika kedua PR (`main` dan `develop`) sudah berstatus merged.

## 5. Aturan Kontribusi dan Verifikasi Jumlah Commit

Setiap anggota kelompok wajib memiliki minimal **5 commit bermakna (non-merge)** sebagai bukti kontribusi aktif (targetkan 6 sampai 7 commit sebagai cadangan).

* Commit harus dibuat bertahap sejak awal pengerjaan, bukan ditumpuk di hari terakhir atau dipecah asal-asalan.
* Dilarang melakukan commit file rahasia seperti `.env`, token, private key, atau file password Ansible Vault.
* Periksa jumlah commit non-merge di `develop` selama pengerjaan:

```bash
git fetch origin
git shortlog -sne --no-merges origin/develop
```

* Periksa jumlah commit final setelah rilis ke `main`:

```bash
git shortlog -sne --no-merges origin/main
```

## 6. Checklist Sebelum Klik Merge PR

* Target base branch sudah benar (`develop` untuk `feature/*`, `main` untuk rilis `develop`, serta `main` lalu `develop` untuk `hotfix/*`).
* Tidak ada file sensitif (`.env`, password plaintext, credential, `node_modules/`, `coverage/`) yang ikut masuk di tab *Files changed*.
* Minimal 1 reviewer sudah klik **Approve** (bukan pembuat PR).
* Status check Jenkins berwarna hijau (setelah CI aktif di H3).
* Metode merge yang dipilih adalah **Create a merge commit**.
