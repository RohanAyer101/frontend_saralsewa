# Saral Sewa — Migration & System Design Plan

## 1. What Saral Sewa is

**Saral Sewa (सरल सेवा)** is a Nepal-focused, three-sided home-services marketplace. Its goal is to make booking a trusted local technician as simple as ordering a ride:

- **Customers** search standardized plumbing, electrical, appliance and carpentry services; compare CTEVT-verified technicians; book with transparent NPR pricing; track the job; pay after service; and review the technician.
- **Technicians / providers** receive assigned jobs, move them through an on-site workflow, manage availability slots, upload citizenship/CTEVT credentials and track earnings.
- **Admins** govern users, approve providers, verify documents, manage bookings and reviews, maintain the service catalog and export platform data.

Local differentiators: CTEVT verification, NPR pricing, Kathmandu/Lalitpur/Bhaktapur/Pokhara coverage, a 45-minute emergency option, Call/WhatsApp contact, and Nepali payment methods.

## 2. How the prototype was built

The existing code is a **demo-first prototype that was progressively wrapped in React**:

- `js/views/*.js`, `js/components.js` and `js/store.js` are an earlier string-template/vanilla-JS version.
- `js/react-app.jsx` is an earlier React + Babel standalone prototype and is currently unused.
- The active legacy app is `index.html` / `admin.html` → `js/react-app.js` → `js/components/*` + `js/context/AppContext.js`. It uses global UMD React and `React.createElement`, not a build pipeline.
- `js/api.js` is both the API client and an in-browser backend: a localStorage mock database with a "live vs mock" switch.
- `package.json` listed Vite and Tailwind, but the scripts only started a Python static server. Tailwind was loaded from a CDN.
- The real backend contract is the Java/Spring API mirrored in `js/constants.js`: user API on `8082`, admin API on `9090`. That backend is not in this workspace.

The visual design is preserved: royal blue `#1E3A8A`, Inter/Outfit, glassy cards, rounded modals, emoji iconography, light/dark themes and responsive layouts.

### Current problems that drive the redesign

| Area | Legacy state |
|---|---|
| Admin/technician access | Navbar "switch mode" automatically sets a default admin/provider user and mock tokens. `/admin` and `/technician` routes have no guard. |
| Login | Mock OTP is always `123456`; passwords are not actually checked; registration trusts a client-supplied role. |
| Sessions | Access/refresh tokens and full user data live in localStorage; logout does not revoke anything. |
| API trust | Live API failure silently falls back to mock data. The client sends total price, status, customer ID and provider ID. |
| Privacy | Anyone can look up a 4-digit booking code and receive the full booking record. Profile/admin endpoints are vulnerable to IDOR. |
| Data | Components read and mutate localStorage directly. Users can configure arbitrary API URLs from the UI. Documents are arbitrary URLs. |
| Code quality | Two parallel implementations, large monolithic components, inconsistent endpoint names, no tests, no build/lint setup. |

## 3. Decisions locked for the migration

- **Database:** SQLite with Prisma for now. Schema and queries are written so moving to PostgreSQL later is straightforward.
- **Login:** password + real email OTP on every login, plus OTP for registration and password reset. No hardcoded OTP, no OTP in API responses.
- **RBAC:** three roles — `CUSTOMER`, `PROVIDER`, `ADMIN`. Single admin role, implemented through permissions rather than scattered role checks.
- **Payments:** cash only for now. Keep the price breakdown, remove eSewa/Khalti/Fonepay UI until real gateways exist. Do not fake "paid" statuses.
- **Documents:** real private file uploads, not URLs.
- **Backend:** fresh Node.js implementation replacing the two Java services, using the existing `/api/v1` domain vocabulary where sound. The Node service exposes both user and admin routes.

## 4. Target system design

```text
React SPA (Vite, :5173)
        │  /api/v1  — Bearer access token + HttpOnly refresh cookie
        ▼
Node.js / Express modular monolith (:4000)
  ├─ Auth + RBAC middleware + ownership policies + audit logging
  ├─ Modules: users, catalog, providers, slots, bookings, reviews,
  │           documents, notifications, admin, audit
  ├─ Prisma ── SQLite now ──▶ PostgreSQL for production
  ├─ Nodemailer ── console transport in development / real SMTP in production
  └─ Private file storage (local disk now, S3-compatible adapter later)
```

