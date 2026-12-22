---
last_mapped_commit: 2db8d4bddc12d4e43ec5b474846d3309d402a61b
last_mapped_at: 2026-12-22
---
# Codebase Concerns

**Analysis Date:** 2026-12-22

## Tech Debt

**Monolithic Page Components:**
- Issue: Core workflow pages mix Firestore orchestration, mock fallbacks, PDF generation, geolocation, UI state machines, and inline translations inside single 600–1,082 line files.
- Files: `src/pages/TractorBooking.jsx` (1,082 lines), `src/pages/ProviderHub.jsx` (1,067 lines), `src/pages/Dashboard.jsx` (724 lines), `src/pages/Logistics.jsx` (634 lines), `src/pages/Wallet.jsx` (617 lines), `src/pages/FinancialPlanning.jsx` (522 lines), `src/pages/AgriMarket.jsx` (502 lines)
- Impact: High cognitive load, duplicated status/earnings logic across `src/pages/ProviderHub.jsx` and `src/pages/Dashboard.jsx`, and difficult safe refactoring without tests.
- Fix approach: Extract feature hooks (e.g., booking state machine, equipment fleet filters, receipt PDF generators) and split modals/tabs into focused components under `src/components/`.

**Mixed Live Firestore and Mock/Hardcoded Data:**
- Issue: Only Auth, Equipment, Bookings, Wallets, and Notifications use Firestore. Major modules still render randomized or hardcoded data from `src/data/mockDB.js` or inline arrays, while presenting them as live metrics or official records.
- Files: `src/data/mockDB.js`, `src/pages/AdminPanel.jsx`, `src/pages/Dashboard.jsx` (`FarmerDash` stats, chart, alerts, `bookings.length`; `AdminDash` stats & random `trafficWidths`), `src/pages/AgriMarket.jsx` (hardcoded products & `"Rahul Patil, Pune"` address), `src/pages/Logistics.jsx` (hardcoded `Rajesh Kumar`, `GRM-TR-8821`, `9876543210`), `src/pages/LandLease.jsx` (hardcoded lands & `#LEA-778231`), `src/pages/ServiceProviders.jsx` (mock providers), `src/pages/Pricing.jsx` (simulated 3s subscription), `src/pages/FarmingSolutions.jsx` (hardcoded Q&A), `src/pages/AIChatbot.jsx` (inlined 5-topic keyword matcher)
- Impact: Users see inconsistent numbers (e.g., farmer dashboard always shows `₹42,500` savings and `12` active requests; `AdminPanel.jsx` displays fabricated revenue/user tables) and mock driver phone numbers (`9876543210`).
- Fix approach: Gate unfinished modules behind explicit "Demo" labels or back them with real Firestore collections, and replace `src/data/mockDB.js` imports in production dashboards with live queries.

**Hardcoded Seed/Fallback Values in Live Services:**
- Issue: Live Firestore services inject fabricated ratings, fallback coordinates, and static driver info into real records and UI.
- Files: `src/services/equipmentService.js` (`rating: 4.8` default on create in `buildEquipmentPayload` and `addSampleFleet`), `src/pages/ProviderHub.jsx` (`rating: 4.8, reviewsCount: 0` passed on create), `src/pages/TractorBooking.jsx` (static `DRIVER` object used as fallback for phone, distance, and call feedback text `"Is Raju Bhai coming?"`), `src/pages/Dashboard.jsx` (hardcoded `humidity: 75` in `useWeather`), `src/components/common/GpsMap.jsx` (mock government service POIs offset from user location)
- Impact: New equipment displays a `4.8` rating with `0` reviews; farmers see fake driver names/phone numbers and inaccurate weather humidity.
- Fix approach: Default new equipment `rating` to `null` (or `0`) and display `"New"` when `reviewsCount === 0`; remove static `DRIVER` fallbacks from `src/pages/TractorBooking.jsx`; fetch humidity from Open-Meteo `current` fields instead of hardcoding `75`.

**Client-Side ESLint Configuration Broken & Ignoring Source Debt:**
- Issue: `eslint.config.js` only ignores `dist/`, causing `npm run lint` to scan `.agents/` and fail with 1,385 problems (1,382 errors, 3 warnings). Running `npx eslint src/` alone still fails with 30 problems (29 errors, 1 warning): unused `motion` imports in 17+ files, `react-refresh/only-export-components` in all 4 context files, and React hooks errors in `src/components/common/GpsMap.jsx` and `src/pages/AIChatbot.jsx`.
- Files: `eslint.config.js`, `src/context/AuthContext.jsx`, `src/context/LanguageContext.jsx`, `src/context/ThemeContext.jsx`, `src/context/WalletContext.jsx`, `src/components/common/GpsMap.jsx`, `src/pages/AIChatbot.jsx`
- Impact: `npm run lint` cannot serve as a CI quality gate, and `varsIgnorePattern: '^[A-Z_]'` masks unused capitalized imports (e.g., `LocationSearch` in `src/pages/AgriMarket.jsx`, `User`/`Settings`/`UserCheck` in `src/components/layout/Navbar.jsx`).
- Fix approach: Add `.agents` to `globalIgnores`, tighten `no-unused-vars` (or remove unused `motion` imports), move context hooks or disable `react-refresh/only-export-components` for context modules, and fix the 3 hooks errors.

**In-Service Rule Mismatch on Equipment Ratings:**
- Issue: `updateEquipment` includes `'rating'` and `'reviewsCount'` in `EDITABLE_FIELDS`, whereas `firestore.rules` rejects any equipment update that changes `rating` or `reviewsCount`.
- Files: `src/services/equipmentService.js` (`EDITABLE_FIELDS`), `firestore.rules` (`/equipments/{equipmentId}` update rule)
- Impact: Any future caller passing updated rating/review counts through `updateEquipment` will fail with Firestore `permission-denied`.
- Fix approach: Remove `rating` and `reviewsCount` from `EDITABLE_FIELDS` in `src/services/equipmentService.js` and add a separate server-verified review aggregation flow if ratings are persisted.

