export const DB_BACKUP_RUNBOOK = [
  {
    id: "setup-cron",
    title: "1. Setup Cron Backup Otomatis (02.00 WIB)",
    description:
      "Aktifkan backup otomatis setiap pukul 02.00 WIB (butuh rclone 'r2' atau awscli).",
    command: `chmod +x scripts/backup-db.sh scripts/restore-db.sh
crontab -e
# Tambahkan baris ini di bagian paling bawah:
0 2 * * * cd /var/www/app && /bin/bash scripts/backup-db.sh >> ~/backup-yayasan.log 2>&1`,
  },
  {
    id: "manual-backup",
    title: "2. Backup Manual (Wajib Sebelum Migrasi Prisma)",
    description:
      "Ambil backup instan sebelum migrasi skema Prisma atau update besar.",
    command: `cd /var/www/app && ./scripts/backup-db.sh`,
  },
  {
    id: "restore-r2",
    title: "3. Restore Database Terbaru dari Cloudflare R2",
    description:
      "Stop web sementara, unduh backup R2 terbaru, restore DB, lalu nyalakan ulang web.",
    command: `cd /var/www/app && ./scripts/restore-db.sh --from-r2 latest --confirm`,
  },
  {
    id: "disaster-vps",
    title: "4. Pindah ke VPS Baru (Cloudflare + Jagoan Hosting)",
    description:
      "Clone repo, pasang .env, jalankan Docker & restore R2, lalu arahkan A Record Cloudflare.",
    command: `git clone https://github.com/zaki-ramadhan/yayasan_pabe /var/www/app && cd /var/www/app
# Tempel file .env Anda, lalu:
docker compose up -d --build && ./scripts/restore-db.sh --from-r2 latest --confirm`,
  },
];

export const DOCKER_CLEANUP_RUNBOOK = [
  {
    id: "check-disk",
    title: "1. Cek Kapasitas Disk VPS & Rincian Docker",
    description:
      "Cek sisa disk VPS dan pemakaian ruang image, container, serta cache Docker.",
    command: `df -h /
docker system df`,
  },
  {
    id: "rebuild-deploy",
    title: "2. Update Kode & Rebuild Container Web",
    description:
      "Tarik kode terbaru dan rebuild container web saja tanpa mengganggu database.",
    command: `cd /var/www/app/ && git pull origin master && docker compose build web && docker compose up -d web`,
  },
  {
    id: "prune-images",
    title: "3. Bersihkan Image Lama & Cache Aman (Build Tetap Cepat)",
    description:
      "Hapus image <none> dan build cache di atas 7 hari agar build tetap cepat.",
    command: `# Hapus image bekas build lama (<none>) lalu pangkas cache di atas 7 hari
docker image prune -f && docker builder prune -f --filter "until=168h"`,
  },
  {
    id: "docker-logs",
    title: "4. Cek Log Container Web & Database",
    description:
      "Pantau log terakhir container web atau database saat troubleshooting.",
    command: `docker logs --tail 100 -f yayasan-web
docker logs --tail 100 yayasan-db`,
  },
];
