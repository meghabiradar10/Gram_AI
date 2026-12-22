---
last_mapped_commit: 2db8d4bddc12d4e43ec5b474846d3309d402a61b
last_mapped_at: 2026-12-22
---
# Testing Patterns

**Analysis Date:** 2026-12-22

## Test Framework

**Runner:**
- **Not detected.** No automated test runner (`vitest`, `jest`, `mocha`, `playwright`, `cypress`) is installed in `package.json`.
- Config: None (no `vitest.config.*`, `jest.config.*`, or `playwright.config.*`).

**Assertion Library:**
- **Not detected.**

**Run Commands:**
```bash
# No test scripts exist in package.json. Available scripts are:
npm run dev              # Start Vite dev server
npm run build            # Production bundle check (vite build -> dist/)
npm run preview          # Preview production build locally
npm run lint             # Runs `eslint .` (currently fails; includes .agents/)
npx eslint src           # Lint application source only (30 existing problems: 29 errors, 1 warning)
```

## Test File Organization

**Location:**
- **No test files exist** anywhere in the repository (zero `*.test.*` or `*.spec.*` files outside `node_modules/` and `.agents/`).

**Naming:**
- Not established. When adding tests, use Vitest-compatible co-located naming (`<module>.test.js` / `<Component>.test.jsx`) alongside source files in `src/services/`, `src/context/`, `src/components/`, and `src/pages/`, plus a dedicated directory for Firestore rules tests if added (`tests/firestore.rules.test.js`).

**Structure:**
```text
# Current layout (no test directories exist)
src/
├── components/
│   ├── common/          # GpsMap.jsx, LocationSearch.jsx, Skeleton.jsx
│   └── layout/          # Navbar.jsx, Sidebar.jsx
├── context/             # AuthContext.jsx, LanguageContext.jsx, ThemeContext.jsx, WalletContext.jsx
├── data/                # mockDB.js
├── pages/               # 19 route page components
└── services/            # bookingService.js, equipmentService.js, notificationService.js, walletService.js
firestore.rules          # 557 lines of Firestore security & validation rules (no automated tests)
```

## Test Structure

**Suite Organization:**
- Not applicable — no test suites currently exist.

