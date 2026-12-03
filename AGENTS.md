# AGENTS.md — ChronoHealer Engineering & Agent Guidelines

This document defines the architectural invariants, Humanist & Sovereign Engineering Constitution alignment, scientific reference boundaries, module responsibilities, and verification gates for AI coding agents and contributors working on **ChronoHealer**.

---

## 1. Core Architectural Invariants & Constitution Alignment

1. **Humanist & Sovereign Engineering Constitution (`humanist-dev-mcp`)**:
   - **Rule of Three Separation:**
     1. **Pure Domain Core** (`src/utils/jetLagAlgorithm.ts`, `src/utils/icsGenerator.ts`) — deterministic logic with zero DOM, network, or `localStorage` imports.
     2. **Thin I/O Adapters** (`src/utils/flightLookup.ts`, `src/utils/tripStorage.ts`, `src/utils/settingsStorage.ts`, `src/data/airports.ts`, `src/data/researchCitations.ts`).
     3. **Presentation & Control Surface** (`src/app/page.tsx`, `src/app/layout.tsx`, `src/app/globals.css`, `src/components/ServiceWorkerRegistrar.tsx`).
   - **Monochrome-First Display Physics (`Quiet` Pillar):** Calibrated dual polarity (`#F2F2F2`/`#FAFAFA`/`#121212` light, `#121212`/`#1E1E1E`/`#FAFAFA` anti-halation OLED dark with $\ge 7:1$ text contrast), plus 1-Bit E-Ink mode (`#FFFFFF`/`#000000`, `2px` crisp borders, zero transitions). Color is reserved strictly for status/alerts (`Online`, `Offline / Delay`, `Reset`), and timeline events use WCAG 1.4.1 geometric patterns/borders + direct text labels.
   - **Ergonomics & Accessibility:** Minimum `48px` (`--target-min`) touch targets, `16px` body floor, `font-variant-numeric: tabular-nums` on clocks/times, `3px` `:focus-visible` keyboard rings, and `@media (prefers-reduced-motion: reduce)`.
   - **Inclusive Terminology & Path Hygiene:** Keep all prose and identifiers inclusive (no `master`/`slave`, etc.), paths NFC-normalized without whitespace, and UTF-8 bytes under cross-stack budgets.
2. **Strictly Local-First & Offline-Capable**:
   - Every core feature (airport lookup, timezone resolution, circadian schedule generation, mid-flight delay shifting, saved trips, and `.ics` calendar export) MUST run 100% client-side without requiring an internet connection or backend server.
   - Online features (such as live callsign/route lookups via `api.adsbdb.com` in `src/utils/flightLookup.ts`) must always use short timeouts (`2.5s`) and degrade gracefully to embedded offline presets without throwing unhandled errors.
3. **Static Export & GitHub Pages Compatibility**:
   - Next.js is configured with `output: "export"` in `next.config.mjs` (deployed via `.github/workflows/deploy.yml` with dynamic `basePath`).
   - Do not introduce server-only Next.js features (`headers()`, `cookies()`, dynamic server routes without `generateStaticParams`, or runtime API routes) that break static export. Keep client asset/manifest/service-worker references relative (`./`).
4. **Explicit Wall-Clock Timezone Math**:
   - Never use `new Date("YYYY-MM-DDTHH:mm")` to parse flight departure or arrival times, because `new Date()` interprets strings without offsets in the *host browser's current system timezone*.
   - Always use `fromZonedTime(localString, ianaTimezone)` and `formatInTimeZone(utcDate, ianaTimezone, formatStr)` from `date-fns-tz` so calculations are identical regardless of where the user's device is currently located.
5. **Shortest Circadian Path Across the International Date Line**:
   - Timezone differences must be normalized into the range `[-12, +12]` hours via `calculateShortestPhaseShift` so transpacific flights (e.g., `LAX` to `HND`) shift along the biologically shortest direction (`7h` Westward delay rather than `17h` Eastward advance).
