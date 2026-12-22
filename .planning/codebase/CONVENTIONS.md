---
last_mapped_commit: 2db8d4bddc12d4e43ec5b474846d3309d402a61b
last_mapped_at: 2026-12-22
---
# Coding Conventions

**Analysis Date:** 2026-12-22

## Naming Patterns

**Files:**
- **React pages & components:** PascalCase with `.jsx` extension.
  - Pages live in `src/pages/` — e.g. `src/pages/TractorBooking.jsx`, `src/pages/ProviderHub.jsx`, `src/pages/AICropScan.jsx`, `src/pages/Wallet.jsx`, `src/pages/Notifications.jsx`.
  - Shared UI components live in `src/components/common/` (`GpsMap.jsx`, `LocationSearch.jsx`, `Skeleton.jsx`) and `src/components/layout/` (`Navbar.jsx`, `Sidebar.jsx`).
- **Context providers:** PascalCase ending in `Context.jsx` in `src/context/` — `AuthContext.jsx`, `LanguageContext.jsx`, `ThemeContext.jsx`, `WalletContext.jsx`.
- **Services:** camelCase ending in `Service.js` in `src/services/` — `bookingService.js`, `equipmentService.js`, `notificationService.js`, `walletService.js`.
- **Entry / config / data modules:** camelCase or lowercase `.js` / `.jsx` — `src/main.jsx`, `src/App.jsx`, `src/firebase.js`, `src/data/mockDB.js`, `eslint.config.js`, `vite.config.js`. CommonJS Tailwind/PostCSS configs use `.cjs` (`tailwind.config.cjs`, `postcss.config.cjs`) because `package.json` sets `"type": "module"`.
- **Exception to match:** `src/pages/Pricing.jsx` defines and default-exports `PricingPage` rather than `Pricing`. Keep component name aligned with file name for all new pages.

**Functions:**
- **React components:** PascalCase arrow functions (`const Wallet = () => { ... }`), except `src/App.jsx` which uses a function declaration (`function App()`).
- **Custom hooks:** `use` prefix in camelCase, co-exported from context files (`useAuth`, `useLanguage`, `useTheme`, `useWallet`).
- **Event handlers:** `handle` + Action in camelCase (`handleLogin`, `handleRegister`, `handleAddMoney`, `handleExecutePayout`, `handleClearAll`, `handleNotificationClick`, `handleLocate`, `handleInputChange`, `handleSelect`, `handleBook`).
- **Firestore service functions:** Verb-first camelCase following CRUD/subscription conventions:
  - Realtime listeners: `subscribe` + Entity (`subscribeWallet`, `subscribeTransactions`, `subscribeProviderBookings`, `subscribeFarmerBookings`, `subscribeBooking`, `subscribeProviderEquipments`, `subscribeAvailableEquipments`, `subscribeNotifications`).
  - Mutations: `create*`, `add*`, `update*`, `toggle*`, `complete*`, `delete*`, `mark*AsRead`, `clearAll*`, `ensure*`, `topUp`, `spend`, `payout`, `payRental`.
  - Pure builders/normalizers/mappers: `build*Payload`, `normalize*`, `get*Label`, `map*To*`, `calculate*`, `toPlainMillis`, `sortByCreatedDesc`, `parseWholeRupees`.
- **Error-message mappers:** `get<Domain>ErrorMessage(error, ...)` defined locally at top of module (`src/context/WalletContext.jsx`, `src/pages/Login.jsx`, `src/pages/Register.jsx`).

**Variables:**
- **Local state & props:** camelCase (`sidebarOpen`, `isSubmitting`, `searchQuery`, `typeFilter`, `paymentStep`, `walletState`).
- **Booleans:** `is*`, `has*`, `show*` prefixes (`isDark`, `isOpen`, `isProcessing`, `isSubmitting`, `isProvider`, `hasUnread`, `showProfileMenu`, `showLangMenu`, `showAddMoney`, `showPayoutModal`).
- **Module-level constants:** UPPER_SNAKE_CASE for collection names, allowlists, presets, and lookup maps:
  - `BOOKINGS_COLLECTION = 'bookings'` (`src/services/bookingService.js`)
  - `EQUIPMENTS_COLLECTION = 'equipments'`, `EDITABLE_FIELDS`, `PRESET_IMAGES`, `EQUIPMENT_PLACEHOLDER_IMG` (`src/services/equipmentService.js`)
  - `NOTIFICATIONS_COLLECTION = 'notifications'`, `ALLOWED_TYPES`, `ALLOWED_ROLES` (`src/services/notificationService.js`)
  - `WALLETS_COLLECTION = 'wallets'`, `TRANSACTIONS_SUBCOLLECTION = 'transactions'` (`src/services/walletService.js`)
  - `BOOKING_STATUS_LABELS` (`src/services/bookingService.js`)
