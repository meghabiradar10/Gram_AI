---
last_mapped_commit: 2db8d4bddc12d4e43ec5b474846d3309d402a61b
last_mapped_at: 2026-12-22
---
# Codebase Structure

**Analysis Date:** 2026-12-22

## Directory Layout

```text
GCOEY_Hackathon/
├── .env.example              # Template for required VITE_FIREBASE_* env vars
├── .env.local                # Local Firebase config secrets (gitignored; do not read)
├── .firebaserc               # Default Firebase project alias
├── .planning/                # GSD planning artifacts & codebase analysis docs
│   └── codebase/             # Generated architecture/stack/quality/concerns maps
├── eslint.config.js          # ESLint 9 flat config for JS/JSX + React Hooks/Refresh
├── firebase.json             # Firebase Hosting (dist/) & Firestore rules config
├── firestore.rules           # Declarative Cloud Firestore security & schema rules
├── index.html                # SPA HTML entry point mounting /src/main.jsx
├── package.json              # Scripts (dev/build/lint/preview) & dependencies
├── package-lock.json         # npm lockfile
├── postcss.config.cjs        # PostCSS config (Tailwind + Autoprefixer)
├── render.yaml               # Alternative static-site deployment config (Render)
├── tailwind.config.cjs       # Tailwind CSS theme colors, darkMode: 'class', animations
├── vite.config.js            # Vite 7 config with manual Rollup vendor chunking
├── README.md                 # Project overview (note: describes earlier prototype state)
├── public/                   # Static files copied verbatim to dist/
│   ├── vite.svg              # Favicon referenced by index.html
│   └── assets/
│       ├── equipment/        # SVG icons for fleet & bookings (tractor, harvester, etc.)
│       ├── lands/            # PNG images for LandLease listings
│       └── products/         # PNG images for AgriMarket product cards
└── src/                      # Application source code (11,396 lines across 36 JS/JSX files)
    ├── App.jsx               # Router, lazy page imports, ProtectedRoute, layout shell
    ├── App.css               # Unused Vite starter stylesheet
    ├── index.css             # Tailwind directives, glass-card/btn utilities, role theme overrides
    ├── main.jsx              # ReactDOM root & nested Context providers
    ├── firebase.js           # Firebase App, Auth, and Firestore singleton exports
    ├── assets/
    │   └── react.svg         # Unused starter SVG asset
    ├── components/
    │   ├── common/           # Reusable widgets (GpsMap, LocationSearch, Skeleton)
    │   └── layout/           # App chrome (Navbar, Sidebar)
    ├── context/              # React Context providers (Auth, Language, Theme, Wallet)
    ├── data/
    │   └── mockDB.js         # Static mock datasets for demo & non-Firestore pages
    ├── pages/                # 19 route-level page components
    └── services/             # 4 Firestore data-access & transaction modules
```

## Directory Purposes

**`src/components/layout/`:**
- Purpose: Persistent application chrome shown only when a user is authenticated.
- Contains: Role-filtered navigation sidebar (desktop sticky + mobile Framer Motion drawer) and sticky top navbar (search bar, language picker, theme toggle, unread notification bell, wallet balance pill, profile menu).
- Key files: `src/components/layout/Sidebar.jsx`, `src/components/layout/Navbar.jsx`

**`src/components/common/`:**
- Purpose: Shared UI and geospatial widgets reused across multiple pages.
- Contains: Interactive Leaflet map with Esri/OSM layers and animated tractor tracking, OpenStreetMap Nominatim autocomplete input, and shimmer loading placeholder.
- Key files: `src/components/common/GpsMap.jsx`, `src/components/common/LocationSearch.jsx`, `src/components/common/Skeleton.jsx`

**`src/context/`:**
- Purpose: Global client state distributed via React Context API.
- Contains: Firebase Auth/profile lifecycle, live Firestore wallet subscription & actions, light/dark theme persistence, and EN/MR/HI translation dictionary.
- Key files: `src/context/AuthContext.jsx`, `src/context/WalletContext.jsx`, `src/context/ThemeContext.jsx`, `src/context/LanguageContext.jsx`

**`src/services/`:**
- Purpose: Single abstraction layer for Cloud Firestore reads, real-time `onSnapshot` subscriptions, input normalization, atomic batches, and transactions.
- Contains: Domain-scoped service modules returning unsubscribe callbacks for live queries.
- Key files: `src/services/bookingService.js`, `src/services/equipmentService.js`, `src/services/walletService.js`, `src/services/notificationService.js`

