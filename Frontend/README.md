# Saral Sewa Frontend (`Frontend/`)

Enterprise React 18 frontend for Saral Sewa built with Vite, React Router 6, TanStack Query 5, Axios, React Hook Form + Zod, and compiled Tailwind CSS 3. It preserves the original glassmorphism royal-blue design while adding real authentication and role-based portals backed by the Node.js API in `../server`.

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start Vite dev server at `http://localhost:5173` (proxies `/api` → `http://localhost:4000`) |
| `npm run build` | Production build to `dist/` with vendor chunks (`react`, `query`, `forms`) |
| `npm run preview` | Preview the production build at `http://localhost:4173` |
| `npm run lint` | ESLint (flat config) |
| `npm test` | Vitest component/unit tests (jsdom) |

## Environment

Copy `.env.example` to `.env`:

```env
VITE_API_BASE_URL=/api/v1
```

During development point it at the proxy path above (or an absolute API URL if CORS is configured). Tailwind is compiled through PostCSS — no CDN or mock engine is used in production.

## Structure

```
src/
  main.jsx, App.jsx        Providers (Theme, Toast, Confirm, Auth, Modal), QueryClient, Router
  styles/                  design-system.css (preserved legacy design tokens) + index.css (Tailwind layers)
  lib/                     env, apiClient (Axios + refresh handling), permissions, constants, formatters, errors, validators, queryKeys
  context/                 AuthContext (in-memory access token), Theme, Toast, Confirm, Modal
  components/
    ui/                    Modal, Button, Badge, Spinner, EmptyState, FormField, PageHeader, Pagination, ReasonModal
    layout/                Navbar, Footer, FloatingHelp, AppLayout
  features/
    auth/                  AuthModal (login / register / OTP / forgot / reset)
    marketplace/           Hero, ProviderDetailsModal
    bookings/              BookingModal, TrackingResult (+ StatusTimeline)
    help/                  HelpModal
    admin/                 AdminOverview, AdminUsers, AdminProviders, AdminBookings, AdminReviews, AdminDocuments, AdminCatalog, AdminSystem
  pages/                   HomePage, BookingsPage, TrackPage, NotificationsPage, ProfilePage, TechnicianPage, AdminPage, ForbiddenPage, NotFoundPage
  routes/                  ProtectedRoute (auth/role guard), AppRoutes
tests/                     Vitest setup + unit/component tests
```

## Routes and access

| Route | Access |
| --- | --- |
| `/` | Public storefront; booking/review actions require sign-in |
| `/track` | Public booking tracking by code (safe projection only) |
| `/bookings` | Customer only |
| `/technician` | Provider only |
| `/admin` | Admin only |
| `/notifications`, `/profile` | Any authenticated user |
| `*` | Not-found page |

`ProtectedRoute` shows a session spinner while auth bootstraps, opens the sign-in modal for anonymous visitors, and renders an Access Denied view for signed-in users with the wrong role. These guards are UX only — the backend enforces all permissions and ownership.

## Authentication flow

- Access tokens live in memory only (`AuthContext`), never in localStorage/sessionStorage.
- The refresh token is an `HttpOnly` cookie set by the API. On app start (and on a 401) `apiClient` calls `/auth/refresh-token` to obtain a new access token; concurrent 401s share one refresh request.
- Signing out calls `/auth/logout` and clears local auth state.
- Login, registration and password reset require the email OTP step. In development only, the OTP entry step shows a hint that the code is printed in the API console (`server/storage/dev-mail.log` / `npm run otp:last`); this hint is compiled out of production builds via `import.meta.env.DEV`.

## Feature overview

- **Customer**: hero search and city filter, categories and services, verified provider cards and details, booking modal with itemized pricing (base + NPR 150 visit + optional NPR 100 emergency), cash-only payment notice, booking management (tabs, expand details, cancel with reason, review completed jobs), public tracking timeline, notifications, profile and password change.
- **Provider**: dashboard overview (verification badge, rating, earnings, active/completed counts), assigned jobs with sequential status actions, availability slot management, private document upload/view/delete.
- **Admin**: KPI overview, users (search/filter/block-activate), provider approvals (approve/reject with reason), bookings (search/filter, cancel/force-complete), reviews moderation (show/hide), document verification (view file, verify/reject with note), catalog management (categories/services), exports (CSV/JSON) and audit logs.

## Tests

Vitest + Testing Library run in jsdom with `tests/setup.js`. Current suites cover permission helpers, formatters, phone validation, `ProtectedRoute` guards and `TrackingResult`/`StatusTimeline`.

```powershell
npm run lint
npm test
npm run build
```

## Notes

- Legacy prototype files were removed from the repository root; the React app in `Frontend/` and API in `../server` are the only application code.
- The UI works against the running API in `../server`. Use the root `../setup.bat` / `../run.bat` (Windows) or `../setup.sh` / `../run.sh` scripts to set up and start both apps together.