- **Browser storage keys:** Prefixed with `gramai_` (`gramai_lang` in `src/context/LanguageContext.jsx`, `gramai_theme` in `src/context/ThemeContext.jsx`).
- **Environment variables:** Vite prefix `VITE_` — `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` (`src/firebase.js`).
- **Inline error codes (string sentinel convention):** UPPER_SNAKE_CASE strings thrown in `Error(code)` — `'INSUFFICIENT_BALANCE'`, `'PROVIDER_WALLET_MISSING'` (`src/services/walletService.js`, mapped in `src/context/WalletContext.jsx`).
- **Canonical booking status values:** UPPERCASE strings (`'PENDING'`, `'ACCEPTED'`, `'IN PROGRESS'`, `'COMPLETED'`, `'REJECTED'`). Always normalize incoming values with `normalizeBookingStatus()`.
- **Unused identifiers:** Prefix with `_` (e.g., `(_, i) => ...` in `src/data/mockDB.js`). Note that `eslint.config.js` ignores `^[A-Z_]`.

**Types:**
- **No TypeScript:** The codebase is pure JavaScript/JSX (`.js`, `.jsx`). There is no `tsconfig.json` or `jsconfig.json`.
- **Prop/shape conventions:** Validate inputs explicitly at runtime inside service functions and `firestore.rules` (not via PropTypes or JSDoc `@typedef`).
- **Money representation:** Whole-rupee positive integers only (`Number.isInteger(num)`). Enforced consistently in UI forms (`step="1"`), `src/context/WalletContext.jsx`, `src/services/bookingService.js`, `src/services/walletService.js`, and `firestore.rules`.
- **Timestamps:** Store `serverTimestamp()` in Firestore; convert to plain epoch milliseconds via local `toPlainMillis(value)` helper when reading snapshots into React state.

## Code Style

**Formatting:**
- **No formatter configured:** There is no `.prettierrc*`, `.editorconfig`, or `biome.json` in the repo.
- **Indentation:** Use **4 spaces** in all new JS/JSX files (31 of 34 files under `src/` use 4 spaces). Legacy exceptions using 2 spaces: `src/App.jsx`, `src/firebase.js`, `src/main.jsx`.
- **Quotes:** Use **single quotes** for all import specifiers (100% of imports across `src/` use single quotes). Single quotes are also standard in `src/services/*` and `src/context/*`; some pages mix double quotes for JSX attributes and UI copy strings.
- **Semicolons:** Always include semicolons in `src/` modules (`src/main.jsx` and `vite.config.js` omit them, matching Vite starter defaults).
- **Line endings:** Use LF (`\n`). Two legacy root config files (`tailwind.config.cjs`, `render.yaml`) currently contain CRLF — do not introduce CRLF in new files.
- **Styling classes:** Use Tailwind CSS utility classes with `dark:` variants and project component classes defined in `src/index.css` (`.glass-card`, `.btn-primary`, `.btn-secondary`, `.sidebar-link`, `.sidebar-link-active`). Merge conditional classes with `clsx` + `tailwind-merge` (see local `cn()` helper in `src/components/layout/Sidebar.jsx`).
- **Role-based theming:** `src/App.jsx` applies `theme-${user?.role || 'guest'}` at the root container; `src/index.css` overrides `--role-primary`, `.text-primary-600`, `.bg-primary-600`, `.border-primary-600`, and `.btn-primary` for `.theme-farmer` (`#16a34a`), `.theme-provider` (`#d97706`), and `.theme-admin` (`#2563eb`).

