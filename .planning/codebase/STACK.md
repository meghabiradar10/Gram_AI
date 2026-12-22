---
last_mapped_commit: 2db8d4bddc12d4e43ec5b474846d3309d402a61b
last_mapped_at: 2026-12-22
---
# Technology Stack

**Analysis Date:** 2026-12-22

## Languages

**Primary:**
- JavaScript (ES Modules, JSX) - All application logic, React components, contexts, services, and pages under `src/` (`"type": "module"` in `package.json`)

**Secondary:**
- CSS (Tailwind directives + custom utility/role-theme rules) - `src/index.css` and `src/App.css`
- HTML5 - `index.html` SPA entry point
- Firestore Security Rules DSL (`rules_version = '2'`) - `firestore.rules`
- YAML / JSON / CommonJS - Deployment and tooling configs (`render.yaml`, `firebase.json`, `.firebaserc`, `tailwind.config.cjs`, `postcss.config.cjs`)

> Note: TypeScript is not configured (`tsconfig.json` is absent). `@types/react` and `@types/react-dom` are installed as `devDependencies` for editor type intelligence only.

## Runtime

**Environment:**
- Node.js `v20.20.2` (development/build environment; `README.md` specifies `>= 20`)
- Browser runtime targeting modern ES2020+ environments (`eslint.config.js` configures `ecmaVersion: 2020` and `globals.browser`)

**Package Manager:**
- npm `11.20.0`
- Lockfile: present (`package-lock.json`, 230,080 bytes)

## Frameworks

**Core:**
- React `19.2.4` (`^19.2.0`) - UI library (`src/main.jsx`, `src/App.jsx`)
- React DOM `19.2.4` (`^19.2.0`) - DOM mounting via `ReactDOM.createRoot` (`src/main.jsx`)
- React Router DOM `7.13.0` (`^7.13.0`) - Client-side routing via `BrowserRouter`, `Routes`, `Route`, and `Navigate` (`src/App.jsx`)
- Firebase Web SDK `13.5.1` (`^13.5.1`) - Backend-as-a-Service for Authentication and Cloud Firestore (`src/firebase.js`, `src/context/AuthContext.jsx`, `src/services/*.js`)
- Tailwind CSS `3.4.1` (`^3.4.1`) - Utility-first CSS framework with class-based dark mode (`tailwind.config.cjs`, `src/index.css`)

**Testing:**
- Not detected — no test runner (`vitest`, `jest`, `cypress`, `playwright`) or `test` script is present in `package.json`, and no `*.test.*` / `*.spec.*` files exist in the repository.

**Build/Dev:**
- Vite `7.3.1` (`^7.3.1`) - Dev server, bundler, and preview server (`vite.config.js`)
- `@vitejs/plugin-react` `5.1.3` (`^5.1.1`) - React Fast Refresh and JSX transform (`vite.config.js`)
- PostCSS `8.5.6` (`^8.5.6`) & Autoprefixer `10.4.24` (`^10.4.24`) - CSS processing (`postcss.config.cjs`)
- ESLint `9.39.2` (`^9.39.1`) - Flat-config linting with `@eslint/js` `9.39.2`, `eslint-plugin-react-hooks` `7.0.1`, `eslint-plugin-react-refresh` `0.4.26`, and `globals` `16.5.0` (`eslint.config.js`)

## Key Dependencies

**Critical:**
- `firebase` `13.5.1` - Provides Firebase Auth (`firebase/auth`) and Cloud Firestore (`firebase/firestore`) client SDKs. Initialized in `src/firebase.js` and consumed by `src/context/AuthContext.jsx` and `src/services/{bookingService,equipmentService,notificationService,walletService}.js`.
- `react-router-dom` `7.13.0` - Drives role-gated SPA routes (`/`, `/tractors`, `/services`, `/ai-scan`, `/chatbot`, `/wallet`, `/notifications`, `/admin`, `/admin/:tab`, `/pricing`, `/provider-hub`, `/government-schemes`, `/financial-planning`, `/farm-calculator`, `/farming-solutions`, `/agri-market`, `/land-lease`, `/logistics`, `/login`, `/register`) with `React.lazy` + `Suspense` route-level code splitting in `src/App.jsx`.
- `@tensorflow/tfjs` `4.22.0` & `@tensorflow-models/mobilenet` `2.1.1` - In-browser ML inference dynamically imported inside `src/pages/AICropScan.jsx` to classify uploaded leaf images before heuristic disease mapping.
- `leaflet` `1.9.4` & `react-leaflet` `5.0.0` - Interactive GPS maps and route polylines in `src/components/common/GpsMap.jsx` and `src/pages/Logistics.jsx`.
- `chart.js` `4.5.1` & `react-chartjs-2` `5.3.1` - Line, Bar, and Doughnut charts in `src/pages/Dashboard.jsx`, `src/pages/FinancialPlanning.jsx`, and `src/pages/AdminPanel.jsx`.
- `jspdf` `4.1.0` - Client-side PDF generation dynamically imported (`await import('jspdf')`) across 9 pages: `src/pages/AICropScan.jsx`, `src/pages/AgriMarket.jsx`, `src/pages/FarmCalculator.jsx`, `src/pages/FinancialPlanning.jsx`, `src/pages/GovernmentSchemes.jsx`, `src/pages/LandLease.jsx`, `src/pages/Logistics.jsx`, `src/pages/TractorBooking.jsx`, and `src/pages/Wallet.jsx`.