6. **Non-Overlapping Behavioral Windows**:
   - `AVOID_LIGHT` and `SEEK_LIGHT` must never overlap active `SLEEP` or `NAP` timestamps (`startA < endB && startB < endA === false`).
   - Staggered post-wake cues (`MEAL` before `CAFFEINE`) and `MELATONIN` must not collide on the same visual swimlane track (`vitest` Test #8 in `src/utils/__tests__/jetLagAlgorithm.test.ts`).
7. **PWA Cache-Busting Discipline**:
   - Whenever modifying `src/app/` UI, styles, or client routing, bump `CACHE_NAME` in `public/sw.js` (currently `'chrono-healer-pwa-v4.1'`) so installed iOS/iPadOS/Android PWAs fetch fresh HTML (`Network-First`) and refresh static assets immediately when back online.

---

## 2. Reference Knowledge & Spec-vs-Implementation Boundary

Two research and architecture reference documents live in [`docs/`](./docs):
- [docs/jet_lag_science_app_algorithm.md](./docs/jet_lag_science_app_algorithm.md) — Chronobiology principles ($\tau \approx 24.2\text{h}$, $T_{\min}$, $\text{DLMO}$, Phase Response Curve, and the Forger-Jewett-Kronauer 1999 limit-cycle oscillator equations).
- [docs/jet_lag_agent_knowledge_base.json](./docs/jet_lag_agent_knowledge_base.json) — Machine-readable specification summarizing circadian phase parameters, decision logic, and target product architecture.

To prevent assuming unimplemented roadmap features already exist in code, keep the following boundary in mind:

| Capability | Current Implementation (`v3.1.0`) | Future Research Roadmap (`docs/`) |
|---|---|---|
| **Core Engine** | Deterministic $T_{\min}$/$\text{DLMO}$-anchored rule engine with asymmetric East/West rates ($\tau \approx 24.2\text{h}$), `PRE_FLIGHT` up to 3d / `ARRIVAL_ONLY`. | Continuous Forger-Jewett-Kronauer (1999) differential oscillator solver. |
| **Extreme / Short Trips** | Normalizes $\Delta TZ$ across `[-12h, +12h]`, applies **Antidromic Westward Delay** for `+9h..+12h` Eastward, and supports optional **Short-Trip ($\le 3\text{d}$) Home Anchor**. | Multi-leg layover optimization. |
| **Cutoffs & Citations** | Enforces AASM 7h caffeine cutoff, 25m power nap ($\ge 6\text{h}$ before bedtime), and attaches numbered `citationIds` (`[1]`–`[4]`) to every event. | Peak advance melatonin timing (`5–6h` before habitual bedtime) & optional wake-time delay dose. |
| **In-Flight & Live Adaptivity** | Live top "Right Now" banner, offline delay/diversion shifter, and **Live Actual Sleep & Meal Logging** (recalculates downstream cues & bridges subsequent days offline). | Missed-light-window quick-logging, wearable sleep sync (HealthKit / Oura / Garmin), & client-side Google Calendar OAuth sync. |

---

## 3. Codebase Map

| File | Responsibility |
|------|----------------|
| `src/data/airports.ts` | Offline database of 100+ global IATA airports, city search, and IANA timezone resolution (`searchLocations`, `resolveTimezone`). |
| `src/data/researchCitations.ts` | Numbered scientific & clinical references (`[1]`–`[4]`) backing inline clickable footnotes and the Settings Research drawer. |
| `src/utils/flightLookup.ts` | Flight number normalization, optional `api.adsbdb.com` callsign lookup with `2.5s` timeout & `timesEstimated` flag, and 18 built-in offline route presets (`lookupFlightNumber`). |
| `src/utils/jetLagAlgorithm.ts` | Pure TypeScript circadian engine generating `SLEEP`, `NAP`, `SEEK_LIGHT`, `AVOID_LIGHT`, `MELATONIN`, `CAFFEINE`, `MEAL`, and `FLIGHT` events, plus `applyFlightDelay`. |
| `src/utils/icsGenerator.ts` | RFC 5545 `.ics` generator with emoji prefixes, scientific explanations, and 15-minute `VALARM` reminders. |
| `src/utils/tripStorage.ts` | Safe `localStorage` CRUD helper for persisting multiple itineraries offline (`loadSavedTrips`, `saveTrip`, `deleteTrip`). |
| `src/utils/settingsStorage.ts` | Safe `localStorage` persistence for `AppSettings` (`demoMode`, `showAdvancedOptions`, `themeMode`, `autoCircadianTheme`, `installPromptDismissed`). |
| `src/components/ServiceWorkerRegistrar.tsx` | Registers `./sw.js` in the browser for offline Airplane Mode caching. |
| `public/sw.js` | Network-First (HTML navigation) + Stale-While-Revalidate (static assets) Service Worker caching the app shell (`chrono-healer-pwa-v3.0`). |
| `src/app/page.tsx` | Mobile-first 2-tab UI (`1. Plan Trip`, `2. Schedule`) + live top "Right Now" banner, Settings/Research `<dialog>` drawer, and no-scrollbar 100%-fit visual timeline. |
| `src/app/globals.css` | Light/Dark/Circadian theme palettes, CSS container queries, touch-safe sizing, and zero-scrollbar swimlane layout. |

---

## 4. Testing & Verification Gate

All changes to scheduling logic, timezone resolution, storage, or calendar export MUST follow Test-Driven Development (TDD) and pass all verification commands (enforced automatically by `.github/workflows/ci.yml` and `.github/workflows/deploy.yml`):

```bash
make check    # or individually: npm test && npm run lint && npm run build
```

- **Automated Test Suites (`vitest.config.ts`)**: `21` tests across 3 files:
  - `src/utils/__tests__/airports.test.ts` (5 tests: IATA/city search, label formatting, timezone resolution, flight lookup/presets)
  - `src/utils/__tests__/jetLagAlgorithm.test.ts` (13 tests: IANA wall-clock parsing, IDL shortest path, adaptation speed rates, `PRE_FLIGHT` vs. `ARRIVAL_ONLY`, melatonin/caffeine toggles, meal & truncated-sleep nap rules, `applyFlightDelay`, non-overlapping light/sleep/cue verification, antidromic `+9h..+12h` westward delay, short-trip home anchor, `citationIds`, live actual sleep/meal recalculation, and `getMajorityDateLabel` overnight date resolution)
  - `src/utils/__tests__/icsGenerator.test.ts` (3 tests: RFC 5545 `.ics` output with `VALARM` triggers, offline `localStorage` trip CRUD, and `settingsStorage` / full reset persistence)
- When fixing a bug or adding a scheduling rule, write a deterministic failing test in `src/utils/__tests__/` first, watch it fail, and then implement the minimal production code to make it pass.
