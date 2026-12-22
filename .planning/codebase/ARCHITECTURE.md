---
last_mapped_commit: 2db8d4bddc12d4e43ec5b474846d3309d402a61b
last_mapped_at: 2026-12-22
---
<!-- refreshed: 2026-12-22 -->
# Architecture

**Analysis Date:** 2026-12-22

## System Overview

```text
┌──────────────────────────────────────────────────────────────────────┐
│                     Presentation Layer (React 19 SPA)                │
├──────────────────────┬───────────────────────┬───────────────────────┤
│   Shell & Routing    │   Feature Pages (19)  │   Shared Components   │
│  `src/App.jsx`       │  `src/pages/*.jsx`    │  `src/components/`    │
│  `src/components/    │  (lazy-loaded except  │  `common/GpsMap.jsx`  │
│   layout/`           │   Login & Register)   │  `LocationSearch.jsx` │
└──────────┬───────────┴───────────┬───────────┴───────────┬───────────┘
           │                       │                       │
           ▼                       ▼                       ▼
┌──────────────────────────────────────────────────────────────────────┐
│                     Client State & Context Layer                     │
│  `src/context/AuthContext.jsx`  ·  `src/context/WalletContext.jsx`   │
│  `src/context/ThemeContext.jsx` ·  `src/context/LanguageContext.jsx` │
└──────────────────────────────┬───────────────────────────────────────┘
                               │
                               ▼
┌──────────────────────────────────────────────────────────────────────┐
│                       Data Access / Service Layer                    │
│  `src/services/bookingService.js`  ·  `equipmentService.js`          │
│  `src/services/walletService.js`   ·  `notificationService.js`       │
│  Static demo fallback: `src/data/mockDB.js`                          │
└──────────────────────────────┬───────────────────────────────────────┘
                               │
                               ▼
┌──────────────────────────────────────────────────────────────────────┐
│                 Firebase Backend & External Browser APIs             │
│  Firebase Auth + Cloud Firestore (`src/firebase.js`, `firestore.rules`)│
│  Open-Meteo Weather · OSM Nominatim · Leaflet Tiles · TF.js MobileNet│
│  Browser `localStorage` (theme, lang, FinancialPlanning ledger)      │
└──────────────────────────────────────────────────────────────────────┘
```

## Component Responsibilities

| Component | Responsibility | File |
|-----------|----------------|------|
| App Bootstrap | Mounts React root, global CSS, context provider hierarchy, and `ToastContainer` | `src/main.jsx` |
| Router & Role Guard | Defines 19 routes, lazy-loads 17 authenticated pages via `React.lazy`/`Suspense`, enforces `ProtectedRoute` role checks, and toggles role CSS theme class (`theme-{role}`) | `src/App.jsx` |
| Layout Shell | Responsive sticky sidebar drawer with role-filtered navigation and top navbar with language/theme toggles, unread notification badge, and live wallet balance chip | `src/components/layout/Sidebar.jsx`, `src/components/layout/Navbar.jsx` |
| Auth Context | Manages Firebase Auth session (`onAuthStateChanged`), loads `users/{uid}` profile, ensures wallet document exists, handles atomic `register` batch (user + wallet) with Auth rollback on failure | `src/context/AuthContext.jsx` |
| Wallet Context | Subscribes to live Firestore wallet balance and transactions for the signed-in UID; exposes validated `addFunds`, `spendFunds`, `requestPayout`, and `payForRental` helpers with toast feedback | `src/context/WalletContext.jsx` |
| Theme & i18n Contexts | Persist light/dark mode (`gramai_theme`) and EN/MR/HI language (`gramai_lang`) in `localStorage` and expose `toggleTheme` / `t(key)` | `src/context/ThemeContext.jsx`, `src/context/LanguageContext.jsx` |
| Firebase Singleton | Initializes Firebase app from `VITE_FIREBASE_*` env vars and exports `auth` and `db` singletons | `src/firebase.js` |
| Service Modules | Encapsulate all Firestore queries, real-time `onSnapshot` listeners, input normalization, `writeBatch`, and `runTransaction` calls for bookings, equipments, wallets, and notifications | `src/services/bookingService.js`, `src/services/equipmentService.js`, `src/services/walletService.js`, `src/services/notificationService.js` |
| Security Rules | Enforces schema validation, field immutability, booking state transitions, atomic wallet ledger consistency, and owner-scoped PII isolation server-side on Spark plan | `firestore.rules` |
| Shared Widgets | Interactive Leaflet map with Esri/OSM layers & animated tractor marker, debounced Nominatim geocoding search, and pulse loading skeleton | `src/components/common/GpsMap.jsx`, `src/components/common/LocationSearch.jsx`, `src/components/common/Skeleton.jsx` |
| Static Mock Data | Provides static datasets for non-Firestore pages and demo charts/lists (farmers, providers, tractors, bookings, schemes, diseases, transactions, notifications, reviews, cropEstimates) | `src/data/mockDB.js` |

## Pattern Overview

**Overall:** Serverless Client-Side SPA (React + Vite) backed directly by Firebase Auth & Cloud Firestore (Spark Plan — no custom backend server or Cloud Functions)

**Key Characteristics:**
- **Direct-to-Firestore with strict Security Rules:** All transactional data (`users`, `equipments`, `bookings`, `wallets/{uid}/transactions`, `notifications`) is read/written directly from the browser via `src/services/*.js`, with invariants enforced in `firestore.rules` using `getAfter()` cross-document verification.
- **Hybrid persistence model:** Core multi-user workflows (Auth, Equipments, Tractor Bookings, Wallet, Notifications) use live Firestore `onSnapshot` subscriptions. Several secondary/prototype pages (`AdminPanel`, `ServiceProviders`, `AICropScan`, `FarmCalculator`, `Dashboard` farmer/admin views) still consume `src/data/mockDB.js`, inline page arrays (`AgriMarket`, `LandLease`, `Logistics`, `GovernmentSchemes`, `FarmingSolutions`, `AIChatbot`), or `localStorage` (`FinancialPlanning`).
- **Role-based rendering & theming:** `user.role` (`farmer`, `provider`, `admin`, `superadmin`) gates routes in `src/App.jsx`, filters menu items in `src/components/layout/Sidebar.jsx`, switches `Dashboard.jsx` between `FarmerDash`/`ProviderDash`/`AdminDash`, and drives CSS custom-property accent overrides (`.theme-farmer`, `.theme-provider`, `.theme-admin`) in `src/index.css`.
- **Aggressive code splitting:** 17 of 19 pages are lazy-loaded in `src/App.jsx`, heavy libraries (`jspdf`, `@tensorflow/tfjs`, `@tensorflow-models/mobilenet`) are loaded via dynamic `import()` on demand, and `vite.config.js` splits vendor chunks (`react-vendor`, `motion-vendor`, `charts-vendor`, `maps-vendor`, `tfjs-*`).
- **Real-time event-driven UI:** Booking lifecycles, provider fleets, wallet balances, and notification badges react immediately to Firestore `onSnapshot` updates rather than polling or manual refetching.

## Layers

**Presentation Layer (`src/pages/`, `src/components/`):**
- Purpose: Renders route views, modals, maps, charts, and PDF exports; handles local form/UI state.
- Location: `src/pages/*.jsx`, `src/components/layout/*.jsx`, `src/components/common/*.jsx`
- Contains: Route-level feature components (several multi-stage workflows like `TractorBooking.jsx` and `ProviderHub.jsx` exceed 1,000 lines), shared layout chrome, and reusable UI widgets.
- Depends on: Context hooks (`useAuth`, `useWallet`, `useTheme`, `useLanguage`), `src/services/*.js`, `src/data/mockDB.js`, third-party UI/ML/map/chart libraries.
- Used by: `src/App.jsx` router.

**Context / State Layer (`src/context/`):**
- Purpose: Provides app-wide reactive state for authentication, wallet balance/ledger, dark mode, and localization.
- Location: `src/context/AuthContext.jsx`, `src/context/WalletContext.jsx`, `src/context/ThemeContext.jsx`, `src/context/LanguageContext.jsx`
- Contains: React Context providers and custom consumer hooks (`useAuth`, `useWallet`, `useTheme`, `useLanguage`).
- Depends on: `src/firebase.js`, `src/services/walletService.js`, `react-toastify`, browser `localStorage`.
- Used by: `src/main.jsx` (provider wrap) and pages/layout components.

**Service Layer (`src/services/`):**
- Purpose: Abstracts Firestore collection names, query construction, timestamp conversion (`toPlainMillis`), field sanitization, atomic batches/transactions, and paired notification writes.
- Location: `src/services/bookingService.js`, `src/services/equipmentService.js`, `src/services/walletService.js`, `src/services/notificationService.js`
- Contains: Subscription functions returning unsubscribe callbacks (`subscribe*`) and async mutation functions.
- Depends on: `src/firebase.js` (`auth`, `db`), `firebase/firestore`, and `createNotificationInBatch` from `src/services/notificationService.js`.
- Used by: `src/context/AuthContext.jsx`, `src/context/WalletContext.jsx`, `src/components/layout/Navbar.jsx`, and Firestore-backed pages (`Dashboard.jsx`, `TractorBooking.jsx`, `ProviderHub.jsx`, `Notifications.jsx`).

**Data / Backend Config Layer (`src/firebase.js`, `src/data/mockDB.js`, `firestore.rules`):**
- Purpose: Configures Firebase SDK singletons, defines server-enforced data model & access rules, and supplies static mock datasets for demo/secondary features.
- Location: `src/firebase.js`, `src/data/mockDB.js`, `firestore.rules`, `firebase.json`, `.firebaserc`
- Contains: SDK initialization, static exported arrays, and Firestore declarative security rules.
- Depends on: Vite env vars (`import.meta.env.VITE_FIREBASE_*`).
- Used by: Service layer and non-Firestore pages.

## Data Flow

### Primary Request Path: End-to-End Tractor Booking & Wallet Settlement

1. **Fleet Discovery:** `TractorBooking.jsx` calls `subscribeAvailableEquipments` (`src/pages/TractorBooking.jsx:183`), querying `equipments` where `availability == true` via `src/services/equipmentService.js`. Categories are mapped into `'prep' | 'sowing' | 'harvest'` via `mapEquipmentCategoryToGroup`.
2. **Booking Creation (Atomic Batch):** Farmer submits booking form → `createBooking` (`src/services/bookingService.js:68`) executes a `writeBatch` creating `bookings/{bookingId}` (`status: 'PENDING'`, `paymentStatus: 'Pending'`, `paymentMode: null`) and a paired provider notification via `createNotificationInBatch`.
3. **Real-Time Sync:** `TractorBooking.jsx` subscribes to the active booking via `subscribeBooking` (`src/pages/TractorBooking.jsx:360`). `ProviderHub.jsx` and `Dashboard.jsx` (`ProviderDash`) listen to `subscribeProviderBookings`.
4. **Provider Acceptance / Start Work:** Provider transitions `PENDING → ACCEPTED` (or `REJECTED`) and either party transitions `ACCEPTED → IN PROGRESS` via `updateBookingStatus` (`src/services/bookingService.js:244`), atomically writing a notification to the opposite participant.
5. **Payment Mode Selection:** Farmer selects `'wallet'`, `'cash'`, or `'credit'` while `status === 'ACCEPTED'` via `updateBookingPayment` (`src/pages/TractorBooking.jsx:494`).
6. **Settlement & Completion:**
   - **Wallet path:** `handleFinishWork` calls `useWallet().payForRental` (`src/pages/TractorBooking.jsx:315`) → `payRental` (`src/services/walletService.js:204`) runs a single `runTransaction` that: reads farmer wallet + booking (never reads provider wallet), debits farmer balance, writes `wallets/{farmerId}/transactions/rental_{bookingId}`, increments provider balance via `increment(exactAmount)`, writes `wallets/{providerId}/transactions/rental_{bookingId}`, sets booking to `COMPLETED` / `Paid` / `wallet`, and adds a provider notification. `firestore.rules` cross-checks all writes atomically with `getAfter()`.
   - **Cash / Credit path:** Calls `completeBooking` (`src/services/bookingService.js:278`) setting `COMPLETED` with `Pay on Delivery` or `Credit / Pay Later` and notifying the opposite party.

### Secondary Flow: Authentication & Wallet Provisioning

1. `Login.jsx` or `Register.jsx` invokes `useAuth().login` / `useAuth().register` (`src/context/AuthContext.jsx`).
2. On registration, `registeringRef.current = true` pauses the `onAuthStateChanged` listener, creates the Firebase Auth user, and commits a `writeBatch` creating `users/{uid}` (role restricted to `'farmer'` or `'provider'`) and `wallets/{uid}` (`balance: 0`). If the batch fails, `deleteUser` rolls back the Auth account.
3. On subsequent sign-ins, `onAuthStateChanged` fetches `users/{uid}`, calls `ensureWallet(firebaseUser.uid)` to backfill missing wallet docs, and populates React user state — which activates `WalletProvider` and `Navbar` notification subscriptions.

### Secondary Flow: Client-Side AI Crop Scan & PDF Export

1. `AICropScan.jsx` dynamically imports `@tensorflow/tfjs` and `@tensorflow-models/mobilenet` on mount (`src/pages/AICropScan.jsx:35-36`).
2. Uploaded image is classified locally in the browser; predictions are matched by keyword heuristics against `diseases` in `src/data/mockDB.js`.
3. Nine pages (`AICropScan`, `AgriMarket`, `FarmCalculator`, `FinancialPlanning`, `GovernmentSchemes`, `LandLease`, `Logistics`, `TractorBooking`, `Wallet`) dynamically import `jspdf` to generate downloadable PDF reports/receipts client-side.

**State Management:**
- **Global reactive state:** React Context (`AuthContext`, `WalletContext`, `ThemeContext`, `LanguageContext`) — no Redux/Zustand/React Query.
- **Server-backed UI state:** Component-local `useState` synchronized by Firestore `onSnapshot` subscriptions inside `useEffect` hooks (with UID-scoped state wrappers in `WalletContext.jsx` and `Navbar.jsx` to prevent stale cross-user flashes on logout/switch).
- **Persistent client preferences/data:** `localStorage` stores `gramai_theme` (`ThemeContext.jsx`), `gramai_lang` (`LanguageContext.jsx`), and `gramai_farm_transactions_{userId}` (`FinancialPlanning.jsx`).

## Key Abstractions

**Firestore Subscription Pattern:**
- Purpose: Uniform real-time data binding with cleanup function and plain millisecond timestamps.
- Examples: `src/services/bookingService.js`, `src/services/equipmentService.js`, `src/services/walletService.js`, `src/services/notificationService.js`
- Pattern: `subscribeXxx(uid, onData, onError)` builds a Firestore `query(...)`, attaches `onSnapshot`, normalizes `Timestamp` fields via `toPlainMillis()`, sorts client-side (avoiding composite Firestore index requirements), and returns the `unsubscribe` function directly for `useEffect` cleanup.

**Cross-Collection Atomic Batching (`createNotificationInBatch`):**
- Purpose: Guarantees notifications are created if and only if the triggering booking or payment write succeeds, and satisfies `firestore.rules` `isOtherBookingParticipant()` `getAfter()` checks.
- Examples: `src/services/notificationService.js:70`, `src/services/bookingService.js:116`, `src/services/bookingService.js:258`, `src/services/walletService.js:277`
- Pattern: Mutation helpers accept a `writeBatch` or `runTransaction` object and append `batchOrTx.set(notifRef, payload)`.

**Booking Status Canonicalization:**
- Purpose: Prevents casing/underscore mismatches (`in_progress` vs `IN PROGRESS`) across UI badges, transitions, and Firestore rules.
- Examples: `normalizeBookingStatus` and `getBookingStatusLabel` in `src/services/bookingService.js:26-39`
- Pattern: Canonical uppercase keys (`PENDING`, `ACCEPTED`, `IN PROGRESS`, `COMPLETED`, `REJECTED`) mapped to display labels via `BOOKING_STATUS_LABELS`.

**Role-Protected Route Wrapper (`ProtectedRoute`):**
- Purpose: Blocks unauthenticated access and restricts routes to permitted role arrays while showing a loading spinner during Firebase Auth hydration.
- Examples: `src/App.jsx:33-46`
- Pattern: Checks `loading`, redirects missing `user` to `/login`, redirects unauthorized `user.role` to `/`.

## Entry Points

**Application Root:**
- Location: `index.html` → `src/main.jsx`
- Triggers: Browser load / Vite dev server / Firebase Hosting SPA rewrite (`** → /index.html`).
- Responsibilities: Renders `<StrictMode>` wrapping `AuthProvider > ThemeProvider > LanguageProvider > WalletProvider > App` plus `ToastContainer`.

**Route Dispatcher:**
- Location: `src/App.jsx`
- Triggers: Client-side navigation via `BrowserRouter`.
- Responsibilities: Renders shell chrome (`Sidebar`, `Navbar`) only when `user` is truthy; dispatches 2 public routes (`/login`, `/register`) and 17 protected routes (`/`, `/tractors`, `/services`, `/ai-scan`, `/chatbot`, `/wallet`, `/notifications`, `/admin`, `/admin/:tab`, `/pricing`, `/provider-hub`, `/government-schemes`, `/financial-planning`, `/farm-calculator`, `/farming-solutions`, `/agri-market`, `/land-lease`, `/logistics`).

**Build & Deployment Entry Points:**
- Locations: `vite.config.js` (bundles to `dist/`), `firebase.json` (Hosting + Firestore rules deploy), `render.yaml` (alternative static site config).

## Architectural Constraints

- **Spark Plan (No Cloud Functions / No Backend):** All business logic runs client-side. Virtual wallet top-ups (capped at ₹10,000 per call) and self-debits (`market`, `logistics`, `payout`) cannot be externally verified against a payment gateway — documented explicitly inside `firestore.rules:474-480`.
- **Single-threaded Browser Runtime:** TensorFlow.js MobileNet inference, jsPDF generation, and Leaflet animations all run on the main thread (mitigated by dynamic `import()` and `vite.config.js` manual chunking).
- **No Provider Wallet Read Access:** `firestore.rules` strictly isolates `wallets/{uid}` to its owner; therefore `payRental` in `src/services/walletService.js` must use `increment(exactAmount)` without reading the provider's wallet document beforehand.
- **Module-level Singletons:** `auth` and `db` exported from `src/firebase.js`; `ChartJS.register(...)` invoked at module load in `Dashboard.jsx`, `AdminPanel.jsx`, and `FinancialPlanning.jsx`; `L.Marker.prototype.options.icon` mutated at module load in `GpsMap.jsx` and `Logistics.jsx`.
- **Client-side Sorting (No Composite Indexes):** `bookingService.js`, `equipmentService.js`, and `notificationService.js` intentionally omit Firestore `orderBy()` alongside `where()` queries and sort in JS (`sortByCreatedDesc`) so deployments do not require custom `firestore.indexes.json`.
- **Circular Imports:** None detected across `src/services/` (`walletService` and `bookingService` both depend one-way on `notificationService`).
- **Admin Role Gap:** `src/App.jsx` and `src/components/layout/Sidebar.jsx` define `admin`/`superadmin` routes, and `Dashboard.jsx` renders `AdminDash`, but `firestore.rules:119` (`data.role in ['farmer', 'provider']`) and `AuthContext.jsx:115` forbid creating `admin` users from the client; admin accounts can only exist if provisioned manually in Firestore Console.
- **Whole-Rupee Integers Only:** `firestore.rules` and `walletService.js` enforce `int` amounts (no decimals) for all wallet balances, transactions, and bookings.

## Anti-Patterns

### Monolithic Feature Pages with Mixed Concerns

**What happens:** `src/pages/TractorBooking.jsx` (1,082 lines) and `src/pages/ProviderHub.jsx` (1,067 lines) bundle translations, static demo constants, multi-step state machines, Firestore subscriptions, PDF generation, and large modal JSX inside single files.
**Why it's wrong:** Increases re-render blast radius, obscures state transitions, and makes reuse or unit testing difficult.
**Do this instead:** Extract step/tab views into feature subcomponents, keep Firestore queries/mutations in `src/services/`, and move shared strings to `src/context/LanguageContext.jsx`.

### Duplicated Mock Data & Out-of-Sync Persistence

**What happens:** Core booking/wallet flows use Firestore, while `Dashboard.jsx` (`FarmerDash` uses `bookings.length` from `src/data/mockDB.js`), `AdminPanel.jsx`, `ServiceProviders.jsx`, and inline arrays in `AgriMarket.jsx`, `LandLease.jsx`, and `Logistics.jsx` render static mock data; `FinancialPlanning.jsx` persists only to `localStorage`; `AgriMarket.jsx` and `Logistics.jsx` deduct from Firestore `walletService` without persisting orders/shipments to Firestore.
**Why it's wrong:** Users see inconsistent numbers across pages (e.g., `FarmerDash` "Total Bookings" shows static 100 from `mockDB.js`, not real Firestore bookings), and paid marketplace/logistics orders disappear on refresh.
**Do this instead:** Follow the `src/services/*.js` + `firestore.rules` pattern when migrating any feature to real persistence, and remove stale `mockDB.js` references from Firestore-enabled views.

### Direct `ChartJS.register` & `Leaflet` Default Icon Mutation

**What happens:** `ChartJS.register(...)` is repeated in three page files (`Dashboard.jsx`, `AdminPanel.jsx`, `FinancialPlanning.jsx`), and `L.Marker.prototype.options.icon` is overwritten in both `GpsMap.jsx` and `Logistics.jsx`.
**Why it's wrong:** Duplicates setup boilerplate and couples icon resolution to whichever map module loads first.
**Do this instead:** Reuse `src/components/common/GpsMap.jsx` or centralize chart/map initialization into dedicated utility modules.

## Error Handling

**Strategy:** Try/catch around async service/fetch calls with user-facing `react-toastify` alerts (`toast.error`, `toast.warn`, `toast.success`) and graceful mock fallbacks for non-critical external APIs.

**Patterns:**
- **Sentinel Error Codes:** `src/services/walletService.js` throws `'INSUFFICIENT_BALANCE'` and `'PROVIDER_WALLET_MISSING'`, which `src/context/WalletContext.jsx` maps to localized/friendly messages via `getWalletErrorMessage()`.
- **Firebase Auth Error Mapping:** `src/pages/Login.jsx` and `src/pages/Register.jsx` map `error.code` (e.g., `auth/invalid-credential`, `auth/email-already-in-use`) to user-friendly strings.
- **External API Degradation:** `useWeather` in `src/pages/Dashboard.jsx` falls back to static Pune/Maharashtra weather on geolocation timeout or Open-Meteo error; `LocationSearch.jsx` renders an inline error string when Nominatim fails.
- **Registration Rollback:** `AuthContext.jsx` calls `deleteUser(createdAuthUser)` (and falls back to `signOut`) if the Firestore profile/wallet batch fails after Auth creation.
- **No React ErrorBoundary:** Uncaught render errors are not currently intercepted by a top-level ErrorBoundary component in `src/App.jsx` or `src/main.jsx`.

## Cross-Cutting Concerns

**Logging:** Browser `console.error` / `console.log` only — no structured logging or remote error tracking service.
**Validation:** Dual validation — client-side validation in forms (`Login.jsx`, `Register.jsx`), contexts (`WalletContext.jsx`), and services (`parseWholeRupees` in `walletService.js`, bounds checks in `bookingService.js`), mirrored by declarative schema/type/range checks in `firestore.rules`.
**Authentication:** Firebase Email/Password Auth (`src/firebase.js`, `src/context/AuthContext.jsx`); role fetched from Firestore `users/{uid}` (immutable after creation); route gating via `ProtectedRoute` in `src/App.jsx` and collection access enforced by `request.auth` / ownership checks in `firestore.rules`.
**Internationalization:** `LanguageContext.jsx` provides EN/MR/HI global keys; several pages (`TractorBooking.jsx`, `FinancialPlanning.jsx`) also carry inline `t_ui` / `t_f` translation dictionaries, while other pages mix hardcoded English strings.

---

*Architecture analysis: 2026-12-22*