### Authentication and security

- **Registration:** customer or provider only. Provider registration also collects trade/category and experience. New providers start `PENDING`; they are never auto-approved.
- **Login:** verify email + password → generate and email a login OTP → verify OTP → issue tokens.
- **OTP handling:** cryptographically random 6 digits, stored hashed, 10-minute expiry, max attempts, single use, resend cooldown. Development OTPs are printed by the server's console mail transport; tests use a memory transport.
- **Tokens:** short-lived access JWT kept in memory; opaque refresh token stored hashed in the database and sent as an `HttpOnly`, `SameSite=Lax`, `Secure`-in-production cookie. Refresh rotates tokens and detects reuse. Logout and password changes revoke sessions.
- **Request security:** password hashing with bcrypt, Zod validation, Helmet, restricted CORS, body-size limits, rate limits on login/OTP/reset/tracking, Origin checks on cookie endpoints, and structured errors that do not leak internals.
- **No client-side authority:** prices, fees, totals, statuses, ownership, roles and provider approval are decided on the server. Frontend guards only control what the user sees.
- **Dev setup:** Vite proxies `/api` to the Node server, so browser and API are same-origin in development and production.

### RBAC model

Permissions are seeded into `roles`, `permissions` and `role_permissions`. Backend routes use `authenticate` → `authorize(permission)` → ownership check in the service layer.

| Capability | Customer | Provider | Admin |
|---|---|---|---|
| Browse catalog and verified providers | Public | Public | Public |
| Create booking, cancel own confirmed booking, review own completed booking | ✓ | — | — |
| View/update own profile, own notifications | ✓ | ✓ | ✓ |
| Assigned jobs and allowed status transitions | — | ✓ | via admin actions |
| Manage own slots, documents and provider dashboard | — | ✓ | — |
| User block/unblock, provider approval, booking governance, review moderation | — | — | ✓ |
| Document verification, catalog management, statistics, exports, audit log | — | — | ✓ |

Admin accounts are created by seed/CLI, not by public registration or a role dropdown. Ownership checks ensure a provider only sees assigned jobs and a customer only sees their own bookings.

### Booking and domain rules

- Server-side pricing: base price from the service, visit fee and emergency fee from server config; client sends only `serviceId`, optional `providerId`, schedule, address, notes, emergency flag and payment method.
- Provider assignment: direct hire uses the chosen approved provider; service booking auto-assigns an approved, active provider in the same category, preferring the customer's city, then lower active workload and higher rating.
- Status machine:
  - Provider: `CONFIRMED → ON_THE_WAY → IN_PROGRESS → COMPLETED`
  - Customer: cancel only while `CONFIRMED`
  - Admin: cancel non-terminal bookings or force-complete
- Slots are validated for ownership, future time and overlap; if a slot is attached to a booking it is reserved transactionally and released on cancellation.
- Reviews: one per completed booking, only by its customer. Admin deletion is a soft delete; provider ratings are calculated from visible reviews.
- Booking codes are longer random codes. Public tracking returns a safe projection only: status, service, schedule, provider display info, total and payment method. Customer address, phone, email and notes are never exposed publicly.
- Cash is the only payment method recorded. No payment gateway state is simulated.
- Money is stored as integer NPR; all timestamps are UTC and displayed in `Asia/Kathmandu`.

### Data model

`User`, `Role`, `Permission`, `RolePermission`, `RefreshToken`, `OtpToken`, `ProviderProfile`, `Category`, `Service`, `Slot`, `Booking`, `BookingStatusHistory`, `Review`, `Document`, `Notification`, `AuditLog`.

SQLite/Prisma notes: UUID string IDs, unique constraints, foreign keys and transactions; status-like fields are validated strings because SQLite has limited enum support. WAL mode enabled.

## 5. Folder structure

### `Frontend/`