**Unreachable / Orphan Route & Role Config Drift:**
- Issue: `/farm-calculator` is registered in `src/App.jsx` with no navigation link in `src/components/layout/Sidebar.jsx` or `src/components/layout/Navbar.jsx`. In `Sidebar.jsx`, admin sub-routes (`/admin/users`, `/admin/reports`, `/admin/settings`) allow only `['admin']`, omitting `'superadmin'`, and the footer status check uses `user?.role !== 'admin'`, while `src/App.jsx` allows `['admin', 'superadmin']`.
- Files: `src/App.jsx`, `src/components/layout/Sidebar.jsx`
- Impact: Users cannot discover `FarmCalculator.jsx` via the UI; `superadmin` users lose sidebar links and see the Upgrade card instead of System Status.
- Fix approach: Add a `/farm-calculator` link to `menuItems` in `src/components/layout/Sidebar.jsx` (or remove the route) and align all admin role checks on `['admin', 'superadmin']`.

**Dead / Non-Functional UI Controls:**
- Issue: Several prominent UI elements have no handlers or only display placeholder toasts.
- Files: `src/components/layout/Navbar.jsx` (search input has no `value`/`onChange`), `src/pages/Logistics.jsx` (From/To swap button has no `onClick`), `src/components/common/GpsMap.jsx` (`Get Directions` and `More Info` buttons on POI panel have no `onClick`), `src/pages/FarmingSolutions.jsx` (upvote, comment, `Read Details`, `Ask Community` buttons have no handlers), `src/pages/AdminPanel.jsx` (block/approve/save/generate/export buttons are toast-only stubs), `src/pages/TractorBooking.jsx` (post-service star rating only shows a toast and never writes to Firestore), `src/pages/GovernmentSchemes.jsx` (`videoUrl: '#'` unused), `src/pages/ServiceProviders.jsx` (`hireNow`, `SOS`, `View Availability` are toast-only)
- Impact: Degrades user trust and obscures which features are actually backed by logic.
- Fix approach: Wire up real handlers or remove/disable unimplemented controls until their backing services exist.

**Duplicate Static Hosting Configurations:**
- Issue: Both Firebase Hosting (`firebase.json`) and Render static hosting (`render.yaml`) are configured for `./dist` with SPA rewrites, without a documented canonical deployment target or security headers.
- Files: `firebase.json`, `render.yaml`
- Impact: Risk of configuration drift between deployment targets and missing HTTP hardening headers.
- Fix approach: Standardize on one hosting target (or document both) and add security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `CSP`) to `firebase.json` / `render.yaml`.

**Deprecated React Handler & Non-Standard Styling Practices:**
- Issue: `src/pages/Logistics.jsx` uses deprecated `onKeyPress` (line 451). `src/index.css` overrides Tailwind utility classes with `!important` for role theming (`.theme-farmer .bg-primary-600`, etc.).
- Files: `src/pages/Logistics.jsx`, `src/index.css`
- Impact: `onKeyPress` is deprecated in React/DOM; `!important` overrides break Tailwind hover/opacity variants and complicate future dark-mode or theme updates.
- Fix approach: Replace `onKeyPress` with `onKeyDown`; refactor role theming to CSS custom properties consumed by Tailwind config colors.

**Leftover / Unused Context Fields & Unwired Localization:**
- Issue: `src/pages/ProviderHub.jsx` reads `user?.village` which `src/context/AuthContext.jsx` never loads. `src/context/AuthContext.jsx` reads `profile.tier`, but `firestore.rules` forbids `tier` on user create and update. `src/components/layout/Sidebar.jsx` hardcodes `"Logout"` instead of `t('logout')`. `src/pages/Dashboard.jsx` renders literal lowercase `"maharashtra"` instead of `t('maharashtra')`. `src/pages/TractorBooking.jsx` defines `t_ui` with only `en` and `mr` (missing `hi`, unlike `LanguageContext.jsx`).
- Files: `src/pages/ProviderHub.jsx`, `src/context/AuthContext.jsx`, `firestore.rules`, `src/components/layout/Sidebar.jsx`, `src/pages/Dashboard.jsx`, `src/pages/TractorBooking.jsx`
- Impact: Broken Hindi experience on tractor booking, unpersistable tier upgrades, and dead user profile lookups.
- Fix approach: Align user profile fields across `AuthContext.jsx` and `firestore.rules`, replace hardcoded UI strings with `t(...)`, and add `hi` translations to `TractorBooking.jsx`.

**Hardcoded External Image Hotlinks:**
- Issue: Multiple pages hotlink product/driver/background images directly from external third-party CDNs (Unsplash, Flaticon, Amazon, IndiaMART, Google `encrypted-tbn0`, IFFCO, transparenttextures) rather than bundling assets in `public/assets/`.
- Files: `src/data/mockDB.js`, `src/pages/Logistics.jsx`, `src/pages/FarmingSolutions.jsx`, `src/pages/FinancialPlanning.jsx`
- Impact: Broken images when offline, hotlink blocking, slow loads, and third-party tracking/availability risk (one `encrypted-tbn0` URL in `src/pages/FarmingSolutions.jsx:32` even looks truncated/synthetic).
- Fix approach: Download or generate licensed assets under `public/assets/` and add `onError` fallback handlers like `src/pages/ProviderHub.jsx` already uses.

## Known Bugs

**Wallet Deductions Without Order/Shipment Persistence:**
- Symptoms: Farmers who pay via wallet in `AgriMarket.jsx` or `Logistics.jsx` have their Firestore wallet balance permanently debited, but the order/shipment exists only in ephemeral React state and disappears on refresh or navigation.
- Files: `src/pages/AgriMarket.jsx` (`handlePlaceOrder`), `src/pages/Logistics.jsx` (`handleConfirmBooking`)
- Trigger: Complete checkout in `AgriMarket` using `Wallet` or confirm a booking in `Logistics`, then reload the page.
- Workaround: Transaction debit remains visible in `Wallet.jsx` transaction history, but order/shipment details and receipts are unrecoverable.

