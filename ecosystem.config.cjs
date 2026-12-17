/**
 * PM2 config untuk deployment VPS (tanpa Docker).
 *
 * Pemakaian di server:
 *   pm2 start ecosystem.config.cjs --env production
 *   pm2 save
 *   pm2 startup           # ikuti instruksi yang dicetak
 *
 * Catatan:
 * - Frontend TIDAK dijalankan PM2; ia file statis yang disajikan nginx.
 * - instances sengaja 1 karena rate limiter masih in-memory (per proses).
 *   Naikkan ke lebih dari 1 hanya setelah rate limiter dipindah ke Redis.
 * - NODE_ENV=production di sini menang atas isi .env (dotenv tidak menimpa
 *   environment yang sudah ada), jadi pastikan sisa variabel ada di .env root.
 * - Jika PM2 tidak menemukan `bun` (ENOENT), jalankan dengan path absolut:
 *   BUN_BIN="$(which bun)" pm2 start ecosystem.config.cjs --env production
 */
const path = require('node:path');

module.exports = {
  apps: [
    {
      name: 'unduhaset-api',
      cwd: __dirname,
      script: 'server/index.ts',
      interpreter: process.env.BUN_BIN || 'bun',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '350M',
      kill_timeout: 8000,
      wait_ready: false,
      env: {
        NODE_ENV: 'production',
        PORT: 4000,
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 4000,
      },
      out_file: path.join(__dirname, 'logs/api-out.log'),
      error_file: path.join(__dirname, 'logs/api-err.log'),
      merge_logs: true,
      time: true,
    },
  ],
};
