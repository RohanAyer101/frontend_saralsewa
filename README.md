# Saral Sewa (सरल सेवा)

Saral Sewa is an on-demand home services platform for Nepal (Kathmandu, Lalitpur, Bhaktapur & Pokhara). It connects customers with verified plumbers, electricians, appliance technicians and carpenters, gives providers a job execution portal, and gives administrators a full governance console.

The production application lives in two folders:

| Folder | Stack | Purpose |
| --- | --- | --- |
| `Frontend/` | React 18, Vite, React Router 6, TanStack Query 5, Axios, React Hook Form + Zod, compiled Tailwind CSS 3 | Customer storefront, provider portal, admin console |
| `server/` | Node.js, Express 4, Prisma 6, SQLite (PostgreSQL-ready schema), JWT + opaque refresh sessions | REST API, authentication, RBAC, private uploads, audit trail |

The repository root contains automatic setup and start scripts for both apps:

| Script | Platform | Purpose |
| --- | --- | --- |
| `setup.bat` / `setup.sh` | Windows / macOS, Linux, Git Bash | Idempotent setup: creates `.env` files only when missing, installs dependencies, applies Prisma migrations, and seeds a brand-new database |
| `run.bat` / `run.sh` | Windows / macOS, Linux, Git Bash | Starts the backend and frontend dev servers and opens the landing page in your browser |

See [`plan.md`](./plan.md) for the full migration and system design.

---

## Quick start

Prerequisites: Node.js 20+ and npm.

### Automatic setup and start

Windows:

```bat
setup.bat
run.bat
```

macOS / Linux / Git Bash:

```sh
chmod +x setup.sh run.sh
./setup.sh
./run.sh
```

`setup` is safe to run repeatedly: existing `.env` files and an existing database are preserved, and the demo seed runs only when the database does not exist yet. `run` starts both dev servers and opens `http://localhost:5173` when the frontend is ready.

### Manual setup (optional)

#### 1. Start the API (`server/`)

```powershell
cd server
npm install
Copy-Item .env.example .env   # first time only; edit secrets as needed
npx prisma generate
npx prisma migrate deploy     # or: npm run prisma:migrate (dev)
npm run db:seed               # demo accounts, catalog, sample bookings
npm run dev                   # http://localhost:4000
```

Swagger UI: `http://localhost:4000/api-docs` · Health: `http://localhost:4000/api/v1/health`

#### 2. Start the web app (`Frontend/`)

```powershell
cd Frontend
npm install
Copy-Item .env.example .env   # VITE_API_BASE_URL=/api/v1
npm run dev                   # http://localhost:5173 (proxies /api to :4000)
```

#### 3. Sign in

Every login requires the account password **and** a real 6-digit email OTP.

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@saralsewa.np` | `Admin@12345` |
| Customer | `aarav@example.com` | `Customer@12345` |
| Provider (approved) | `ram@example.com` | `Provider@12345` |
| Provider (approved) | `sita@example.com` | `Provider@12345` |
| Provider (approved) | `bikash@example.com` | `Provider@12345` |
| Provider (approved) | `gita@example.com` | `Provider@12345` |
| Provider (pending approval) | `nabin@example.com` | `Provider@12345` |

In development (`MAIL_TRANSPORT=console`) the OTP is printed in the API console and appended to `server/storage/dev-mail.log`. You can also run:

```powershell
cd server
npm run otp:last
```

OTPs are never returned by any API response. Production uses SMTP configured through server environment variables; Gmail SMTP setup and verification steps are in [`server/README.md`](./server/README.md#gmail-smtp).

---

## Roles and portals

- **Customer** — browse catalog and verified providers, book with server-calculated pricing (base price + NPR 150 visit fee + optional NPR 100 emergency fee), pay cash on service, track bookings publicly by code, cancel confirmed bookings, review completed jobs, manage profile and notifications.
- **Provider** — dashboard with earnings and ratings, assigned job workflow (`CONFIRMED → ON_THE_WAY → IN_PROGRESS → COMPLETED`), availability slots, private verification document uploads. Pending/rejected providers cannot manage slots and are not listed publicly.
- **Admin** — platform KPIs, user blocking, provider approval/rejection, booking oversight, review moderation, document verification, catalog CRUD, CSV/JSON exports and audit logs. `/admin` is inaccessible without an authenticated admin session.

Frontend route guards are UX only; every permission and ownership rule is enforced by the backend.

## Security highlights

- Passwords hashed with bcrypt; login, registration and password reset protected by hashed single-use email OTPs with expiry, attempt limits and resend cooldown.
- Short-lived JWT access token kept in memory only, bound to a refresh-session row.
- Refresh token is an opaque random value stored hashed and sent in an `HttpOnly`, `SameSite=Lax`, `Secure`-in-production cookie scoped to `/api/v1/auth`; refresh rotation includes reuse detection that revokes the account's sessions.
- Logout, password reset and password change revoke sessions immediately; blocked accounts lose access at once.
- RBAC backed by seeded `roles`, `permissions` and `role_permissions` tables, enforced by `authenticate → authorize(permission) → ownership checks`.
- Uploads are validated (PDF/JPG/PNG/WEBP, size limit), stored privately outside the public web root, and streamed only to the owner or an authorized admin.
- Helmet, CORS allow-list, rate limiting on auth endpoints, Zod request validation, centralized error handling, audit logging of sensitive admin/auth actions.
- Cash is the only payment method; no simulated "paid" states or wallet integrations.

## Tests and quality checks

```powershell
# Backend: unit + integration tests (separate test.db, never touches dev.db)
cd server
npm run lint
npm test

# Frontend: unit/component tests, lint, production build
cd Frontend
npm run lint
npm test
npm run build
```

More detail: [`server/README.md`](./server/README.md) · [`Frontend/README.md`](./Frontend/README.md)
