# Deployment VPS — PM2 + nginx (tanpa Docker)

Panduan langkah demi langkah untuk menjalankan UnduhStok di VPS Ubuntu
22.04/24.04. API dijalankan PM2, frontend statis disajikan nginx.

Asumsi:

- Domain: `domain-anda.com`
- Kode di: `/var/www/unduhstok`
- PostgreSQL lokal di server yang sama
- User deploy: `deploy` (ganti dengan user Anda)

Arsitektur:

```
Internet -> nginx :443
              |-- /            -> dist (SPA, fallback index.html)
              |-- /api/*       -> 127.0.0.1:4000 (Express via PM2)
                                     |
                                     +-> PostgreSQL lokal
```

Karena frontend dan API berada di domain yang sama, `VITE_API_URL=/api/v1`
(relatif). Tidak ada CORS, dan cookie `SameSite=Lax` + `Secure` bekerja normal.

---

## 0. Ringkasan perintah (setelah setup awal)

```bash
cd /var/www/unduhstok
./deploy/deploy.sh
```

Sisanya di bawah adalah setup pertama kali.

---

## 1. Paket server

```bash
sudo apt update
sudo apt install -y nginx postgresql certbot python3-certbot-nginx curl unzip ufw

# Node.js 22 LTS — runtime API
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs

# Bun — install dependencies & build monorepo
curl -fsSL https://bun.sh/install | bash
source ~/.bashrc

# PM2 — process manager API
sudo npm install -g pm2

node -v && bun -v && pm2 -v
```

## 2. Siapkan PostgreSQL

```bash
sudo -u postgres psql <<'SQL'
CREATE USER unduhstok WITH PASSWORD 'GANTI_PASSWORD_KUAT';
CREATE DATABASE unduhstok OWNER unduhstok;
SQL
```

Uji koneksi:

```bash
psql "postgresql://unduhstok:GANTI_PASSWORD_KUAT@localhost:5432/unduhstok" -c 'SELECT 1;'
```

## 3. Ambil kode & atur permission

```bash
sudo mkdir -p /var/www/unduhstok
sudo chown -R deploy:deploy /var/www/unduhstok
git clone <URL_REPO> /var/www/unduhstok
cd /var/www/unduhstok
chmod +x deploy/deploy.sh
```

nginx (`www-data`) harus bisa membaca hasil build:

```bash
chmod -R o+rX dist 2>/dev/null || true
```

## 4. Buat `.env` produksi di root repo

```bash
cd /var/www/unduhstok
nano .env
```

Isi:

```ini
NODE_ENV=production
TRUST_PROXY=1

DATABASE_URL="postgresql://unduhstok:GANTI_PASSWORD_KUAT@localhost:5432/unduhstok?schema=public"

# Wajib >= 32 karakter acak, bukan placeholder.
# openssl rand -base64 48
JWT_SECRET="GANTI_DENGAN_RANDOM_48_BYTE"
CORS_ORIGIN=https://domain-anda.com

# Frontend build dengan base relatif, dilayani nginx.
VITE_API_URL=/api/v1

# Kredensial provider unduhan (URL bawaan sudah tersedia).
DOWNLOAD_API_TOKEN=token-provider

# Isi kredensial QRIS saat top-up diaktifkan (URL bawaan sudah tersedia).
QRIS_GATEWAY_API_KEY=...
QRIS_GATEWAY_WEBHOOK_SECRET=...
QRIS_GATEWAY_PRIVATE_KEY=...
```

Amankan file:

```bash
chmod 600 .env
```

> API akan **menolak start** di produksi jika: `JWT_SECRET` < 32 karakter atau
> placeholder, `TRUST_PROXY=0`, `CORS_ORIGIN` mengandung localhost, atau
> `QRIS_GATEWAY_API_KEY` diisi tanpa secret webhook.

## 5. Install, migrasi, build

```bash
cd /var/www/unduhstok
bun install --frozen-lockfile
bun run db:generate
bun run db:migrate:deploy
bun run build
```

Cek hasil build:

```bash
test -f server/index.ts
ls dist/index.html
```

(Opsional, sekali saja) buat admin pertama:

```bash
SEED_ADMIN_EMAIL=admin@domain-anda.com \
SEED_ADMIN_PASSWORD='PasswordKuat!' \
bun run db:seed
```

## 6. Jalankan API dengan PM2

```bash
cd /var/www/unduhstok
pm2 start ecosystem.config.cjs --env production
pm2 save
pm2 startup          # jalankan perintah yang dicetak, sekali saja
```

> API menutup semua koneksi SSE lalu memutus Prisma saat menerima
> `SIGTERM`/`SIGINT`, dan keluar sendiri dalam <7s (di bawah `kill_timeout` 8s).
> Jadi `pm2 reload` tetap bersih dan klien SSE menyambung ulang otomatis.

Aktifkan rotasi log PM2 agar `logs/` tidak memenuhi disk (sekali saja):

```bash
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 14
pm2 set pm2-logrotate:compress true
```

