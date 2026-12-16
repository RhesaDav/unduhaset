# Unduh Aset

Layanan paid downloader aset digital dengan dompet kredit, QRIS dinamis, dan panel admin.

## Stack

- **Frontend**: React, TypeScript, Vite, React Router, Tailwind CSS, shadcn/ui-style Radix primitives, TanStack Query, React Hook Form, Zod, Axios
- **Backend**: Node.js, Express 5, TypeScript, Prisma ORM, Zod, Helmet, CORS, Cookie-based JWT Auth
- **Database**: PostgreSQL (via Docker Compose)
- **Tooling**: Bun, ESLint, Prettier

The API uses Prisma ORM 6. The workspace pins the Prisma VS Code extension to its Prisma 6 language server so editor diagnostics match the installed CLI and client versions.

## Struktur Proyek

```
├── src/                     # React + Vite frontend
│   ├── components/          # Layout, UI, wallet, settings
│   ├── hooks/                # React hooks
│   ├── lib/                  # API client & helpers
│   ├── pages/                # Halaman aplikasi
│   └── types/                # API types
├── server/                  # Express API (auth, modules, middleware)
│   ├── config/               # Validasi environment
│   ├── lib/                  # Prisma client & provider clients
│   ├── middleware/           # Auth, RBAC, validation, error handling
│   ├── modules/              # Auth, downloads, wallet, products, referrals
│   └── tests/                # Unit tests
├── prisma/                  # Prisma schema, migrations & seed
├── dist/                    # Hasil build frontend
├── docker-compose.yml
├── .env.example
└── package.json
```

## Setup & Installation

1. **Copy environment variables:**

   ```bash
   cp .env.example .env
   ```

2. **Install dependencies:**

   ```bash
   bun install --frozen-lockfile
   ```

3. **Start PostgreSQL with Docker Compose:**

   ```bash
   docker compose up -d
   ```

4. **Generate Prisma client, run migrations, and seed the development database:**

   ```bash
   bun run db:generate
   bun run db:migrate
   bun run db:seed
   ```

   Seed account names and credentials come from `ADMIN_*` and `USER_*` in `.env`.
   Outside production, the seed creates a demo member; in production, set `ADMIN_EMAIL`
   and `ADMIN_PASSWORD` before running the seed. Running the seed updates these accounts
   to match the configured values.

   The seed creates the system roles `admin`, `merchant`, and `member`. Public registration assigns the `member` role. Demo accounts are only created outside production.

   For production seeding, set unique `ADMIN_EMAIL` and `ADMIN_PASSWORD` values in the deployment environment before running `bun run db:seed`. Production startup also requires a unique `JWT_SECRET` of at least 32 characters; the example placeholder is rejected. Set `TRUST_PROXY` to the number of trusted reverse proxies in front of the API when deployed behind one.

   The Compose database port binds to localhost. Change that deliberately if a remote host must connect, and use non-default database credentials outside local development.

## Development Commands

- `bun run dev` — Start both API (`http://localhost:4000`) and Web (`http://localhost:5173`) concurrently
- `bun run dev:api` — Start only the backend API
- `bun run dev:web` — Start only the Vite development server
- `bun run build` — Build frontend production ke `dist/`
- `bun run typecheck` — Typecheck frontend, backend, dan Prisma seed
- `bun run lint` — Run ESLint across the monorepo
- `bun run format` — Format code with Prettier
- `bun run db:studio` — Open Prisma Studio
- `bun run db:deploy` — Terapkan migrasi di production (`bun run db:migrate:deploy` alias)
- `bun run start` — Jalankan API menggunakan Bun

## Deployment

Panduan produksi (VPS, PM2, nginx, HTTPS untuk `unduhaset.my.id`) ada di
[DEPLOYMENT.md](DEPLOYMENT.md). Ringkasnya: API berjalan di PM2 sebagai
`unduhaset-api` pada port `4000`, frontend statis dari `dist/` disajikan nginx,
dan keduanya berada di domain yang sama sehingga `VITE_API_URL=/api/v1`.