```text
Frontend/
├─ public/
├─ src/
│  ├─ app/                 # App.jsx, router.jsx, queryClient.js, ErrorBoundary.jsx
│  ├─ assets/
│  ├─ components/
│  │  ├─ ui/               # Button, Input, Select, Modal, Badge, Card, DataTable,
│  │  │                    # Tabs, Toast, ConfirmDialog, EmptyState, Spinner, Pagination
│  │  └─ layout/           # AppLayout, Navbar, Footer, MobileDrawer, PortalLayout
│  ├─ features/
│  │  ├─ auth/             # api, hooks, schemas, Login/Register/Otp/Reset forms
│  │  ├─ marketplace/      # marketplace API, hooks, cards, filters
│  │  ├─ bookings/         # booking modal, tracking, customer/provider/admin booking pieces
│  │  ├─ providers/        # directory, portfolio modal, provider dashboard, slots, documents
│  │  ├─ catalog/          # customer catalog + admin catalog management
│  │  ├─ reviews/
│  │  ├─ notifications/
│  │  ├─ profile/
│  │  ├─ admin/            # dashboard cards, approvals, users, reviews, credentials, reports
│  │  └─ help/
│  ├─ pages/               # route-level pages, including pages/admin/*
│  ├─ routes/              # route config, RequireAuth, RequirePermission, RedirectIfAuthed
│  ├─ context/             # AuthContext, ThemeContext, ToastContext, ModalContext, ConfirmContext
│  ├─ hooks/               # useTheme, useToast, useDebounce, useConfirm, usePagination
│  ├─ lib/                 # apiClient, queryKeys, permissions, constants, formatters, env
│  ├─ styles/              # index.css, tokens.css, ported legacy design-system styles
│  └─ main.jsx
├─ tests/
├─ .env.example
├─ eslint.config.js
├─ .prettierrc
├─ tailwind.config.js
├─ postcss.config.js
├─ vite.config.js
├─ jsconfig.json
├─ index.html
└─ package.json
```

Frontend stack: React 18, Vite, React Router, TanStack Query for server state, Axios, React Hook Form + Zod, Tailwind compiled locally. Auth/theme/toast/modal are small focused contexts. No mock engine and no silent fallback to fake data.

### `server/`

```text
server/
├─ prisma/
│  ├─ schema.prisma
│  ├─ migrations/
│  └─ seed.js
├─ src/
│  ├─ config/              # env (Zod-validated), constants, logger, prisma client
│  ├─ modules/
│  │  ├─ auth/             # routes, controller, service, repository, validation, token/otp helpers
│  │  ├─ users/
│  │  ├─ providers/
│  │  ├─ catalog/          # categories + services
│  │  ├─ slots/
│  │  ├─ bookings/         # pricing.js, booking-state-machine.js, service, repository
│  │  ├─ reviews/
│  │  ├─ documents/        # upload metadata, verification, authorized file streaming
│  │  ├─ notifications/
│  │  ├─ admin/            # stats, governance actions, exports
│  │  └─ audit/
│  ├─ middleware/          # authenticate, authorize, validate, upload, rateLimit,
│  │                       # requestId, errorHandler, notFound
│  ├─ policies/            # permissions.js, rolePermissions.js, ownership.js
│  ├─ infra/               # mailer, local storage adapter, password hashing, CSV
│  ├─ utils/               # ApiError, asyncHandler, response envelope, pagination, dates
│  ├─ routes/index.js
│  ├─ app.js
│  └─ server.js
├─ tests/
│  ├─ unit/                # pricing, state machine, permissions, OTP
│  ├─ integration/         # auth, RBAC/IDOR, bookings, uploads, admin
│  └─ helpers/
├─ storage/private/        # gitignored document uploads
├─ docs/openapi.yaml
├─ .env.example
├─ eslint.config.js
├─ .prettierrc
├─ package.json
└─ README.md
```

Each module follows the same thin-controller → service → repository pattern. Business rules live in services, not controllers. API responses use one envelope and real HTTP status codes; Swagger is served from `/api-docs`.

### API shape