**`src/pages/`:**
- Purpose: One component per application route; each encapsulates its feature UI, modals, local state, and service/mock data hooks.
- Contains (19 pages):
  - *Eagerly loaded (public):* `Login.jsx` (139L), `Register.jsx` (163L)
  - *Firestore-backed (lazy):* `Dashboard.jsx` (724L — hybrid: live for provider, mock for farmer/admin), `TractorBooking.jsx` (1,082L), `ProviderHub.jsx` (1,067L), `Wallet.jsx` (617L), `Notifications.jsx` (176L)
  - *Wallet-spending with inline catalog data (lazy):* `AgriMarket.jsx` (502L), `Logistics.jsx` (634L)
  - *`localStorage`-persisted (lazy):* `FinancialPlanning.jsx` (522L)
  - *Static / `mockDB.js`-backed / client-only AI (lazy):* `AdminPanel.jsx` (405L), `AICropScan.jsx` (414L), `AIChatbot.jsx` (307L), `FarmCalculator.jsx` (311L), `FarmingSolutions.jsx` (195L), `GovernmentSchemes.jsx` (422L), `LandLease.jsx` (355L), `Pricing.jsx` (198L), `ServiceProviders.jsx` (122L)

**`src/data/`:**
- Purpose: Static mock datasets generated at import time for prototype/non-migrated screens.
- Contains: Exported arrays `farmers`, `providers`, `tractors`, `bookings`, `schemes`, `diseases`, `transactions`, `notifications`, `reviews`, `cropEstimates`.
- Key files: `src/data/mockDB.js`

**`public/assets/`:**
- Purpose: Runtime static images served at `/assets/...` without Vite hashing (referenced directly by string paths in services and pages).
- Contains: Equipment SVGs (`tractor.svg`, `seed-drill.svg`, `harvester.svg`, `leveller.svg`, `placeholder.svg`), land lease PNGs (`farmhouse.png`, `irrigated.png`, `paddy.png`), and agri-market product PNGs (`fertilizer.png`, `pesticide.png`, `seeds.png`, `tiller.png`, `tools.png`).
- Key files: `public/assets/equipment/placeholder.svg` (fallback constant in `src/services/equipmentService.js`)

## Key File Locations

**Entry Points:**
- `index.html`: HTML shell referencing `/src/main.jsx`
- `src/main.jsx`: Provider tree bootstrap and toast container
- `src/App.jsx`: Route table, lazy imports, `ProtectedRoute`, shell layout

**Configuration:**
- `package.json`: Dependencies, npm scripts (`dev`, `build`, `lint`, `preview`)
- `vite.config.js`: Rollup `manualChunks` configuration for vendor/TF.js/map/chart splitting
- `tailwind.config.cjs`: Primary/accent color palettes, dark mode, keyframes
- `postcss.config.cjs`: PostCSS plugin pipeline
- `eslint.config.js`: Flat ESLint rules (`no-unused-vars` ignoring `^[A-Z_]`)
- `firebase.json`: Hosting rewrite rules and Firestore rules path
- `.firebaserc`: Firebase project mapping
- `firestore.rules`: Authoritative Firestore schema, validation, and access rules
- `render.yaml`: Render static deployment manifest
- `.env.example`: Required environment variable names (`VITE_FIREBASE_*`)

**Core Logic:**
- `src/firebase.js`: Firebase `auth` and `db` initialization
- `src/context/AuthContext.jsx`: Session hydration, login, atomic register + rollback
- `src/context/WalletContext.jsx`: Reactive wallet state & transaction wrappers
- `src/services/bookingService.js`: Booking CRUD, status normalization, state transition batching
- `src/services/equipmentService.js`: Fleet CRUD, category mapping, sample fleet seeding
- `src/services/walletService.js`: Top-up, spend, payout, and atomic cross-wallet `payRental` transaction
- `src/services/notificationService.js`: In-batch notification builder & live subscription
- `src/components/common/GpsMap.jsx`: Leaflet map container, layer switching, live tractor animation

**Testing:**
- Not detected — no test runner, test config, or `*.test.*` / `*.spec.*` files exist in the repository.

## Naming Conventions