Verifikasi:

```bash
pm2 ls
curl http://127.0.0.1:4000/api/v1/health
pm2 logs unduhstok-api --lines 50
```

## 7. Konfigurasi nginx

```bash
sudo cp deploy/nginx/unduhstok.conf /etc/nginx/sites-available/unduhstok.conf
sudo sed -i 's/domain\.com/domain-anda.com/g' /etc/nginx/sites-available/unduhstok.conf
sudo ln -s /etc/nginx/sites-available/unduhstok.conf /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

## 8. HTTPS (Certbot)

```bash
sudo certbot --nginx -d domain-anda.com -d www.domain-anda.com
```

Setelah ini cookie otomatis `Secure` karena `NODE_ENV=production` + HTTPS.

## 9. Firewall (ufw)

Buka hanya SSH, HTTP, dan HTTPS. Port `4000` (API/PM2) dan `5432`
(PostgreSQL) hanya boleh diakses dari localhost, tidak dari internet.

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
sudo ufw status verbose
```

Dari mesin lain, koneksi ke `:4000` dan `:5432` harus **timeout / connection
refused**.

## 10. Verifikasi produksi

```bash
# health lewat nginx
curl -fsS https://domain-anda.com/api/v1/health

# redirect HTTP -> HTTPS
curl -I http://domain-anda.com

# SPA fallback (harus 200, bukan 404)
curl -I https://domain-anda.com/dashboard

# proses
pm2 ls && pm2 logs unduhstok-api --lines 50
```

Checklist manual:

- [ ] `https://domain-anda.com` tampil dan redirect HTTP → HTTPS.
- [ ] Login berhasil; cookie `auth_token` ada, `Secure` + `HttpOnly`.
- [ ] Refresh di `/dashboard` tidak 404.
- [ ] `/api/v1/health` mengembalikan `status: "ok"`.
- [ ] `pm2 ls` status `online`, log tanpa error berulang.
- [ ] `ufw status` hanya membuka 22/80/443; `:4000` & `:5432` tertutup dari luar.
- [ ] `pm2-logrotate` aktif dan `logs/` tidak menumpuk.
- [ ] Notifikasi realtime (bell) muncul tanpa refresh; `pm2 reload` tidak menimbulkan error.
- [ ] Migrasi tercatat di tabel `_prisma_migrations`.
- [ ] Webhook QRIS diarahkan ke `https://domain-anda.com/api/v1/wallet/webhook/qris`,
      signature valid (header `X-APIQris-Signature` + `X-APIQris-Timestamp`).

## 11. Update rilis berikutnya

```bash
cd /var/www/unduhstok
git pull
./deploy/deploy.sh
```

`deploy.sh` melakukan: install → prisma generate → migrate deploy → build →
PM2 reload → health check. Ia menolak jalan jika `.env` masih `development`
atau placeholder.

Rollback cepat:

```bash
git log --oneline -5
git checkout <commit-sebelumnya>
bun install --frozen-lockfile && bun run build
pm2 reload unduhstok-api --update-env
```

## 12. Troubleshooting

**502 Bad Gateway**
API mati atau port beda. Cek `pm2 logs unduhstok-api` dan
`curl http://127.0.0.1:4000/api/v1/health`.

**Login sukses tapi langsung logout**
Cookie `Secure` tidak terkirim karena situs diakses via HTTP, atau `TRUST_PROXY`
salah. Pastikan HTTPS aktif dan `TRUST_PROXY=1`.

**Semua pengguna kena rate limit bersamaan**
`TRUST_PROXY` masih 0 sehingga `req.ip` = `127.0.0.1`. Set `TRUST_PROXY=1`,
lalu `pm2 reload unduhstok-api --update-env`.

**Frontend memanggil localhost**
`VITE_API_URL` salah saat build. Perbaiki `.env` lalu `bun run build` ulang
(Vite membakar nilai saat build).

**nginx 403 / tidak bisa baca file**
Permission `dist` tidak terbaca `www-data`. Jalankan
`chmod -R o+rX dist`.

**API gagal start: "Invalid environment variables"**
Pesan menyebut field yang salah. Perbaiki `.env`, lalu
`pm2 reload unduhstok-api --update-env`.

## 13. Backup database (disarankan)

```bash
sudo mkdir -p /var/backups/unduhstok
sudo crontab -e
```

Tambahkan (backup harian 02:00, simpan 14 hari):

```cron
0 2 * * * pg_dump "postgresql://unduhstok:PASSWORD@localhost:5432/unduhstok" | gzip > /var/backups/unduhstok/db-$(date +\%F).sql.gz
0 3 * * * find /var/backups/unduhstok -name 'db-*.sql.gz' -mtime +14 -delete
```

## Catatan skala

Rate limiter masih in-memory per proses. `instances: 1` di
`ecosystem.config.cjs` disengaja. Sebelum menaikkan instance/cluster, pindahkan
rate limit ke Redis agar batasnya konsisten lintas proses.