- Keep `/api/v1/...` and `/api/v1/admin/...` namespaces.
- Replace insecure ID-in-URL self-service routes (`/bookings/customer/{id}`, `/notifications/user/{id}`, `/users/{id}` for profile updates) with token-scoped routes such as `/bookings`, `/notifications`, `/users/me`.
- Auth: `/auth/register`, `/auth/verify-otp`, `/auth/resend-otp`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/change-password`, `/auth/me`.
- Admin operations remain explicit: `/admin/users/:id/status`, `/admin/providers/:id/approval`, `/admin/bookings/:id/cancel`, `/admin/bookings/:id/complete`, `/admin/reviews/:id`, `/admin/documents/:id/verification`, `/admin/categories`, `/admin/services`, `/admin/stats/summary`, `/admin/exports/...`, `/admin/audit-logs`.
- Document downloads go through an authenticated endpoint; files are never publicly served.

## 6. Feature parity and intentional UI changes

All existing features stay, but the following changes are required by the new security model:

- **Navbar:** portal links reflect the signed-in role. No one-click admin/technician sign-in.
- **Auth modal:** keeps login → OTP → verification, registration and reset flows. Demo quick-fill buttons and displayed demo OTPs are removed. Provider registration adds trade/category and experience.
- **Remove:** Mock/Live API config modal, mock fallback, client-side "Reset Demo DB" button, and the tracking simulator. Demo data is restored with a dev CLI command.
- **Payments:** cash-only selector; online wallet cards and fake Fonepay QR are removed.
- **Tracking:** real status only; provider/admin actions drive progress. Longer code, limited public data.
- **Documents:** provider uploads a real file; admin views it through an authorized download.
- **Admin:** fixed status/approval field mappings; a read-only Audit Log tab; exports generated on the server; same console layout, KPI cards, tabs and tables.
- **Design:** same colors, typography, cards, spacing, modals, dark mode and responsive layout. Tailwind is compiled instead of CDN-loaded, and shared UI primitives improve accessibility and consistency.

## 7. Migration plan

| Phase | Work | Done when |
|---|---|---|
| 0. Contract baseline | Capture OpenAPI JSON from the running Java services if strict compatibility is needed; screenshot current screens in light/dark and mobile; freeze design tokens and feature list. | Contract and visual baseline are documented. |
| 1. Scaffold & database | Create `Frontend/` and `server/`; configure Vite, Tailwind, ESLint/Prettier, env validation, Prisma SQLite schema/migrations/seed, OpenAPI skeleton. | Both apps start; `/health` works; seeded database exists. |
| 2. Backend auth & RBAC | Implement registration/OTP/login/refresh/logout/reset, token rotation, rate limits, audit logging, permission middleware, ownership policies, `/users/me`. | Auth and RBAC/IDOR tests pass; admin APIs reject non-admins. |
| 3. Backend domain | Implement catalog, providers, slots, private uploads, booking pricing/state machine/assignment, reviews, notifications, admin governance, stats, exports, Swagger. | Integration tests cover the full customer/provider/admin lifecycle. |
| 4. Frontend foundation | Set up app providers, router/guards, API client with refresh handling, design tokens, UI primitives, layout/navbar/footer/hero and auth flow. | Marketplace shell matches the current design; login works against the real Node API. |
| 5. Customer portal | Marketplace, booking modal, tracking, my bookings, reviews, profile, notifications, help. | Customer journey passes against the live Node API. |
| 6. Provider portal | Dashboard, job transitions, slots, private document uploads, pending-approval state. | Provider journey passes, including admin approval and document verification. |
| 7. Admin console | KPI cards, users, approvals, bookings, reviews, credentials, catalog, exports, audit. Tabs are permission-gated. | Admin journey passes; non-admin access returns 403/redirect. |
| 8. Hardening & cutover | Security and accessibility pass, responsive checks, route-level code splitting, remove mock/legacy files and unused vendor bundles, update README/scripts, final parity review. | No localStorage auth, no mock code, no dead entry points; all acceptance tests pass. |

Testing and quality gates: Vitest + Supertest on the backend, Vitest + React Testing Library on the frontend, ESLint/Prettier, and a security checklist covering auth, RBAC, IDOR, uploads, exports and rate limiting.

## 8. Notes and future work

1. **OpenAPI exports:** the running Java Swagger services were not reachable during planning. The Node backend implements a clean contract under the same `/api/v1` namespaces. If strict Java-contract parity is needed, export `/v3/api-docs` JSON from both services and map any remaining differences.
2. **SMTP:** development uses the console mail transport (OTP printed in the API console). Production requires `MAIL_TRANSPORT=smtp` and SMTP credentials.
3. **Auto-assignment:** same service category, prefer customer city, then lowest active workload and highest rating.
4. **Production database:** SQLite is used for development and early demos. PostgreSQL is recommended before real launch.
5. **Payments:** cash only. eSewa/Khalti/Fonepay integration is a future phase requiring merchant credentials and callback handling.