**Infinite/Redundant State Sync Loop Between `TractorBooking` and `GpsMap`:**
- Symptoms: `GpsMap` triggers `onLocationChange(userLocation)` inside a `useEffect([userLocation, onLocationChange])`. `TractorBooking.jsx` passes an inline arrow function that calls `setVillage` and `setLocation`. On mount, `GpsMap` also auto-locates and resets `userLocation` to `'Pune'` or `'Live Loc'`, overwriting user input.
- Files: `src/components/common/GpsMap.jsx` (lines 133–144), `src/pages/TractorBooking.jsx` (lines 566–575)
- Trigger: Open `/tractors` and type or select a village before GPS resolves.
- Workaround: Re-select the location after geolocation completes.

**Equipment Billing Unit Mismatch (`per acre` / `per day` Treated as `per hour`):**
- Symptoms: `ProviderHub.jsx` lets providers set `priceUnit` to `'per hour'`, `'per acre'`, or `'per day'`, but `TractorBooking.jsx` ignores `priceUnit`, displays every machine as `/hr`, and multiplies `pricePerHour * estHours`.
- Files: `src/pages/ProviderHub.jsx` (lines 885–894), `src/pages/TractorBooking.jsx` (lines 197, 548, 725)
- Trigger: List a machine priced `₹5,000 per day` or `₹1,200 per acre` and book it as a farmer.
- Workaround: Only list equipment priced `per hour`.

**CSV Export Outputs `"Invalid Date"` for Every Wallet Transaction:**
- Symptoms: `handleExportCSV` formats `new Date(tx.date).toLocaleDateString()`, but `src/services/walletService.js` normalizes transactions with `createdAt`, not `date`.
- Files: `src/pages/Wallet.jsx` (line 176), `src/services/walletService.js` (line 88)
- Trigger: Click the Download CSV button in `/wallet` with at least one Firestore transaction.
- Workaround: Download individual PDF receipts (which properly use `tx.createdAt || tx.date`).

**Non-Deterministic / Unsorted Notification Window:**
- Symptoms: `subscribeNotifications` queries `where('userId', '==', uid), limit(50)` without `orderBy('createdAt', 'desc')`, then sorts those 50 docs client-side.
- Files: `src/services/notificationService.js` (lines 79–98)
- Trigger: Any user accumulating more than 50 notifications may stop seeing their newest notifications.
- Workaround: Click "Clear All" in `/notifications`.

**Devanagari (Marathi/Hindi) Text Garbled in Generated PDFs:**
- Symptoms: All PDF generators use `jsPDF`'s built-in Helvetica font, which lacks Devanagari glyphs. Marathi/Hindi titles, product names, and descriptions export as garbled characters.
- Files: `src/pages/GovernmentSchemes.jsx`, `src/pages/AgriMarket.jsx`, `src/pages/TractorBooking.jsx`, `src/pages/FarmCalculator.jsx`, `src/pages/FinancialPlanning.jsx`, `src/pages/LandLease.jsx`, `src/pages/Wallet.jsx`, `src/pages/AICropScan.jsx`
- Trigger: Switch language to Marathi (`mr`) or Hindi (`hi`) and download any PDF report/receipt.
- Workaround: Switch language to English (`en`) before exporting PDFs.

**Crash Risk on Corrupted `localStorage` Values:**
- Symptoms: `LanguageContext.jsx` executes `translations[lang][key]` with no guard if `gramai_lang` is set to an unsupported value (throws `TypeError` crashing the app). `FinancialPlanning.jsx` calls `JSON.parse(saved)` without `try/catch` and also overwrites the new user's `localStorage` key when `user?.id` changes without remounting.
- Files: `src/context/LanguageContext.jsx` (line 171), `src/pages/FinancialPlanning.jsx` (lines 73–94)
- Trigger: Corrupt `gramai_lang` or `gramai_farm_transactions_<uid>` in `localStorage`, or switch accounts while `/financial-planning` is mounted.
- Workaround: Clear browser `localStorage`.

**Ephemeral Active Booking State in `TractorBooking.jsx`:**
- Symptoms: `activeBookingId`, `selectedMachine`, and `stage` live only in component state. Refreshing or navigating away leaves the booking orphaned in Firestore with no farmer-side "My Bookings" view to resume, track, or pay. Also, rejecting a booking clears `activeBookingId` but not `activeBooking`.
- Files: `src/pages/TractorBooking.jsx` (lines 170–179, 868–876)
- Trigger: Create a booking, then refresh `/tractors` or navigate to `/dashboard`.
- Workaround: None in the farmer UI; only the provider sees the booking in `/provider-hub`.

**Misleading / Broken Revenue Calculation on Provider Dashboards:**
- Symptoms: `totalEarnings` / `totalRevenue` sums `b.amount` for all `COMPLETED` bookings, including unpaid `'Credit / Pay Later'` and `'Pay on Delivery'` bookings, not just settled wallet payments.
- Files: `src/pages/ProviderHub.jsx` (lines 101–105), `src/pages/Dashboard.jsx` (lines 322–324)
- Trigger: Complete a cash or credit booking and inspect the Total Revenue card.
- Workaround: Compare against actual wallet credits in `/wallet`.

