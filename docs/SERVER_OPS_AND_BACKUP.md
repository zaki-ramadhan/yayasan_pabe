# Panduan Operasional Server VPS, Docker & Backup Database (Yayasan PABE)

Dokumen ini adalah *runbook* darurat yang disimpan di Git agar tetap dapat diakses meskipun VPS Sumopod atau aplikasi Next.js sedang tidak bisa dibuka.

---

## 1. Spesifikasi Container (`docker-compose.yml`)
- **Container Database:** `yayasan-db` (PostgreSQL 16 Alpine, user `pabe_user`, database `db_yayasan_gsm`)
- **Container Aplikasi:** `yayasan-web` (Next.js 16 Standalone)
- **Lokasi Backup Lokal VPS:** `/var/backups/yayasan-db/` (retensi 7 hari)
- **Lokasi Backup Off-site R2:** `backups/database/` di bucket `R2_BUCKET_NAME` (retensi 30 hari)

---

## 2. Setup Awal Cron Backup Otomatis di VPS Sumopod

1. Pasang `rclone` (atau `awscli`) di VPS Ubuntu agar script dapat mengirim dump ke Cloudflare R2:
   ```bash
   sudo apt update && sudo apt install -y rclone
   rclone config
   # Pilih: n (New remote) -> nama: r2 -> tipe: s3 -> provider: Cloudflare
   ```
2. Beri izin eksekusi pada script repo:
   ```bash
   chmod +x scripts/backup-db.sh scripts/restore-db.sh
   ```
3. Uji coba backup manual satu kali:
   ```bash
   ./scripts/backup-db.sh
   ```
4. Daftarkan cron job harian pukul **02.00 WIB**:
   ```bash
   crontab -e
   # Tambahkan baris berikut:
   0 2 * * * cd /var/www/app && /bin/bash scripts/backup-db.sh >> ~/backup-yayasan.log 2>&1
   ```
5. *(Opsional tetapi disarankan)* Atur **Object Lifecycle Rule** di dashboard Cloudflare R2 untuk prefix `backups/database/` agar objek otomatis terhapus setelah **30 hari**.

---

## 3. Prosedur Backup Manual (Wajib Sebelum Migrasi Prisma)

```bash
cd /var/www/app
./scripts/backup-db.sh
```

> **Penting:** Jangan pernah menggunakan `docker exec -t` saat menjalankan `pg_dump > file.dump` karena flag `-t` (pseudo-TTY) merusak output biner `.dump` dan gagal di `cron`.

---

## 4. Prosedur Pemulihan / Restore Database

### Opsi A: Otomatis via Script (Direkomendasikan)
```bash
cd /var/www/app
# Ambil backup terbaru dari Cloudflare R2 dan restore otomatis:
./scripts/restore-db.sh --from-r2 latest --confirm
```

### Opsi B: Langkah Manual Step-by-Step
```bash
# 1. Hentikan sementara container web agar tidak ada transaksi masuk
docker compose stop web

# 2. Unduh file dump dari R2
rclone ls r2:ypabe-storage/backups/database
rclone copyto r2:ypabe-storage/backups/database/NAMA_FILE.dump /tmp/restore.dump

# 3. Salin ke dalam container DB dan jalankan pg_restore
docker cp /tmp/restore.dump yayasan-db:/tmp/restore.dump
docker exec yayasan-db pg_restore -U pabe_user -d db_yayasan_gsm --clean --if-exists --no-owner /tmp/restore.dump

# 4. Bersihkan file sementara dan nyalakan ulang web
docker exec yayasan-db rm -f /tmp/restore.dump
rm -f /tmp/restore.dump
docker compose start web
```

---

## 5. Disaster Recovery: Pindah ke VPS Baru (Cloudflare + Jagoan Hosting)

1. **Jagoan Hosting (Registrar):** Tidak perlu diubah karena Nameserver sudah mengarah ke Cloudflare.
2. **Cloudflare Dashboard:** Aktifkan *Under Attack Mode* atau halaman maintenance sementara jika perlu.
3. **VPS Baru:** Clone repo, salin file `.env` (yang disimpan terpisah di password manager/Bitwarden), lalu jalankan:
   ```bash
   git clone https://github.com/zaki-ramadhan/yayasan_pabe /var/www/app && cd /var/www/app
   # Tempel file .env Anda, lalu:
   docker compose up -d --build && ./scripts/restore-db.sh --from-r2 latest --confirm
   ```
4. **Cloudflare DNS:** Ubah IP pada **A Record** dari IP VPS lama ke IP VPS baru (status *Proxied* / awan oranye). Trafik berpindah dalam hitungan detik.

---

## 6. Perintah Docker Build, Monitoring Disk & Bersih-Bersih Cache

### Cek Kapasitas Disk VPS & Docker
```bash
df -h /
docker system df
```

### Build & Deploy Ulang Container Web
```bash
cd /var/www/app/ && git pull origin master && docker compose build web && docker compose up -d web
```

### Bersih-Bersih Image & Build Cache Aman (Setelah Build)
```bash
# Hapus image bekas build lama (<none>) setiap habis deploy
docker image prune -f

# Seminggu sekali: hapus build cache yang lebih tua dari 7 hari (cache pnpm tetap aman)
docker builder prune -f --filter "until=168h"
```

> **PERINGATAN KERAS:** Jangan pernah menjalankan `docker volume prune` atau `docker system prune --volumes` saat container `yayasan-db` sedang berhenti/mati, karena perintah tersebut akan menghapus volume `postgres_data` secara permanen!

