---
last_mapped_commit: 2db8d4bddc12d4e43ec5b474846d3309d402a61b
last_mapped_at: 2026-12-22
---
# External Integrations

**Analysis Date:** 2026-12-22

## APIs & External Services

**Weather:**
- Open-Meteo Forecast API - Live current weather widget on dashboard (`src/pages/Dashboard.jsx`)
  - Endpoint: `https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={long}&current_weather=true`
  - SDK/Client: Native `fetch()` (no API key required)
  - Auth: None (public endpoint)
  - Fallback: Defaults coordinates to Pune (`18.5204`, `73.8567`) if Geolocation fails/is unavailable; falls back to static mock weather (`30°C`, `'Sunny'`) on request error.

**Geocoding & Location Search:**
- OpenStreetMap Nominatim Search API - Debounced (500ms) Indian location autocomplete (`src/components/common/LocationSearch.jsx`)
  - Endpoint: `https://nominatim.openstreetmap.org/search?format=json&q={query}&addressdetails=1&limit=5&countrycodes=in`
  - SDK/Client: Native `fetch()`
  - Auth: None
- OpenStreetMap Nominatim Reverse Geocoding API - Converts GPS coordinates to village/district name (`src/pages/TractorBooking.jsx`)
  - Endpoint: `https://nominatim.openstreetmap.org/reverse?format=json&lat={lat}&lon={lng}`
  - SDK/Client: Native `fetch()`
  - Auth: None (falls back to `'Kothrud, Pune'` on error)

**Maps & Map Tiles:**
- OpenStreetMap Tile Server - Street map layer (`src/components/common/GpsMap.jsx`, `src/pages/Logistics.jsx`)
  - URL: `https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`
  - SDK/Client: `leaflet` + `react-leaflet` `<TileLayer>`
  - Auth: None
- Esri ArcGIS World Imagery & World Topo Map - Satellite and terrain/soil proxy layers (`src/components/common/GpsMap.jsx`)
  - URLs:
    - `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}`
    - `https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}`
  - SDK/Client: `leaflet` + `react-leaflet` `<TileLayer>`
  - Auth: None

**In-Browser AI / Machine Learning:**
- TensorFlow.js + MobileNet (`@tensorflow/tfjs`, `@tensorflow-models/mobilenet`) - Client-side leaf image classification loaded dynamically in `src/pages/AICropScan.jsx`
  - Note: Downloads pretrained MobileNet model weights over HTTPS at runtime from Google's TFHub/CDN; requires internet connectivity on first load.
- Govt Buddy AI (`src/pages/AIChatbot.jsx`) - No external LLM API; uses inlined rule-based keyword matching paired with Browser Web Speech API (`window.SpeechRecognition` / `window.webkitSpeechRecognition` and `window.speechSynthesis`).

**Embedded Portals & Outbound Links:**
- Bhulekh Maharashtra (land records) - Embedded via `<iframe>` (`https://bhulekh.mahabhumi.gov.in/`) in `src/pages/LandLease.jsx`
- WhatsApp deep link - Shipment inquiry button opens `https://wa.me/919876543210` in `src/pages/Logistics.jsx`
- Government scheme portals (external links) - `https://pmkisan.gov.in`, `https://mahashetkari.maharashtra.gov.in`, `https://mahadbt.maharashtra.gov.in` in `src/pages/GovernmentSchemes.jsx`

**External Static Media URLs:**
- Third-party product/driver/texture image URLs are embedded directly in `src/data/mockDB.js`, `src/pages/FarmingSolutions.jsx`, `src/pages/Logistics.jsx`, and `src/pages/FinancialPlanning.jsx` (e.g., Unsplash, Flaticon CDN, IndiaMART, Amazon media, IFFCO, TransparentTextures).

## Data Storage

**Databases:**
- **Cloud Firestore** (Firebase project `gramai-30c5f`, Spark plan)
  - Connection: `VITE_FIREBASE_*` env vars initialized in `src/firebase.js`
  - Client: `firebase/firestore` (`db = getFirestore(app)`)
  - Security Rules: `firestore.rules` (`rules_version = '2'`, strict schema validation, state transition enforcement, and default deny catch-all)
  - Collections & access patterns:
    - `users/{uid}` — Profile metadata (`name`, `email`, `phone`, `role`, `createdAt`); created atomically with wallet in `src/context/AuthContext.jsx`
    - `equipments/{equipmentId}` — Provider machinery listings; CRUD & real-time `onSnapshot` subscriptions in `src/services/equipmentService.js`
    - `bookings/{bookingId}` — Tractor rental bookings (`PENDING` → `ACCEPTED`/`REJECTED` → `IN PROGRESS` → `COMPLETED`); transactional/batched writes in `src/services/bookingService.js` and `src/services/walletService.js`
    - `wallets/{uid}` — Integer-rupee balance document (`balance`, `updatedAt`, `lastTxId`); managed in `src/services/walletService.js` and `src/context/WalletContext.jsx`
    - `wallets/{uid}/transactions/{txId}` — Append-only credit/debit ledger (`topup`, `rental`, `market`, `logistics`, `payout`); atomic `runTransaction` for cross-user rental transfers (`txId = 'rental_' + bookingId`)
    - `notifications/{notificationId}` — Unread/read participant notifications created inside booking/payment batches in `src/services/notificationService.js`