**Missing Numeric Input Validation (`landSize`, `acreage`, `origin === destination`):**
- Symptoms: `TractorBooking.jsx` allows empty, `0`, or negative `landSize`, silently falling back to `2` hours in `handleBook` while displaying `0` or `NaN` in the UI. `FarmCalculator.jsx` accepts `0` or negative `acreage` (`step` also jumps from `2` to `4`). `Logistics.jsx` allows `origin === destination` (`realDistance = 0`), causing wallet `spendFunds` to reject `₹0`.
- Files: `src/pages/TractorBooking.jsx` (lines 446, 548–550, 594), `src/pages/FarmCalculator.jsx` (lines 51–55, 211), `src/pages/Logistics.jsx` (lines 100–110, 232–245)
- Trigger: Enter `0` or `-1` for land size/acreage, or set identical pickup and drop points.
- Workaround: Enter positive numeric values and distinct locations.

**False-Positive Crop Disease Scan & Stale Unmounted Timers:**
- Symptoms: `AICropScan.jsx` runs generic ImageNet MobileNetV2 and maps unrelated class names via substring heuristics (`'fabric'` → cotton disease, `'orange'` → tomato/citrus, default → Rice Blast). Its non-plant check (`!isPlant && topProb < 25`) allows high-confidence non-plant photos (e.g., pets, furniture) through as crop diseases. Also, `progressInterval` and `setTimeout` are not cleared on unmount, `startScan()` does not retry once `model` finishes loading, and `doc.save()` uses unsanitized `result.name` with unwrapped PDF text.
- Files: `src/pages/AICropScan.jsx` (lines 80–191, 193–206, 224)
- Trigger: Upload a clear photo of any non-plant object or upload before MobileNet finishes loading.
- Workaround: Wait for the green `NN Engine` badge and treat results as demo-only.

**`AIChatbot.jsx` Overlapping Speech & Stale Closure:**
- Symptoms: `window.speechSynthesis.speak()` never cancels previous utterances or cleans up on unmount; `SpeechRecognition` is not aborted on unmount; `setTimeout(() => handleSend(speechResult), 500)` captures a stale `handleSend`/`lang` closure.
- Files: `src/pages/AIChatbot.jsx` (lines 122–158)
- Trigger: Send multiple messages quickly or switch language/route during voice recognition.
- Workaround: Manually wait for speech to finish before sending the next prompt.

**`LocationSearch.jsx` Debounce Leak & Out-of-Order Race Condition:**
- Symptoms: `timeoutRef.current` is not cleared on unmount, and concurrent `fetch` calls to Nominatim lack `AbortController`, so a slower older request can overwrite newer search results.
- Files: `src/components/common/LocationSearch.jsx` (lines 36–72)
- Trigger: Type quickly, delete text, or navigate away during an in-flight search.
- Workaround: Pause >500ms after typing before selecting a result.

**`TractorBooking.jsx` Hardcoded Receipt Start Time & Unbounded Modal Dismiss:**
- Symptoms: Receipt PDF prints `Time Started: new Date(Date.now() - 3600000)` (always 1 hour ago) and makes an unverified subsidy-proof claim. In `AgriMarket.jsx`, clicking the checkout modal backdrop closes it even while `isPlacingOrder` is true or after order completion without clearing `cart`. In `Wallet.jsx`, `requestPayout` modal backdrop closes during processing (`showPayoutModal` lacks `!isProcessing` guard).
- Files: `src/pages/TractorBooking.jsx` (lines 257, 286), `src/pages/AgriMarket.jsx` (line 431), `src/pages/Wallet.jsx` (line 519)
- Trigger: Download tractor receipt or click outside modal while submitting.
- Workaround: Wait for completion toasts before clicking outside modals.

**`TractorBooking.jsx` Back-Navigation Desyncs UI From Booking State:**
- Symptoms: Back buttons on `waiting_acceptance`, `payment`, `arriving`, and `inprogress` panels let farmers step backwards into earlier UI stages without cancelling or reverting the Firestore booking status.
- Files: `src/pages/TractorBooking.jsx` (lines 740, 886, 922, 1020)
- Trigger: Click the back arrow after a booking is created or started.
- Workaround: Do not use the panel back button once a booking is submitted.

**`Logistics.jsx` Infinite Looping Truck Animation & Unrevoked Blob URL:**
- Symptoms: The truck map animation resets to `origin` whenever it nears/overshoots `destination`, looping indefinitely. `Wallet.jsx` `handleExportCSV` creates an object URL with `window.URL.createObjectURL(blob)` without revoking it.
- Files: `src/pages/Logistics.jsx` (lines 249–276), `src/pages/Wallet.jsx` (lines 179–184)
- Trigger: Leave `/logistics` open on the Track tab; repeatedly export CSV in `/wallet`.
- Workaround: None needed for short sessions.

## Security Considerations

**Unlimited Client-Side Wallet Top-Up & Unverified Debits (Spark Plan Limitation):**
- Risk: Because the app runs on Firebase Spark plan with no Cloud Functions or payment gateway webhooks, any authenticated user can repeatedly invoke `topUp` (up to `₹10,000` per call) via the client SDK to mint unlimited virtual wallet balance, and can trigger self-debits (`market`, `logistics`, `payout`) without external payment verification. Explicitly acknowledged in `firestore.rules`.
- Files: `firestore.rules` (lines 483–508), `src/services/walletService.js`
- Current mitigation: Per-call `₹10,000` top-up cap, integer rupee bounds, append-only transaction ledger, and atomic cross-user rental transfers strictly tied to `IN PROGRESS -> COMPLETED` bookings and `booking.amount`.
- Recommendations: Migrate wallet top-ups, payouts, and order settlements to Cloud Functions (Blaze plan) backed by verified Razorpay/Stripe webhooks before handling real money.