**Linting:**
- **Tool:** ESLint 9 flat config at `eslint.config.js` (`eslint` `^9.39.1`).
- **Extended configs:**
  - `@eslint/js` `recommended`
  - `eslint-plugin-react-hooks` `flat.recommended` (includes React Compiler rules `react-hooks/set-state-in-effect` and `react-hooks/immutability`)
  - `eslint-plugin-react-refresh` `vite`
- **Key settings & rules:**
  - `globalIgnores(['dist'])` — **Important:** `.agents/` is NOT ignored, so `npm run lint` (`eslint .`) currently scans `.agents/` and fails with 1,385 problems (1,382 errors, 3 warnings). Run `npx eslint src` to lint application code only.
  - `languageOptions`: `ecmaVersion: 2020`, `parserOptions.ecmaVersion: 'latest'`, `ecmaFeatures: { jsx: true }`, `sourceType: 'module'`, `globals: globals.browser`.
  - `'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]' }]`.
- **Current `npx eslint src` baseline (30 problems: 29 errors, 1 warning):**
  - 22 `no-unused-vars` errors on lowercase `motion` imports from `framer-motion` (used as `<motion.div>`, which does not satisfy `^[A-Z_]`).
  - 4 `react-refresh/only-export-components` errors on `src/context/{Auth,Language,Theme,Wallet}Context.jsx` due to co-exporting hooks alongside Provider components.
  - 2 `react-hooks/set-state-in-effect` errors: `src/components/common/GpsMap.jsx:57` and `src/pages/AIChatbot.jsx:86`.
  - 1 `react-hooks/immutability` error: `src/components/common/GpsMap.jsx:142` (`handleLocate` referenced before declaration).
  - 1 `react-hooks/exhaustive-deps` warning: `src/components/common/GpsMap.jsx:144`.
- Avoid introducing new `set-state-in-effect`, `immutability`, or `exhaustive-deps` violations. For `useEffect` subscriptions, keep `setState` inside the async callback (as done in `src/context/WalletContext.jsx` and `src/pages/Notifications.jsx`).

## Import Organization

**Order (observed across `src/pages/`, `src/components/`, `src/context/`, `src/services/`):**
1. React core imports (`import React, { useState, useEffect, useMemo } from 'react';`)
2. Animation / routing / third-party libraries (`framer-motion`, `react-router-dom`, `firebase/*`, `leaflet`, `chart.js`)
3. Icon imports (`lucide-react`, often multi-line for 5+ icons)
4. UI notification library (`import { toast } from 'react-toastify';`)
5. Internal contexts (`../context/AuthContext`, `../context/WalletContext`, etc.)
6. Internal services (`../services/bookingService`, `../services/equipmentService`, etc.)
7. Internal components (`../components/common/GpsMap`, `./LocationSearch`)
8. Static data / CSS imports (`../data/mockDB`, `'leaflet/dist/leaflet.css'`)

**Example (from `src/pages/ProviderHub.jsx`):**
```javascript
import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Tractor, Clock, CheckCircle2, XCircle, Plus } from 'lucide-react';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext';
import { subscribeProviderBookings, updateBookingStatus } from '../services/bookingService';
import { subscribeProviderEquipments, addEquipment } from '../services/equipmentService';
import GpsMap from '../components/common/GpsMap';
```

**Path Aliases:**
- **None configured.** Use relative imports (`../context/...`, `../services/...`, `./LocationSearch`). Zero `@/` imports exist in `src/`.

**Lazy / Dynamic Imports:**
- Route-level pages (except `Login` and `Register`) are lazy-loaded in `src/App.jsx` via `React.lazy(() => import('./pages/...'))` inside `<Suspense fallback={<PageLoader />}>`.
- Heavy client libraries are dynamically imported inside handlers/effects so Vite splits them cleanly per `vite.config.js` `manualChunks`:
  - `jspdf`: `const { jsPDF } = await import('jspdf');` (`src/pages/Wallet.jsx`)
  - TensorFlow.js & MobileNet: `await import('@tensorflow/tfjs'); const mobilenet = await import('@tensorflow-models/mobilenet');` (`src/pages/AICropScan.jsx`)

## Error Handling

