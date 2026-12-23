# Saral Sewa API (`server/`)

Modular Node.js + Express backend for Saral Sewa with Prisma, SQLite (PostgreSQL-ready schema), JWT + rotating refresh sessions, email OTPs, RBAC, private document storage and audit logging.

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start API with `node --watch` on `PORT` (default 4000) |
| `npm start` | Start API in production mode |
| `npm run prisma:generate` | Generate Prisma client |
| `npm run prisma:migrate` | Create/apply dev migrations |
| `npm run prisma:deploy` | Apply committed migrations |
| `npm run db:seed` | Seed roles/permissions, catalog, demo users, slots, bookings |
| `npm run db:reset` | Reset database and re-run seed (destructive) |
| `npm run otp:last` | Print the latest development OTP from `storage/dev-mail.log` |
| `npm run mail:verify` | Verify SMTP login (and optionally send a test email) |
| `npm run lint` | ESLint |
| `npm run format` | Prettier check |
| `npm test` | Unit + integration tests (`node --test`, serial) |

## Environment

Copy `.env.example` to `.env`. Key variables:

- `PORT`, `NODE_ENV`, `CLIENT_ORIGIN` (CORS allow-list)
- `DATABASE_URL` — `file:./dev.db` locally; a PostgreSQL URL works after switching the Prisma provider/datasource
- `JWT_ACCESS_SECRET`, `JWT_ACCESS_TTL`, `REFRESH_TOKEN_TTL_DAYS`
- `OTP_SECRET`, `OTP_TTL_MINUTES`, `OTP_MAX_ATTEMPTS`, `OTP_RESEND_COOLDOWN_SECONDS`
- `BCRYPT_ROUNDS`
- `MAIL_TRANSPORT=console|smtp`, `MAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`
- `STORAGE_DIR` (default `storage/private`), `MAX_UPLOAD_MB` (default 5)
- `VISIT_FEE=150`, `EMERGENCY_FEE=100`

Environment variables are validated with Zod at boot; in production replace all example secrets and set `MAIL_TRANSPORT=smtp`.

### Gmail SMTP

1. Enable 2-Step Verification on the Google account.
2. Create a 16-character App Password at Google Account → Security → App passwords.
3. Update `server/.env`:

```env
MAIL_TRANSPORT=smtp
MAIL_FROM="Saral Sewa <your-account@gmail.com>"
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=your-account@gmail.com
SMTP_PASS=your-16-character-app-password
```

4. Verify the connection and optionally send a test email:

```powershell
npm run mail:verify
npm run mail:verify -- your-email@example.com
```

## Structure

```
prisma/            schema.prisma, migrations, seed.js
docs/openapi.yaml  OpenAPI 3 specification (served at /api-docs)
scripts/           developer utilities (show-last-otp.js)
src/
  app.js           Express app wiring (exported for supertest)
  server.js        HTTP listener
  config/          env, constants (roles/permissions/statuses), prisma, paths
  infra/           otp, tokens, password, mailer
  middleware/      authenticate, authorize, requireRole, validate, rate limits, error handling
  modules/
    auth/          register, login, verify-otp, resend-otp, refresh-token, logout, forgot/reset/change password
    users/         /users/me profile
    catalog/       public categories & services
    providers/     public providers, dashboard, slot availability
    slots/         provider slot CRUD
    documents/     private uploads and streaming
    bookings/      pricing, state machine, auto-assignment, tracking, reviews
    reviews/       public provider reviews
    notifications/ user notifications
    admin/         stats, users, providers, bookings, reviews, documents, catalog, exports, audit
    audit/         audit log writer
  routes/          /api/v1 router
  utils/           ApiError, http helpers, serializers (CSV), Kathmandu date helpers
tests/
  unit/            pricing, state machine, OTP/token helpers, dates, constants
  integration/     supertest end-to-end API suite against an isolated test.db
```

## API conventions