**Client-Controlled Booking Amount & Discount Tampering:**
- Risk: `firestore.rules` `isValidBookingCreate` validates that `equipmentId` exists and `ownerId == data.providerId`, but does NOT verify that `data.amount` equals `equipment.pricePerHour * data.hours` (or validate group booking eligibility). A malicious client can submit a booking for any equipment with `amount: 1` (minimum valid int), and the provider/UI may accept it unnoticed; the `isGroup` `-20%` discount in `TractorBooking.jsx` is a pure client boolean toggle with no actual group verification.
- Files: `firestore.rules` (`isValidBookingCreate`, lines 211–223), `src/services/bookingService.js` (`createBooking`), `src/pages/TractorBooking.jsx` (`isGroup`, `handleBook`)
- Current mitigation: `amount` is immutable after creation and bounded to `1..1000000`; `provider` must manually accept the booking.
- Recommendations: Enforce server-side or rule-based price validation (`data.amount >= ...`) against the referenced equipment doc (taking integer rounding and pricing unit into account), or compute booking totals in a Cloud Function.

**CSV Formula Injection in Wallet Export:**
- Risk: `handleExportCSV` quotes `tx.title` and escapes double quotes, but does not neutralize spreadsheet formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`). A crafted transaction title could execute formulas when opened in Excel/Sheets.
- Files: `src/pages/Wallet.jsx` (lines 170–185)
- Current mitigation: Double quotes are escaped (`replace(/"/g, '""')`); transaction titles are capped at 100 chars by `firestore.rules`.
- Recommendations: Prefix cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r` with a single quote (`'`) before CSV serialization.

**Unvalidated File Upload Size/Type in AI Crop Scan:**
- Risk: `handleImageUpload` calls `FileReader.readAsDataURL(file)` without checking file MIME type or byte size. Uploading a huge image or non-image file can freeze/crash the browser tab.
- Files: `src/pages/AICropScan.jsx` (lines 48–59)
- Current mitigation: `<input accept="image/*">` attribute only (easily bypassed).
- Recommendations: Validate `file.type` against an allowlist (`image/jpeg`, `image/png`, `image/webp`) and reject files exceeding a size limit (e.g., 5–10 MB).

**Unsandboxed External `<iframe>` & Reverse Tabnabbing Links:**
- Risk: `LandLease.jsx` embeds `https://bhulekh.mahabhumi.gov.in/` in an `<iframe>` without a `sandbox` attribute (which also fails on browsers if the government portal sends `X-Frame-Options: DENY`). `GovernmentSchemes.jsx` line 410 opens `selectedScheme.website` with `target="_blank"` without `rel="noopener noreferrer"`. `Logistics.jsx` line 212 calls `window.open(..., '_blank')` without `'noopener,noreferrer'`.
- Files: `src/pages/LandLease.jsx` (line 346), `src/pages/GovernmentSchemes.jsx` (line 410), `src/pages/Logistics.jsx` (line 212)
- Current mitigation: `GovernmentSchemes.jsx` line 286 already uses `rel="noopener noreferrer"`.
- Recommendations: Replace the Bhulekh `<iframe>` with an external link button (`rel="noopener noreferrer"`), and add `noopener,noreferrer` to the remaining external links and `window.open` calls.

**No Security Headers in Hosting Config:**
- Risk: Neither `firebase.json` nor `render.yaml` sets `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, or `Permissions-Policy`.
- Files: `firebase.json`, `render.yaml`
- Current mitigation: Firebase Hosting defaults (HTTPS enforced).
- Recommendations: Add hardened HTTP response headers in `firebase.json` (and `render.yaml` if retained), starting with `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and a scoped CSP.

**Unprotected Admin Provisioning Path & Client-Side Role Gating:**
- Risk: `src/App.jsx` defines `/admin` and `/admin/:tab` gated by `roles={['admin', 'superadmin']}`, yet `firestore.rules` restricts user creation strictly to `['farmer', 'provider']` and makes `role` immutable. No admin Firestore rules exist either (default-deny). While client routes cannot bypass Firestore rules, there is no documented/supported admin provisioning workflow (must be done manually in Firebase Console / Admin SDK).
- Files: `src/App.jsx`, `firestore.rules`
- Current mitigation: Firestore rules reject non-owner reads/writes to PII, wallets, and bookings regardless of client UI role.
- Recommendations: Implement Firebase Custom Claims via Admin SDK for admin roles and add explicit rule checks before wiring `AdminPanel.jsx` to Firestore.

**Environment File Hygiene:**
- Risk: `.gitignore` ignores `.env` and `.env.local` (and `*.local`), and neither is tracked in git (only `.env.example` is tracked). However, `.env.production` or `.env.*` (other than `.local`) are not explicitly ignored.
- Files: `.gitignore` (lines 11–13)
- Current mitigation: Firebase Web config uses `VITE_FIREBASE_*` public identifiers; `.env.local` is untracked.
- Recommendations: Keep ignoring `.env.*` with `!.env.example` in `.gitignore`, and never place server secrets in `VITE_*` variables (which are bundled into client JS).

**Public External API Calls Without Rate Limiting / Proxy:**
- Risk: `LocationSearch.jsx` and `TractorBooking.jsx` call OpenStreetMap Nominatim directly from end-user browsers on every search/GPS lookup. Nominatim's usage policy restricts client-side autocomplete and may block the app or users' IPs under load.
- Files: `src/components/common/LocationSearch.jsx` (line 46), `src/pages/TractorBooking.jsx` (line 406)
- Current mitigation: 500ms debounce and `val.length < 3` guard in `LocationSearch.jsx`.
- Recommendations: Cache geocoding queries, increase debounce, add proper `User-Agent`/attribution, or proxy through a backend/geocoding provider with an SLA.

## Performance Bottlenecks

**Heavy Client-Side ML Bundle & Eager Model Load on `/ai-scan`:**
- Problem: Visiting `/ai-scan` immediately imports `@tensorflow/tfjs` + `@tensorflow-models/mobilenet` and downloads MobileNet weights over the network, hurting load time and data usage on rural mobile connections.
- Files: `src/pages/AICropScan.jsx` (lines 32–46), `vite.config.js`
- Cause: Model download triggers automatically inside `useEffect` on page mount before the user uploads any image.
- Improvement path: Lazy-load the model only after the user selects an image (or clicks "Load AI"), or move inference to a lightweight server/edge API.

**Artificial 2-Second Loading Skeleton Delay on Dashboard:**
- Problem: `Dashboard.jsx` blocks rendering stats with a hardcoded `setTimeout(() => setLoading(false), 2000)` on every mount, even when data is already loaded or static.
- Files: `src/pages/Dashboard.jsx` (lines 708–711)
- Cause: Simulated loading delay left over from hackathon prototype.
- Improvement path: Drive `loading` directly from actual async subscription/fetch state and remove the hardcoded 2s timeout.

**Unbounded Real-Time Firestore Listeners & Client-Side Sorting:**
- Problem: Equipment and booking listeners attach `onSnapshot` queries without `limit()` or server-side `orderBy()`, downloading entire collections into memory and sorting client-side on every update.
- Files: `src/services/equipmentService.js` (`subscribeProviderEquipments`, `subscribeAvailableEquipments`), `src/services/bookingService.js` (`subscribeProviderBookings`, `subscribeFarmerBookings`)
- Cause: Avoids creating composite Firestore indexes during prototyping.
- Improvement path: Define composite indexes in `firestore.indexes.json` and add server-side `orderBy('createdAt', 'desc')` + `limit(...)` with pagination.

**Unmemoized Map Icon Construction & Frequent React Renders in Maps:**
- Problem: `Logistics.jsx` creates a `new L.Icon(...)` on every 100ms truck position tick and updates `truckPos` state 10 times/second. `GpsMap.jsx` calls `setRemainingTime` inside `requestAnimationFrame` (~60 state updates/sec) and recreates inline `divIcon` HTML on every frame.
- Files: `src/pages/Logistics.jsx` (lines 250–276, 409–416), `src/components/common/GpsMap.jsx` (lines 67–108)
- Cause: Animation loops drive React component state instead of updating Leaflet marker refs directly or throttling ticks to 1Hz.
- Improvement path: Memoize `L.Icon` instances, throttle countdown state updates to 1s intervals, and move marker position via Leaflet's `markerRef.current.setLatLng(...)`.

**Duplicated `subscribeNotifications` Subscriptions:**
- Problem: When viewing `/notifications`, both `Navbar.jsx` and `Notifications.jsx` open separate `onSnapshot` listeners to the same `notifications` query.
- Files: `src/components/layout/Navbar.jsx`, `src/pages/Notifications.jsx`
- Cause: No shared `NotificationContext` or subscription cache.
- Improvement path: Lift notification state into a context provider (similar to `WalletContext.jsx`) so the app maintains one listener per signed-in user.

## Fragile Areas

**Firestore Booking + Dual-Wallet Settlement Transaction:**
- Files: `src/services/walletService.js` (`payRental`), `src/services/bookingService.js`, `firestore.rules` (lines 234–385)
- Why fragile: `payRental` relies on exact coupling between client transaction IDs (`rental_<bookingId>`), `lastTxId` pointers, `increment()`, cross-document `getAfter()` checks in `firestore.rules` (near Firestore's rule read limits), and `booking.status == 'IN PROGRESS'`. Any field rename or missing provider wallet doc breaks payment atomically (`PROVIDER_WALLET_MISSING`).
- Safe modification: Always test rule and service changes together against the Firebase Firestore Emulator; never change `txId` format, `lastTxId`, or booking status literals in isolation.
- Test coverage: None (no automated emulator or unit tests).

**Auth Registration Rollback Path:**
- Files: `src/context/AuthContext.jsx` (lines 118–178)
- Why fragile: `register()` creates the Firebase Auth account first, then batch-writes `users/{uid}` and `wallets/{uid}`. If the batch fails (e.g., offline or rule error), `deleteUser` attempts cleanup, but if that also fails, the Auth user is orphaned with no Firestore profile and permanently blocked from signing in (`"User profile not found"`). The `registeringRef` ref coordinates with `onAuthStateChanged` to prevent race conditions.
- Safe modification: Preserve `registeringRef` gating and verify both happy-path and simulated Firestore write-failure recovery.
- Test coverage: None.

**Multi-Step Booking State Machine (`TractorBooking.jsx`):**
- Files: `src/pages/TractorBooking.jsx` (lines 160–555, 580–1078)
- Why fragile: Seven implicit string stages (`search`, `category`, `select`, `waiting_acceptance`, `payment`, `arriving`, `inprogress`, `completed`) interact with real-time Firestore `bookingStatus` updates, `bookingStatusRef`, payment mode selection, and `GpsMap` callbacks. Back buttons and refresh lose or desync state.
- Safe modification: Keep UI stage transitions strictly derived from `activeBooking.status` and persist `activeBookingId` (or load latest open booking via `subscribeFarmerBookings`).
- Test coverage: None.

**`AICropScan.jsx` Image-to-Disease Heuristic Pipeline:**
- Files: `src/pages/AICropScan.jsx` (lines 105–183)
- Why fragile: Hardcoded index fallbacks into `src/data/mockDB.js` (`diseases[0]`..`diseases[7]`) break silently if the `diseases` array order changes; substring checks conflict (e.g., `'orange'` matches tomato before citrus).
- Safe modification: Replace positional index fallbacks with explicit IDs and guard against missing entries.
- Test coverage: None.

**Missing Error Boundary Around Lazy Routes & Missing 404 Route:**
- Files: `src/App.jsx`, `src/main.jsx`
- Why fragile: All 17 authenticated pages are `React.lazy()` imports inside `<Suspense>` with no Error Boundary and no `<Route path="*" />`. A network drop during chunk fetch (or post-deploy stale chunk hash) produces a white screen crash, and unknown URLs render an empty `<main>` pane.
- Safe modification: Wrap `<Suspense>` in a React Error Boundary with a reload prompt, and add a catch-all `<Route path="*" element={<Navigate to="/" replace />} />` (or 404 component).
- Test coverage: None.

## Scaling Limits

**Firestore Security Rules `get()`/`getAfter()` Quota:**
- Current capacity: `isValidProviderRentalCredit` uses 1 `get` + 3 `getAfter` calls (plus `isValidBookingUpdate` and `isValidTransactionCreate` cross-checks) inside a single transaction.
- Limit: Firestore enforces strict per-request document read call limits in security rules (10 single-doc calls per request, 20 for multi-doc transactions/batches). Adding even one more cross-document check (e.g., reading `equipments/{id}` for price validation during payment) risks hitting the rule evaluation limit.
- Scaling path: Move multi-document financial transactions into Cloud Functions using the Admin SDK, where rules do not apply.

**Unbounded Equipment & Booking Queries:**
- Current capacity: Works cleanly for hackathon-scale fleets (tens of listings/bookings).
- Limit: `subscribeAvailableEquipments` fetches *every* available equipment document across all regions/districts with zero geo-filtering or pagination, increasing Firestore read costs and client memory linearly with total platform listings.
- Scaling path: Add district/geohash filtering, composite indexes, and paginated queries (`limit` + `startAfter`).

**`clearAllNotifications` Batch Limit:**
- Current capacity: Deletes up to `400` notifications in a single `writeBatch`.
- Limit: Firestore batches cap at 500 writes, and users with >400 notifications must click "Clear All" multiple times to empty the list.
- Scaling path: Loop in chunks of 400 until empty, or implement TTL/Cloud Function cleanup.

**`wallets/{uid}/transactions` Display Cap:**
- Current capacity: `subscribeTransactions` loads the latest `50` transactions.
- Limit: `Wallet.jsx` computes `totalCredits` ("Total In" / "Rental Earnings") and `totalDebits` ("Total Out") by summing only those last 50 loaded transactions — silently undercounting lifetime totals once a user exceeds 50 transactions, and CSV export only exports the 50 loaded rows.
- Scaling path: Store aggregated `totalCredits`/`totalDebits` counters on the wallet doc (maintained server-side) and add paginated history loading / full-history export.

**OpenStreetMap Public Tile & Nominatim Limits:**
- Current capacity: Suitable for low-traffic demos.
- Limit: Free public OSM tiles and Nominatim enforce strict rate limits and forbid heavy commercial/autocomplete usage.
- Scaling path: Move to a paid/self-hosted tile & geocoding provider (e.g., Mapbox, Google Maps, or self-hosted Nominatim/Photon).

**Single-File `localStorage` Ledger:**
- Current capacity: `FinancialPlanning.jsx` stores all ledger entries under a single JSON key in browser `localStorage`.
- Limit: ~5MB browser quota, single-device only, lost on cache clear.
- Scaling path: Migrate ledger entries to a `users/{uid}/ledger` Firestore subcollection.

## Dependencies at Risk

**`@tensorflow/tfjs` (`^4.22.0`) & `@tensorflow-models/mobilenet` (`^2.1.1`):**
- Risk: Very heavy client payload (multiple MB of JS + network-fetched weights), and `@tensorflow-models/mobilenet` 2.1.1 is an older ImageNet-only general classifier (last major update years ago) unsuitable for agricultural disease diagnosis.
- Impact: Slow mobile load times, high rural bandwidth cost, and clinically inaccurate crop advice.
- Migration plan: Replace with a dedicated server-side plant-disease vision API (e.g., Gemini multimodal via Firebase AI Logic or a custom TFLite/ONNX PlantVillage model served via an API).

**`firebase` (`^13.5.1`):**
- Risk: Major version `13.x` with strict dependency alignment; `firebase.json` is configured only for Spark-plan Hosting + Firestore rules (no Cloud Functions, no App Check, no Emulator config).
- Impact: Missing App Check exposes Firestore/Auth APIs to automated abuse against Spark quotas.
- Migration plan: Stay aligned on patched `13.x` releases, add `emulators` config to `firebase.json`, and enable Firebase App Check.

**`react` (`^19.2.0`) Ecosystem Compatibility:**
- Risk: Newer React 19 minor paired with `framer-motion` `^12.34.0`, `react-leaflet` `^5.0.0`, `react-chartjs-2` `^5.3.1`, and `react-toastify` `^11.0.5`. Also note `eslint.config.js` enables `eslint-plugin-react-hooks` `^7.0.1` flat recommended rules, which surface stricter React Compiler rules (`set-state-in-effect`, `immutability`) that existing code currently violates.
- Impact: Upgrading or strict-linting triggers hooks errors in `src/components/common/GpsMap.jsx` and `src/pages/AIChatbot.jsx`.
- Migration plan: Resolve hooks violations flagged by `eslint-plugin-react-hooks` 7 and pin peer-compatible versions with lockfile CI verification.

**`jspdf` (`^4.1.0`):**
- Risk: Default built-in fonts cannot render Devanagari (`mr`/`hi`) Unicode characters used throughout the app.
- Impact: Garbled non-English PDF receipts and reports.
- Migration plan: Embed a Devanagari-capable font (e.g., Noto Sans Devanagari subset) in `jspdf`, or render printable HTML receipt views via `window.print()` with `@media print` styles.

## Missing Critical Features

**No Automated Testing, Firestore Emulator Config, or CI Pipeline:**
- Problem: Zero unit, integration, component, or Firestore security-rule tests exist anywhere in the repo, and no GitHub Actions / CI workflow runs lint, build, or rule checks.
- Blocks: Safe refactoring of `TractorBooking.jsx`, `ProviderHub.jsx`, `walletService.js`, and `firestore.rules` without risking silent regressions in financial transfers or auth flows.

**No Farmer "My Bookings" View or Persistent Booking Recovery:**
- Problem: Providers can view all bookings in `ProviderHub.jsx`, but farmers have no persistent booking list/history page (`subscribeFarmerBookings` exists in `src/services/bookingService.js` but is unused anywhere in `src/`!).
- Blocks: Farmers cannot resume, track, verify payment status, or review past bookings after closing or refreshing `/tractors`.

**No Real Order / Shipment / Lease Persistence:**
- Problem: `AgriMarket.jsx`, `Logistics.jsx`, and `LandLease.jsx` have no Firestore collections or backend services, even though `AgriMarket` and `Logistics` deduct real wallet balances.
- Blocks: Order tracking, fulfillment, refunds, dispute handling, and multi-device consistency.

**No Server-Side Backend / Cloud Functions / Real Payment Gateway:**
- Problem: App runs entirely client-side on Firebase Spark plan with simulated wallet deposits and bank payouts.
- Blocks: Real-money safety, server-side pricing integrity, webhook verification, admin provisioning, push/SMS notifications, and automated booking timeouts.

**No Password Reset, Email Verification, or Profile Editing UI:**
- Problem: `src/pages/Login.jsx` has no "Forgot Password" flow; `src/context/AuthContext.jsx` never calls `sendEmailVerification` or exposes a profile update helper (even though `firestore.rules` explicitly allows owners to update `name` and `phone`).
- Blocks: Self-service account recovery and fixing incorrect phone numbers needed for booking calls.

**No Error Boundary, 404 Page, or Offline Support:**
- Problem: `src/App.jsx` lacks an Error Boundary and catch-all route; there is no PWA manifest/service worker or Firestore offline persistence config for low-connectivity rural areas.
- Blocks: Graceful failure recovery and reliable usage in intermittent village network conditions.

## Test Coverage Gaps

**Firestore Security Rules (`firestore.rules`):**
- What's not tested: All 557 lines of rules — role immutability, equipment owner isolation, booking state transitions, dual-wallet `payRental` cross-document `getAfter()` invariants, top-up caps, notification participant verification, and default-deny catch-all.
- Files: `firestore.rules`
- Risk: Privilege escalation, broken legitimate payments, or silent rule-evaluation quota overflows.
- Priority: High

**Wallet & Dual-Participant Settlement (`walletService.js`, `WalletContext.jsx`):**
- What's not tested: `ensureWallet`, `topUp`, `spend`, `payout`, `payRental` (including `INSUFFICIENT_BALANCE`, `PROVIDER_WALLET_MISSING`, non-integer amounts, and concurrent debit race conditions).
- Files: `src/services/walletService.js`, `src/context/WalletContext.jsx`
- Risk: Financial inconsistency, failed settlements, or lost funds.
- Priority: High

**Booking Lifecycle & Status Normalization (`bookingService.js`, `TractorBooking.jsx`, `ProviderHub.jsx`):**
- What's not tested: `createBooking`, `normalizeBookingStatus`, `updateBookingStatus`, `updateBookingPayment`, `completeBooking`, status transition guards, and notification batch creation.
- Files: `src/services/bookingService.js`, `src/pages/TractorBooking.jsx`, `src/pages/ProviderHub.jsx`
- Risk: Broken farmer↔provider handshake, stuck bookings, or mismatched billing amounts.
- Priority: High

**Auth & Registration Rollback (`AuthContext.jsx`, `Login.jsx`, `Register.jsx`):**
- What's not tested: Login error handling, registration batch commit, `deleteUser` cleanup on Firestore failure, missing-profile sign-out guard, and role-based route protection (`ProtectedRoute`).
- Files: `src/context/AuthContext.jsx`, `src/pages/Login.jsx`, `src/pages/Register.jsx`, `src/App.jsx`
- Risk: Orphaned Auth accounts or broken login/logout transitions.
- Priority: High

**Equipment CRUD & Rating/Category Helpers (`equipmentService.js`):**
- What's not tested: `calculateAverageRating`, `mapEquipmentCategoryToGroup`, `addEquipment`, `updateEquipment` (including the `rating`/`reviewsCount` mismatch), `toggleEquipmentAvailability`, `deleteEquipment`, and `addSampleFleet`.
- Files: `src/services/equipmentService.js`
- Risk: Equipment missing from farmer category tabs or failed edits.
- Priority: Medium

**Notification Service & Unread Badges (`notificationService.js`, `Navbar.jsx`, `Notifications.jsx`):**
- What's not tested: `buildNotificationPayload`, `subscribeNotifications` ordering/limit behavior, `markNotificationAsRead`, `clearAllNotifications` batching.
- Files: `src/services/notificationService.js`, `src/components/layout/Navbar.jsx`, `src/pages/Notifications.jsx`
- Risk: Missing/stale booking alerts for farmers and providers.
- Priority: Medium

**Client Calculators, Exports & Localization (`FarmCalculator.jsx`, `Wallet.jsx`, `LanguageContext.jsx`, `FinancialPlanning.jsx`):**
- What's not tested: Cost/profit math and input validation, CSV export date/escaping, PDF generation, `localStorage` corruption recovery, and translation key completeness across `en`/`mr`/`hi`.
- Files: `src/pages/FarmCalculator.jsx`, `src/pages/Wallet.jsx`, `src/context/LanguageContext.jsx`, `src/pages/FinancialPlanning.jsx`
- Risk: Wrong financial estimates, CSV injection, `"Invalid Date"` exports, or runtime crashes from bad `localStorage`.
- Priority: Medium

**AI Crop Scan & External Integrations (`AICropScan.jsx`, `LocationSearch.jsx`, `GpsMap.jsx`, `Dashboard.jsx`):**
- What's not tested: File upload validation, heuristic mapping, Nominatim error/abort handling, geolocation denial fallback, Open-Meteo API failure fallback.
- Files: `src/pages/AICropScan.jsx`, `src/components/common/LocationSearch.jsx`, `src/components/common/GpsMap.jsx`, `src/pages/Dashboard.jsx`
- Risk: Crashes or infinite render loops when permissions are denied or external APIs fail.
- Priority: Low

---

*Concerns audit: 2026-12-22*