**Patterns:**
- **Service layer (`src/services/*.js`):** Validate inputs early, throw `new Error('...')` with user-safe messages or uppercase sentinel codes (`'INSUFFICIENT_BALANCE'`, `'PROVIDER_WALLET_MISSING'`), and let callers catch and present feedback. Do NOT call `toast` inside `src/services/`.
- **Input sanitization & allowlists:** Trim and slice strings before writing to Firestore (e.g., `.trim().slice(0, 100)` for names/titles, `.slice(0, 500)` for descriptions/notes/messages), enforce numeric bounds with `Number.isInteger()` / `Number.isFinite()`, and guard enums against allowlists (`ALLOWED_TYPES`, `ALLOWED_ROLES`, `BOOKING_STATUS_LABELS`). These mirror checks in `firestore.rules`.
- **Context layer (`src/context/WalletContext.jsx`, `src/context/AuthContext.jsx`):**
  - `WalletContext` catches errors, displays `toast.error(getWalletErrorMessage(err, fallback))`, and returns boolean `true`/`false` to callers.
  - `AuthContext` stores user-facing error text in `authError`, cleans up partial accounts on registration failure (`deleteUser` with `signOut` fallback), and rethrows errors so pages (`Login.jsx`, `Register.jsx`) can map `error.code` (`auth/invalid-credential`, `auth/email-already-in-use`, etc.) to friendly toast messages.
- **UI / Page layer:**
  - Use `try { ... } catch (err) { toast.error(err?.message || 'Fallback'); } finally { setBusy(false); }`.
  - Guard submit/action handlers against duplicate clicks (`if (isProcessing) return;` / `if (!user?.id || busy) return;`).
  - Disable buttons while async actions are pending (`disabled={isSubmitting}` / `disabled={busy}`).
- **Subscription lifecycle & cancellation:**
  - Return the Firestore `onSnapshot` unsubscribe function directly from `useEffect`, or clean up inside `return () => { cancelled = true; unsub(); };`.
  - When a user logs out or switches accounts, scope snapshot state by `uid` (pattern: `const [state, setState] = useState({ uid: null, ... })`, deriving displayed values as `uid && state.uid === uid ? state.data : defaultValue` — see `src/context/WalletContext.jsx` and `src/components/layout/Navbar.jsx`).
  - Pass an `onError` callback to every `subscribe*` call.
- **Atomic multi-document writes:** Use `writeBatch(db)` when creating a document alongside its notification (e.g. `createBooking`, `updateBookingStatus`, `completeBooking`, `AuthContext.register`) and `runTransaction(db, ...)` when reading + updating balances (`spend`, `payRental`). Pass `batchOrTx` to `createNotificationInBatch()`.
- **Firestore constraint note:** In `payRental` (`src/services/walletService.js`), do NOT read the provider's wallet document inside the transaction (Firestore rules disallow reading another user's wallet); use `increment(exactAmount)` and catch `error?.code === 'not-found'` to map to `'PROVIDER_WALLET_MISSING'`.

## Logging

**Framework:** Native `console` only (no logging library or error tracker installed).

**Patterns:**
- **Errors:** Use `console.error('Descriptive context:', error)` in background subscription callbacks, cleanup failures, and non-blocking catch blocks (e.g., `AuthContext.jsx`, `WalletContext.jsx`, `Navbar.jsx`, `GpsMap.jsx`, `LocationSearch.jsx`, `Wallet.jsx`, `Dashboard.jsx`).
- **Debug logs:** Avoid `console.log` in production code. Currently only 2 `console.log` calls remain in `src/pages/AICropScan.jsx` (`"Model loaded successfully"`, `"Predictions:"`).
- **User-facing feedback:** Always pair user-triggered failures with `react-toastify` (`toast.error`, `toast.warn`, `toast.info`, `toast.success`). The global `<ToastContainer position="bottom-right" theme="colored" />` is mounted once in `src/main.jsx`.

## Comments

**When to Comment:**
- Explain *why* and key invariants rather than restating code — e.g., why `payRental` does not read the provider's wallet (`src/services/walletService.js`), why unknown equipment categories fall back to `'prep'` (`src/services/equipmentService.js`), or why Leaflet default marker icons are manually wired (`src/components/common/GpsMap.jsx`).
- Use short inline section comments in long components/pages (`// State`, `// Modals`, `// Form State`, `/* ─── Static Demo Data ─── */` in `src/pages/TractorBooking.jsx`).
- Use inline comments to document allowed union values on state hooks: `const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'credit' | 'debit'`.