**Files:**
- React components & pages: `PascalCase.jsx` (`TractorBooking.jsx`, `GpsMap.jsx`, `AuthContext.jsx`)
- Service, config & data modules: `camelCase.js` (`bookingService.js`, `equipmentService.js`, `mockDB.js`, `firebase.js`)
- CommonJS config files (under `"type": "module"`): `*.cjs` (`tailwind.config.cjs`, `postcss.config.cjs`)
- Static assets under `public/assets/`: `kebab-case` or lowercase (`seed-drill.svg`, `fertilizer.png`)

**Directories:**
- All directories under `src/` and `public/` use lowercase singular or descriptive nouns (`components/`, `common/`, `layout/`, `context/`, `data/`, `pages/`, `services/`, `assets/`).

**Code Identifiers & Storage Keys:**
- Firestore collections: lowercase plural nouns (`users`, `equipments`, `bookings`, `wallets`, `transactions`, `notifications`)
- Firestore service functions: `subscribe*` for `onSnapshot` listeners, verb-noun for mutations (`createBooking`, `updateBookingStatus`, `addEquipment`, `payRental`)
- Context providers/hooks: `{Name}Provider` and `use{Name}` (`AuthProvider` / `useAuth`)
- `localStorage` keys: `gramai_` prefix (`gramai_theme`, `gramai_lang`, `gramai_farm_transactions_{uid}`)
- Route paths: lowercase `kebab-case` (`/tractors`, `/provider-hub`, `/government-schemes`, `/agri-market`, `/land-lease`, `/ai-scan`)

## Where to Add New Code

**New Feature / Route Page:**
1. Page component: `src/pages/{FeatureName}.jsx` (default export)
2. Register lazy import & `<Route>` wrapped in `<ProtectedRoute roles={[...]}>` inside `src/App.jsx`
3. Add sidebar menu entry with matching `roles` array in `src/components/layout/Sidebar.jsx`
4. Add i18n label keys (`en`, `mr`, `hi`) in `src/context/LanguageContext.jsx`

**New Firestore Collection / Backend Operation:**
1. Add schema comments, helper validators, and `match /{collection}/{docId}` rules in `firestore.rules` (keep default deny catch-all at bottom)
2. Create `src/services/{domain}Service.js` following the `subscribe*` + `toPlainMillis` + `writeBatch`/`runTransaction` pattern from `src/services/bookingService.js`
3. Use `createNotificationInBatch` from `src/services/notificationService.js` for paired user alerts inside the same batch/transaction

**New Reusable Component or Widget:**
- Domain-agnostic UI / map / form widget: `src/components/common/{ComponentName}.jsx`
- Global chrome (header/nav/drawer): `src/components/layout/{ComponentName}.jsx`
- Shared cross-page state: `src/context/{Name}Context.jsx` (mount provider in `src/main.jsx`)

**New Static Assets:**
- Runtime-referenced images/SVGs (referenced by URL path string): `public/assets/{category}/{name}.{ext}`
- Imported/bundled assets (for Vite hashing): `src/assets/`

**Utilities:**
- No dedicated `src/utils/` or `src/hooks/` directory currently exists; create `src/utils/` for pure helpers (e.g., extracting `cn()` from `src/components/layout/Sidebar.jsx` or PDF invoice builders duplicated across 9 pages) and `src/hooks/` for shared hooks (e.g., `useWeather` from `src/pages/Dashboard.jsx`).

## Special Directories

**`dist/`:**
- Purpose: Vite production build output served by Firebase Hosting (`firebase.json`) and Render (`render.yaml`).
- Generated: Yes (`npm run build`)
- Committed: No (excluded from analysis and ignored in ESLint/hosting source)

**`node_modules/`:**
- Purpose: Installed npm dependencies.
- Generated: Yes (`npm install`)
- Committed: No

**`.planning/codebase/`:**
- Purpose: GSD codebase analysis documents consumed by planning/execution agents.
- Generated: Yes (by `gsd-codebase-mapper`)
- Committed: Project planning artifact

**`.agents/`:**
- Purpose: Local agent definitions and GSD workflow instructions.
- Generated: No (tooling config)
- Committed: Tooling directory (excluded from app bundle)

**Unused Starter Files (Safe to Note):**
- `src/App.css` and `src/assets/react.svg` exist from initial Vite scaffolding and are not imported by application code.

---

*Structure analysis: 2026-12-22*