- **Browser `localStorage`** (non-authoritative UI state & legacy prototype feature data):
  - `gramai_theme` (`src/context/ThemeContext.jsx`)
  - `gramai_lang` (`src/context/LanguageContext.jsx`)
  - Per-user financial planning ledger (`src/pages/FinancialPlanning.jsx`)
- **Static In-Memory Mock Data**:
  - `src/data/mockDB.js` (crop disease heuristics, sample products/medicines, etc.)

> Note: `README.md` still describes the app as a `localStorage`-only prototype with demo OTP login; actual source code integrates Firebase Auth and Cloud Firestore.

**File Storage:**
- Local static assets only under `public/assets/` (`equipment/*.svg`, `lands/*.png`, `products/*.png`). Firebase Cloud Storage is not configured or imported.

**Caching:**
- None configured at the application layer (no service worker, Redis, or HTTP cache headers in `firebase.json`). TensorFlow.js caches loaded models only via browser defaults.

## Authentication & Identity

**Auth Provider:**
- **Firebase Authentication** (Email/Password)
  - SDK/Client: `firebase/auth` (`auth = getAuth(app)` in `src/firebase.js`)
  - Implementation: `src/context/AuthContext.jsx`
    - Session listener: `onAuthStateChanged(auth, ...)` loads the user profile from `users/{uid}` and calls `ensureWallet(uid)`.
    - Sign-in: `signInWithEmailAndPassword` (`src/pages/Login.jsx` → `AuthContext.login`)
    - Registration: `createUserWithEmailAndPassword` + atomic `writeBatch` creating `users/{uid}` (`role: 'farmer' | 'provider'`) and `wallets/{uid}` (`balance: 0`). Cleans up the Auth user via `deleteUser` on batch failure (`src/pages/Register.jsx` → `AuthContext.register`).
    - Sign-out: `signOut`
  - Authorization:
    - Route-level role checks via `ProtectedRoute` in `src/App.jsx` (`roles={['admin', 'superadmin']}` for `/admin`, `roles={['provider']}` for `/provider-hub`).
    - Server-enforced data access via `firestore.rules` (`isOwner(uid)`, `isProvider()`, participant-only booking reads, append-only transactions).
  - Note: Social OAuth providers (Google/Facebook) and Phone OTP are not implemented in code.

## Monitoring & Observability

**Error Tracking:**
- None — no Sentry, Firebase Crashlytics, or remote telemetry SDK is installed.

**Logs:**
- Browser console logging only (`console.error` / `console.log` across `src/context/`, `src/services/`, and `src/pages/`) paired with user-facing toast alerts via `react-toastify`.

## CI/CD & Deployment

**Hosting:**
- **Firebase Hosting** (primary)
  - Config: `firebase.json` (`hosting.public: "dist"`, SPA rewrite `**` → `/index.html`)
  - Project alias: `.firebaserc` (`default: "gramai-30c5f"`)
  - Live URL (per `README.md`): `https://gramai-30c5f.web.app`
- **Render Static Site** (secondary config)
  - Config: `render.yaml` (`type: web`, `name: gram-ai`, `env: static`, `buildCommand: npm run build`, `staticPublishPath: ./dist`, rewrite `/*` → `/index.html`)

**CI Pipeline:**
- None detected (no `.github/workflows/`, GitLab CI, or CircleCI configuration files exist in the repository).

## Environment Configuration

**Required env vars:**
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_APP_ID`

**Secrets location:**
- Local development: `.env.local` (present in repo root, gitignored via `.gitignore`; contents not inspected).
- Template: `.env.example` (present with empty values for the four `VITE_FIREBASE_*` keys).
- Note: Vite statically inlines `VITE_*` variables into the client bundle at build time; Firebase Web API keys identify the project, while data security relies on `firestore.rules`.

## Webhooks & Callbacks

**Incoming:**
- None — Spark-plan static SPA with no Cloud Functions, Express server, or payment gateway webhook endpoints.

**Outgoing:**
- None — No outbound webhooks or payment gateway integrations exist.
- Wallet limitation (explicitly noted in `firestore.rules`): Because there is no server-side payment gateway or Cloud Function webhook, wallet top-ups (capped at ₹10,000 per call) and self-debits (`market`, `logistics`, `payout`) are simulated client-side without external payment verification. Cross-user rental settlements, however, are enforced atomically in Firestore rules against `booking.amount` and matching `rental_<bookingId>` transactions.

---

*Integration audit: 2026-12-22*