**JSDoc/TSDoc:**
- Used selectively for brief summary comments on exported helpers in `src/services/` (no `@param` / `@returns` tags):
  - `normalizeBookingStatus` (`src/services/bookingService.js`)
  - `calculateAverageRating`, `mapEquipmentCategoryToGroup` (`src/services/equipmentService.js`)
  - `createNotificationInBatch` (`src/services/notificationService.js`)
  - `payRental` (`src/services/walletService.js`)

## Function Design

**Size:**
- **Services (`src/services/*.js`):** Well-modularized into focused 10–60 line functions (files are 126–314 lines total).
- **Pages (`src/pages/*.jsx`):** Large monolithic components are common (`TractorBooking.jsx`: 1,082 lines; `ProviderHub.jsx`: 1,067 lines; `Dashboard.jsx`: 724 lines; `Logistics.jsx`: 634 lines; `Wallet.jsx`: 617 lines) combining UI, modals, inline translations/data, and handlers in a single file. For new features, extract reusable helpers into `src/services/` and shared UI into `src/components/common/`.

**Parameters:**
- Subscriptions consistently take `(uid, onData, onError)` (or `(id, onData, onError)`).
- Functions with 4+ values use an options object with destructuring and defaults (`register({ name, email, phone, password, role })`, `payRental({ farmerId, providerId, bookingId, title })`, `buildNotificationPayload({ userId, role = 'farmer', title, message, type = 'info', link = '/', bookingId })`, `createBooking(farmer, machine, details = {})`).
- Guard missing required IDs early (subscriptions invoke `onData?.([])` / `onData?.(null)` and return a no-op `() => {}` unsubscribe function).

**Return Values:**
- **Subscriptions:** Return the Firestore unsubscribe function (or `() => {}` when `uid`/`id` is missing).
- **Mutations returning created items:** Return plain JS object with `id` and client millis timestamps (`createdAt: Date.now()`) for immediate UI use (`createBooking`, `addEquipment`), or the created transaction ID (`topUp`, `spend`, `payRental`).
- **Context action helpers (`WalletContext`):** Return `Promise<boolean>` indicating success/failure so modals can transition steps cleanly without duplicate try/catch blocks.
- **Formatting helpers:** Return strings with safe fallbacks (`'0.0'`, `'Pending'`, `key`).

## Module Design

**Exports:**
- **Pages & components:** Single `export default ComponentName;` at the bottom of the file.
- **Context modules (`src/context/*.jsx`):** Named exports for both `<Name>Provider` and `use<Name>` hook (no default export).
- **Service modules (`src/services/*.js`):** Named exports only for functions and public constants; keep private helpers (`toPlainMillis`, `normalizeDoc`, `sortByCreatedDesc`, `parseWholeRupees`, `buildEquipmentPayload`, `buildStatusNotification`) unexported.
- **Firebase singleton (`src/firebase.js`):** Named exports `auth` and `db`.
- **Mock data (`src/data/mockDB.js`):** Named exports for dataset arrays (`farmers`, `providers`, `tractors`, `bookings`, `schemes`, `diseases`, `transactions`, `notifications`, `reviews`, `cropEstimates`).

**Barrel Files:**
- **Not used.** There are zero `index.js` or `index.jsx` barrel files under `src/`. Always import directly from the specific module file path.

**Translation Pattern:**
- Global UI labels live in `translations` (`en`, `mr`, `hi`) inside `src/context/LanguageContext.jsx` and are accessed via `const { t, lang, setLang } = useLanguage();`. Missing keys fall back to returning the key string itself.
- Feature-specific translations are sometimes inlined in pages (e.g., `t_ui` in `src/pages/TractorBooking.jsx`, `welcomeMsg` in `src/pages/AIChatbot.jsx`). Prefer adding shared keys to `src/context/LanguageContext.jsx` for navigation/common labels.

**Duplicated Service Helpers (Observed Pattern):**
- `toPlainMillis` is defined separately in `bookingService.js`, `equipmentService.js`, `notificationService.js`, and `walletService.js`, and `sortByCreatedDesc` is duplicated in `bookingService.js` and `equipmentService.js`. Do not copy again when adding new services—extract shared Firestore helpers (e.g., `src/services/firestoreUtils.js`) if adding another service.

---

*Convention analysis: 2026-12-22*