- Base path: `/api/v1`
- Success envelope: `{ "success": true, "message": "...", "data": ... }`
- Error envelope: `{ "success": false, "message": "...", "code": "...", "details"?: [...] }`
- Paged admin lists: `data = { items, pagination: { page, limit, total, totalPages } }`
- Auth flow:
  1. `POST /auth/login` or `POST /auth/register` → `{ email, maskedEmail, purpose, ... }` and an OTP email is sent.
  2. `POST /auth/verify-otp` with `{ email, purpose, code }` → `{ accessToken, user }` and sets the `saral_refresh` cookie.
  3. Send `Authorization: Bearer <accessToken>` on API calls.
  4. `POST /auth/refresh-token` rotates the cookie and returns a new access token; reuse of an old refresh token revokes the account's sessions.
  5. `POST /auth/logout` revokes the session and clears the cookie.
- Public tracking (`GET /bookings/track/:code`) returns a safe projection: no address, notes, phone, email or internal IDs.

See `docs/openapi.yaml` (Swagger UI at `/api-docs`) for endpoint details and schemas.

## Auth, RBAC and OTP details

- OTPs are cryptographically random 6 digits, stored as HMAC-SHA256 hashes bound to email + purpose, expire in 10 minutes, allow 5 attempts, are single-use and have a resend cooldown. Responses never contain the OTP.
- Access tokens are short-lived JWTs containing `sid` (refresh-session id). `authenticate` rejects tokens whose session was revoked or whose account is not `ACTIVE`.
- Refresh tokens are 48 random bytes, stored only as SHA-256 hashes, rotated on every refresh, with reuse detection.
- Permissions are seeded into `roles`, `permissions` and `role_permissions` from `src/config/constants.js`. Roles: `CUSTOMER`, `PROVIDER`, `ADMIN`; admin holds all permissions.
- Route guards: `authenticate` → `authorize(PERMISSION)` → service-level ownership/state checks. Examples: customers can only read/cancel/review their own bookings; providers can only progress jobs assigned to them and manage their own slots/documents; only admins can access `/admin/*` or stream other users' documents.

## Bookings and business rules

- Server-side pricing: `basePrice + VISIT_FEE + (isEmergency ? EMERGENCY_FEE : 0)`. Client-supplied prices are ignored.
- Payment is cash only (`paymentMethod: CASH`); completing a job marks payment `COLLECTED`.
- Auto-assignment picks an approved, active provider in the service category, preferring same city, lower active workload and higher rating. Optional `providerId`/`slotId` must match category and availability.
- Slot reservation is transactional; cancelling a booking releases its slot.
- State machine: `CONFIRMED → ON_THE_WAY → IN_PROGRESS → COMPLETED`; `CANCELLED` allowed for customers only while `CONFIRMED`, and for admins on active bookings. Terminal states are final.
- Reviews are allowed once per booking, only by the owning customer after `COMPLETED`, and update the provider's public rating.
- Booking codes are `BK-` + 8 random hex characters.

## Uploads

- Accepted types: PDF, JPG, PNG, WEBP up to `MAX_UPLOAD_MB` (default 5 MB).
- Files are stored under `STORAGE_DIR/documents/` with generated names (never user paths) and served through `GET /documents/:id/file` with `Cache-Control: private` only to the owner or an admin with document permissions.
- Verified documents cannot be deleted by providers.

## Tests

`npm test` runs unit tests and the supertest integration suite. The integration suite sets `NODE_ENV=test`, `DATABASE_URL=file:./test.db`, `STORAGE_DIR=storage/test-private`, low bcrypt rounds and zero OTP cooldown **before** importing app modules, resets/seeds only `prisma/test.db`, reads OTPs from the in-memory `mailOutbox`, and removes test artifacts afterwards. Your development `prisma/dev.db` and storage are not touched.

## Production checklist

- Use strong random `JWT_ACCESS_SECRET` and `OTP_SECRET`; set `NODE_ENV=production` (enables `Secure` cookies) and serve over HTTPS.
- Configure SMTP (`MAIL_TRANSPORT=smtp`) so OTP emails are actually delivered.
- Point Prisma at PostgreSQL (change provider and `DATABASE_URL`, run migrations) if moving beyond SQLite.
- Put uploaded private storage on a non-public volume with backups; keep `storage/` out of any static web server.
- Run behind a reverse proxy with TLS and review CORS `CLIENT_ORIGIN`.