**Patterns:**
- **Manual / static verification only:** Current repository quality gates are `npm run build` and `npx eslint src`, plus manual UI testing against the deployed or local Firebase project.
- **Demo/simulation controls embedded in UI:** Several pages embed simulated flows directly in production code for manual walkthroughs (for example, `Wallet.jsx` simulates payment processing for top-ups with `Wallet Refill (Demo Payment)`, `GpsMap.jsx` generates mock government POI markers relative to the user's coordinates and animates a simulated `TractorMarker` over 15 seconds, and `TractorBooking.jsx` includes `t_ui` strings such as `simulateAccept` / `simulateReject`).
- **Firestore rules as runtime contract:** `firestore.rules` (557 lines) performs strict schema, integer-rupee, allowlist, and ownership validation for `/users`, `/equipments`, `/bookings`, `/wallets`, `/wallets/{uid}/transactions`, and `/notifications`. Changes to `src/services/*.js` must stay synchronized with these rule predicates.

## Mocking

**Framework:** Not detected (no mocking library installed).

**Patterns:**
- **Mock dataset module (app runtime, not test mocks):** `src/data/mockDB.js` exports randomly generated in-memory arrays (`farmers`, `providers`, `tractors`, `bookings`, `schemes`, `diseases`, `transactions`, `notifications`, `reviews`, `cropEstimates`) used directly by prototype pages such as `src/pages/AdminPanel.jsx`, `src/pages/ServiceProviders.jsx`, and `src/pages/AICropScan.jsx`. Note that values use `Math.random()` at module load time, making them non-deterministic.

**What to Mock (recommended when adding tests):**
- `src/firebase.js` (`auth`, `db`) and `firebase/auth` / `firebase/firestore` SDK functions for unit tests of `src/services/*.js` and `src/context/*.jsx`.
- `react-toastify` (`toast.success`, `toast.error`, `toast.info`, `toast.warn`).
- Browser APIs used in components: `navigator.geolocation` (`src/components/common/GpsMap.jsx`), `fetch` to Nominatim OSM (`src/components/common/LocationSearch.jsx`), `localStorage` (`src/context/LanguageContext.jsx`, `src/context/ThemeContext.jsx`), and `SpeechRecognition` (`src/pages/AIChatbot.jsx`).
- Heavy dynamic imports: `jspdf` (`src/pages/Wallet.jsx`), `@tensorflow/tfjs` and `@tensorflow-models/mobilenet` (`src/pages/AICropScan.jsx`).

**What NOT to Mock:**
- Pure helper functions in `src/services/` (`normalizeBookingStatus`, `getBookingStatusLabel`, `calculateAverageRating`, `mapEquipmentCategoryToGroup`, `buildNotificationPayload`).
- Firestore security rules — test `firestore.rules` against the real Firebase Firestore Emulator with `@firebase/rules-unit-testing` rather than mocking rule evaluation.

## Fixtures and Factories

**Test Data:**
- No dedicated test fixtures or factories exist.
- Existing runtime sample data helpers:
  - `addSampleFleet(owner)` in `src/services/equipmentService.js` seeds 3 sample equipment documents (`Mahindra Yuvo 575 DI (Sample)`, `Auto Seed Drill (Sample)`, `Combine Harvester (Sample)`) via `writeBatch`.
  - `src/data/mockDB.js` generates randomized demo arrays using `Math.random()`.

**Location:**
- No `fixtures/` or `__fixtures__/` directory exists. For future automated tests, create deterministic factories (avoiding `Math.random()` and `Date.now()` variance) under `src/test/` or co-located test files.

## Coverage

**Requirements:** None enforced.

**View Coverage:**
- Not configured (no coverage tool such as `@vitest/coverage-v8` or `istanbul`/`c8` is installed).

**High-Priority Coverage Targets (pure logic & critical flows):**
1. **Pure service helpers (no Firebase mocking required):**
   - `normalizeBookingStatus`, `getBookingStatusLabel` (`src/services/bookingService.js`)
   - `calculateAverageRating`, `mapEquipmentCategoryToGroup` (`src/services/equipmentService.js`)
   - `buildNotificationPayload` (`src/services/notificationService.js`)
2. **Financial & transactional logic (high regression risk):**
   - `topUp`, `spend`, `payout`, `payRental` (`src/services/walletService.js`) — integer-rupee enforcement, max top-up ₹10,000, `INSUFFICIENT_BALANCE`, `PROVIDER_WALLET_MISSING`, atomic farmer debit + provider `increment()` + `rental_<bookingId>` idempotent tx IDs + booking completion.
   - `WalletContext` (`src/context/WalletContext.jsx`) — `uid`-scoped state isolation on account switch, role gating on `requestPayout`.
3. **Booking lifecycle & notifications:**
   - `createBooking`, `updateBookingStatus`, `updateBookingPayment`, `completeBooking` (`src/services/bookingService.js`).
   - `markNotificationAsRead`, `clearAllNotifications` (`src/services/notificationService.js`).
4. **Auth & role routing:**
   - `AuthProvider` (`src/context/AuthContext.jsx`) — atomic `users` + `wallets` batch creation, rollback via `deleteUser` on failure, missing profile / missing role sign-out handling.
   - `ProtectedRoute` (`src/App.jsx`) — unauthenticated redirect to `/login`, role restriction redirects for `/admin`, `/admin/:tab`, and `/provider-hub`.
5. **Security rules (`firestore.rules`):**
   - All allow/deny branches for `users`, `equipments`, `bookings`, `wallets`, `transactions`, and `notifications`, especially cross-user isolation, `isValidBookingUpdate`, `isValidProviderRentalCredit`, integer-only monetary checks, and default deny (`match /{document=**}`).
6. **Form validation & external API failures:**
   - `src/pages/Register.jsx` (10-digit phone, email regex, min 6-char password), `src/pages/Login.jsx` (`auth/*` error mapping).
   - `src/components/common/LocationSearch.jsx` (debounce, non-OK fetch error state, clear behavior).

## Test Types

**Unit Tests:**
- Not used yet. Recommended runner: `vitest` (aligns natively with Vite 7 in `vite.config.js`).

**Integration Tests:**
- Not used yet. Highest value: Firebase Emulator Suite tests for `firestore.rules` and service-layer batch/transaction flows (`bookingService.js`, `walletService.js`, `notificationService.js`, `AuthContext.jsx`).

**E2E Tests:**
- Not used yet. Note `firebase.json` does not currently define an `emulators` block, and there is no CI workflow (`.github/workflows/` absent).

## Common Patterns

**Async Testing:**
- Not applicable — no tests currently exist.
- Codebase async APIs use Promises (`async`/`await`) and Firestore `onSnapshot` unsubscribe callbacks. When testing Firestore mutations, verify both the resolved value and error rejections (e.g., `await expect(createBooking(...)).rejects.toThrow(...)`).

**Error Testing:**
- Not applicable — no tests currently exist.
- Service functions throw descriptive `Error` messages or sentinel codes (`'INSUFFICIENT_BALANCE'`, `'PROVIDER_WALLET_MISSING'`). Assert both validation errors (non-integer amounts, negative/zero amounts, exceeding limits, missing IDs, self-booking) and mapped user-facing messages (`getWalletErrorMessage`, `getLoginErrorMessage`, `getRegisterErrorMessage`).

---

*Testing analysis: 2026-12-22*