**Infrastructure:**
- `framer-motion` `12.34.0` - Page transitions, modals, and UI micro-animations across layouts, components, and pages.
- `lucide-react` `0.563.0` - SVG icon set used throughout navigation, cards, forms, and actions.
- `react-toastify` `11.0.5` - Toast notifications via `<ToastContainer position="bottom-right" theme="colored" />` in `src/main.jsx` and `toast.*` calls across contexts and pages.
- `clsx` `2.1.1` & `tailwind-merge` `3.4.0` - Conditional Tailwind class composition (e.g., `src/components/layout/Sidebar.jsx`).

## Configuration

**Environment:**
- Configured via Vite `import.meta.env.VITE_*` variables defined in `.env.example` and supplied locally in `.env.local` (gitignored; contents not read).
- Required keys (referenced in `src/firebase.js`):
  - `VITE_FIREBASE_API_KEY`
  - `VITE_FIREBASE_AUTH_DOMAIN`
  - `VITE_FIREBASE_PROJECT_ID`
  - `VITE_FIREBASE_APP_ID`
- `.gitignore` excludes `.env`, `.env.local`, and `*.local`.
- User preferences persisted in browser `localStorage`:
  - `gramai_theme` (`src/context/ThemeContext.jsx`) — `'dark'` | `'light'`
  - `gramai_lang` (`src/context/LanguageContext.jsx`) — `'en'` | `'hi'` | `'mr'`
  - Per-user financial planning entries (`src/pages/FinancialPlanning.jsx`)

**Build:**
- `vite.config.js` - Configures `@vitejs/plugin-react` and explicit Rollup `manualChunks` splitting vendor bundles for optimal caching:
  - `react-vendor` (`react`, `react-dom`, `react-router-dom`, `react-router`, `scheduler`)
  - `motion-vendor` (`framer-motion`, `motion-dom`, `motion-utils`)
  - `charts-vendor` (`chart.js`, `react-chartjs-2`)
  - `maps-vendor` (`leaflet`, `react-leaflet`, `@react-leaflet`)
  - `tfjs-webgl`, `tfjs-cpu`, `tfjs-core`, `tfjs-other` (`@tensorflow/*`)
- `tailwind.config.cjs` - Scans `./index.html` and `./src/**/*.{js,ts,jsx,tsx}`, sets `darkMode: 'class'`, extends `colors.primary` (green palette `#f0fdf4`–`#052e16`), `colors.accent` (purple/magenta palette `#fdf4ff`–`#4a044e`), and custom `scan` / `float` animations.
- `postcss.config.cjs` - Enables `tailwindcss` and `autoprefixer`.
- `eslint.config.js` - Flat ESLint config ignoring `dist`, checking `**/*.{js,jsx}` with `js.configs.recommended`, `reactHooks.configs.flat.recommended`, `reactRefresh.configs.vite`, and `'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]' }]`.
- `package.json` scripts:
  - `npm run dev` → `vite`
  - `npm run build` → `vite build` (outputs to `dist/`)
  - `npm run lint` → `eslint .`
  - `npm run preview` → `vite preview`

## Platform Requirements

**Development:**
- Node.js `>= 20` and npm
- Valid Firebase project configuration in `.env.local` (matching `.env.example` keys) for Auth and Firestore connectivity
- Modern browser with optional Geolocation API, Web Speech API (`SpeechRecognition` / `speechSynthesis`), and WebGL support (for TensorFlow.js crop scanning)

**Production:**
- Static SPA bundle built to `dist/` via `npm run build`
- Primary hosting: **Firebase Hosting** (`.firebaserc` project `gramai-30c5f`, `firebase.json` serves `dist/` with SPA rewrite `**` → `/index.html`, live URL `https://gramai-30c5f.web.app`)
- Alternative hosting config: **Render Static Site** (`render.yaml` with `buildCommand: npm run build`, `staticPublishPath: ./dist`, rewrite `/*` → `/index.html`)
- Firebase plan note: `firestore.rules` explicitly documents running on the **Spark plan** (no Cloud Functions backend)

---

*Stack analysis: 2026-12-22*
