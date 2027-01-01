# Dokumentasi Ansible NuTech Digital

## 1. Tujuan

Ansible digunakan untuk membantu otomatisasi provisioning server dan validasi konfigurasi deployment aplikasi NuTech Digital.

Konfigurasi A6 mendukung dua environment:
- Staging
- Production

## 2. Struktur Direktori

File konfigurasi Ansible berada di direktori `ansible/`, yang mencakup:
- `provision.yml`: provisioning server.
- `deploy.yml`: validasi konfigurasi deployment.
- `requirements.yml`: dependensi Ansible.
- `inventory/`: inventory staging dan production.
- `group_vars/`: variabel konfigurasi bersama.
- `host_vars/`: konfigurasi khusus host.

## 3. Persiapan

Pastikan Ansible sudah terpasang pada mesin pengendali.

Masuk ke direktori Ansible:

    cd ansible

Instal collection yang dibutuhkan:

    ansible-galaxy collection install -r requirements.yml

## 4. Konfigurasi Inventory

Inventory staging berada di `inventory/staging/hosts.ini`, sedangkan inventory production berada di `inventory/production/hosts.ini`.

Sebelum menjalankan playbook pada server, ganti placeholder berikut dengan informasi server yang benar:

- `STAGING_SERVER_IP` atau `PRODUCTION_SERVER_IP`: alamat IP server.
- `UBAH_SESUAI_USER`: username SSH yang digunakan untuk mengakses server.

Pastikan akses SSH dan hak privilege escalation (`become`) sudah tersedia.

Jangan memasukkan password atau private key ke dalam repository.

## 5. Konfigurasi Environment

Konfigurasi staging dan production dipisahkan melalui `group_vars`.

| Konfigurasi | Staging | Production |
|---|---|---|
| `deploy_env` | staging | production |
| `app_version` | sha-0000000 (placeholder) | sha-0000000 (placeholder) |
| `db_name` | nutech_staging | nutech_prod |
| `app_port` | 3001 | 3002 |

Nilai `app_version` harus diganti dengan tag image berdasarkan commit SHA yang valid sebelum validasi deployment berhasil.

Image aplikasi menggunakan pola:

    ghcr.io/ulwanluthfi/nutech-app:<tag>

## 6. Pengelolaan Secret dengan Ansible Vault

Variabel database sensitif disimpan dalam file terenkripsi:

    group_vars/all/vault.yml

Untuk mengubah isi Vault:

    ansible-vault edit group_vars/all/vault.yml

Jangan menampilkan, menyalin, atau melakukan commit terhadap secret dalam bentuk plaintext.

Playbook yang memuat variabel Vault dijalankan dengan opsi `--ask-vault-pass` agar password diminta secara interaktif.

## 7. Provisioning Server

Playbook `provision.yml` bertugas:

- Memastikan sistem operasi server menggunakan Ubuntu.
- Memperbarui cache paket APT.
- Memasang Docker dan Docker Compose V2.
- Memasang Java 21 dan Python beserta dependensinya.
- Mengaktifkan layanan Docker agar berjalan otomatis.
- Memverifikasi versi Docker, Docker Compose, Java, dan Python.

Pemeriksaan sintaks staging:

    ansible-playbook --syntax-check --ask-vault-pass -i inventory/staging/hosts.ini provision.yml

Pemeriksaan sintaks production:

    ansible-playbook --syntax-check --ask-vault-pass -i inventory/production/hosts.ini provision.yml

Setelah inventory dan akses server benar, provisioning dapat dijalankan pada environment yang telah mendapat izin:

    ansible-playbook --ask-vault-pass -i inventory/staging/hosts.ini provision.yml

Untuk production, gunakan inventory production setelah mendapat persetujuan dan memastikan server target benar.

## 8. Validasi Konfigurasi Deployment

Playbook `deploy.yml` memvalidasi:

- Environment harus staging atau production.
- Variabel database harus tersedia.
- Password database tidak boleh kosong.
- Tag image harus menggunakan format `sha-<hex>`.
- Port harus sesuai dengan environment.

Pemeriksaan sintaks staging:

    ansible-playbook --syntax-check --ask-vault-pass -i inventory/staging/hosts.ini deploy.yml

Pemeriksaan sintaks production:

    ansible-playbook --syntax-check --ask-vault-pass -i inventory/production/hosts.ini deploy.yml

Untuk menguji validasi konfigurasi dengan tag image yang sebenarnya, ganti `<short_sha>` dengan tag commit SHA yang tersedia:

    ansible-playbook --ask-vault-pass -i inventory/staging/hosts.ini deploy.yml -e "app_version=sha-abcdef1"

## 9. Catatan Implementasi

Pada kondisi saat dokumentasi ini dibuat, `deploy.yml` masih bertugas melakukan validasi konfigurasi dan menampilkan ringkasan deployment.

Playbook tersebut belum melakukan pull image, menghentikan container lama, atau menjalankan container baru.

Implementasi deployment aktual perlu diselaraskan dengan konfigurasi Docker Compose dari A3 dan mekanisme CD dari A7 agar tidak terjadi konflik tanggung jawab.

Pemeriksaan `--syntax-check` hanya memvalidasi sintaks playbook. Pemeriksaan tersebut tidak membuktikan bahwa provisioning atau deployment berhasil dijalankan pada server.
