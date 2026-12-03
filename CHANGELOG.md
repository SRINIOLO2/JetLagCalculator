# Changelog

All notable changes to **Chrono Healer** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and adheres to [Semantic Versioning](https://semver.org/).

---

## [4.1.0] — 2026-12-02

### Added
- **Schedule-Only Default UX (Timeshifter Flow)**: First launch opens on **Plan a Flight**; once a trip is saved or loaded, the app locks cleanly into the **Schedule** view (removing the tab bar and top HUD banner), with **Plan or Switch Flight** accessible from the Settings (`⚙`) menu.
- **Majority-Date Day Selector Pills & `"All"`**: Added pure `getMajorityDateLabel` helper (`src/utils/jetLagAlgorithm.ts`) so day selector buttons and multi-day progression strips display the majority calendar date (e.g. `Dec 4`), plus a clean **`All`** toggle.
- **Live Offline Mental Clock Time**: Displays live hardware/IANA destination (or home-anchored) local time inside both the `FLIGHT` expandable note and **Travel Tips → Mental Clock**.
- **Responsive Landscape Split Layout**: Wide and horizontal viewports display a sticky 2-column chart + schedule layout.
- **In-App Constitutional Clauses**: Added all 6 Honor, Land Acknowledgment (`Mutsun, Tamien, Chochenyo, and Ohlone`), Authorship, AI Transparency, Attribution, and MIT Licensing clauses inside **Settings → Version, License & Attributions**.

### Changed
- **Minimal Copy & Icon-Only Header**: Removed header subtitle, icon labels (`Online`, `Menu`), dual-clock header strip, `"Expand View"` chart toggle, `"Expand All"` toolbar, and `"average pace"` tips subtext.
- **Exclusive Single-Open Tooltips & Inline Flight Delay**: Opening any schedule card automatically closes previously opened cards, and **Delay / Re-route** now lives directly on the `FLIGHT` schedule item.
- Bumped Service Worker cache name in `public/sw.js` to `chrono-healer-pwa-v4.1`.

---

## [4.0.0] — 2026-12-02

### Added
- **Humanist & Sovereign Constitution Governance Files**: Added `.humanistdevmcp.toml` (`static_webapp`, `public`, `south-bay`), `THIRD_PARTY_NOTICES.md`, `Makefile` (`setup`, `lint`, `test`, `build`, `check`), and all 6 ordered clauses in `README.md`.
- **E-Ink / High-Contrast (1-Bit) Appearance Mode**: Selectable in **Menu → Appearance** (`Browser`, `Light`, `Dark`, `E-Ink 1-Bit`) rendering pure `#FFFFFF`/`#000000` with `2px` solid structural borders and zero transitions for e-paper displays.

### Changed
- **Monochrome-First Display Physics (`src/app/globals.css`)**:
  - Replaced dark-indigo glassmorphism, radial background glows, and `backdrop-filter` blur with calibrated **Positive Polarity Light** (`#F2F2F2` / `#FAFAFA` / `#121212`) and **Anti-Halation Emissive Dark** (`#121212` / `#1E1E1E` / `#FAFAFA`, $\ge 7:1$ text contrast) declared with `color-scheme: light dark` and `@media (prefers-color-scheme: dark)`.
  - Replaced the 8 rainbow event colors on the Swimlane Timeline, All-Days strips, and Agenda badges with **strict monochrome luminance steps + WCAG 1.4.1 geometric patterns/borders** (solid fill, inverted fill, 45° diagonal hatch, double-outline, dashed outline) paired with direct inline labels. Color is reserved strictly for status/warnings (`Online`, `Offline / Delay`, `Reset`).
  - Upgraded ergonomics & accessibility: `48px` minimum touch targets (`--target-min: 48px`), `16px` body floor, `font-variant-numeric: tabular-nums` on clocks and schedule timestamps, bold `3px :focus-visible` outlines, crisp `2px` structural borders, and `@media (prefers-reduced-motion: reduce)`.
- **Inclusive Terminology**: Replaced `"master clock"` phrasing in `src/utils/jetLagAlgorithm.ts` and `src/utils/__tests__/icsGenerator.test.ts` with `"central circadian clock"`.
- Bumped Service Worker cache name in `public/sw.js` to `chrono-healer-pwa-v4.0` and updated monochrome PWA icon (`public/icon.svg`).

---

## [3.1.0] — 2026-11-30

### Added
- **Full App Reset (`Menu → Reset Application`)**: Two-step confirmation to clear saved offline trips, logged sleep/meals, and custom settings back to factory defaults.
- **Bulk Tooltip Toggle (`Expand All` / `Collapse All`)**: One-tap header control on `2. Schedule` to expand or collapse all scientific explanations and footnotes at once.
- **Live Actual Sleep & Meal Logging (Advanced Mode)**: Inline **Woke Up Now** / **Ate Now** and timestamp override controls on `SLEEP` and `MEAL` cards that dynamically recalculate downstream light, meal, caffeine, nap, and subsequent-day sleep targets 100% offline.
- Direct Google Calendar `.ics` import helper link in the Menu alongside native Apple Calendar `.ics` support (with client-side Google Calendar OAuth noted on the roadmap).

### Changed
- **Cleaner Simple Mode on `2. Schedule`**: When **Show Advanced Options** is OFF, hides `MELATONIN` and `CAFFEINE` reminders, hides the `Cues` swimlane from the Visual Timeline (showing only `Transit`, `Sleep / Nap`, and `Light`), and hides **In-Flight Hydration & Adaptation Tips**.
- Bumped Service Worker cache name in `public/sw.js` to `chrono-healer-pwa-v3.1`.

---

## [3.0.0] — 2026-11-30

### Added
- **Unified Settings & Info Drawer (`Menu` `<dialog>`)**:
  - **Demo Mode** toggle (OFF by default) to show or hide built-in sample routes in `1. Plan Trip`.
  - **Show Advanced Options** toggle (OFF by default — Simple Mode upfront) for sleep hours, adaptation pace, short-trip mode, and supplements.
  - **Appearance** switcher (`Browser / System`, `Light`, `Dark`) plus an opt-in **Auto-Adjust for Light / Dark Exposure** toggle (OFF by default) that shifts the UI to Light during `SEEK_LIGHT` and Dark during `AVOID_LIGHT` / `SLEEP` / `NAP`.
  - Consolidated **Calendar Sync (`.ics`)** download with plain-English explanation, **Home Screen Install** helper (native `beforeinstallprompt` + iOS Safari guidance), **Science & Research References (`[1]`–`[4]`)** linked from clickable footnotes in schedule tooltips, and **Version / MIT License / Attributions**.
- **Research-Backed Circadian Engine Upgrades (`src/utils/jetLagAlgorithm.ts`)**:
  - Explicit $T_{\min}$ ($T_{\text{wake}} - 2.5\text{h}$) & $\text{DLMO}$ ($T_{\text{bed}} - 2.0\text{h}$) phase marker estimates and asymmetric Eastward vs. Westward shift rates ($\tau \approx 24.2\text{h}$).
  - **Antidromic Re-entrainment** recommending a faster Westward delay for extreme `+9h..+12h` Eastward crossings.
  - Optional **Short-Trip ($\le 3$ Days) Home-Anchor** toggle in Advanced Options.
  - AASM 7-hour caffeine cutoff, 25-minute recovery nap ($\ge 6\text{h}$ before target bedtime), and `citationIds` attached to every event.
- **GitHub Actions CI (`.github/workflows/ci.yml`)** running `npm test`, `npm run lint`, and `npm run build` on pushes & PRs, plus gating `deploy.yml` on `npm test`.

### Changed
- Streamlined navigation from 3 tabs to **2 tabs (`1. Plan Trip`, `2. Schedule`) + a live "Right Now / Up Next" top banner** (retiring the duplicate `3. Flight Deck` tab while keeping offline delay shifting one tap away).
- Redesigned the **Visual Timeline** to fit **100% of container width with zero horizontal scrollbar** (vertical expansion in **Expand View** and stacked day-by-day strips in `All Days`).
- Bumped Service Worker cache name in `public/sw.js` to `chrono-healer-pwa-v3.0`.

---

## [2.3.0] — 2026-11-21

### Added
- **4-Lane Expandable Swimlane Timeline** in `2. Schedule` (`Transit`, `Sleep / Nap`, `Light Control`, `Meals & Cues`) aligned to a continuous chronological axis across overnight flights.
- **Expand Timeline / Compact Fit** zoom toggle (`54px/hr` single-day zoom, `28px/hr` multi-day zoom) with hourly/multi-hour gridlines, fixed lane gutter, and tap-to-focus linking directly to expanded agenda rows.
- **Clear** button on flight number lookup and explicit `timesEstimated` tracking in `flightLookup.ts` when live callsign lookups return airport pairs without ticket schedules.
- Algorithm non-overlap regression test (`#8`) in `src/utils/__tests__/jetLagAlgorithm.test.ts`.
- Repository documentation suite: `docs/jet_lag_science_app_algorithm.md`, `docs/jet_lag_agent_knowledge_base.json`, `CHANGELOG.md`, `CONTRIBUTING.md`, and complete scientific/OSS attributions in `README.md`.

### Changed
- Reordered primary tabs left-to-right to match trip workflow: **`1. Plan Trip`** → **`2. Schedule`** → **`3. Flight Deck`**.
- Promoted **Your Saved Trips** to the top of `1. Plan Trip` and labeled quick-fill chips explicitly as **Built-in Sample Routes (Offline demo examples)**.
- De-overlapped circadian windows in `src/utils/jetLagAlgorithm.ts`: moved Eastward `AVOID_LIGHT` to pre-sleep evening wind-down (`-90m` before sleep onset), staggered `MEAL` (`+15m..+60m`) before `CAFFEINE` (`+60m..+180m`), and guarded recovery `NAP` placement clear of boarding/landing buffers.
- Bumped Service Worker cache name in `public/sw.js` to `chrono-healer-pwa-v2.3`.

---

## [2.2.0] — 2026-11-13

### Added
- 24-hour color-coded circadian bar overview on single-day Schedule views.
- Progressive disclosure via native `<details>` accordions for **Customize Sleep, Pace & Supplements**, **Flight Delayed or Re-routed?**, **In-Flight Hydration & Adaptation Tips**, and tap-to-expand scientific rationale inside schedule rows.
- Dedicated `<div className="event-icon-badge">` icon wrappers to prevent WebKit replaced-element SVG scaling bugs.

### Changed
- Removed `position: sticky` collisions on `.mode-tabs` so scrolling glass cards never overlap navigation controls on iPad Safari.
- Focused `2. Schedule` default to **Flight Day (`dayOffset = 0`)** instead of dumping all days at once.
- Switched Service Worker HTML navigation strategy in `public/sw.js` to **Network-First with Cache Fallback** (`chrono-healer-pwa-v2.2`) so iPad PWAs receive deployed updates immediately when online.

---

## [2.1.0] — 2026-11-12

### Added
- Responsive CSS container queries (`@container`), fluid `clamp()` typography, safe-area inset padding, and `44×44px` minimum touch targets on coarse-pointer devices (`pointer: coarse`).

---

## [2.0.0] — 2026-11-11

### Added
- Complete mobile-first offline PWA rebuild with Service Worker caching (`public/sw.js`) and PWA manifest (`public/manifest.json`).
- Embedded offline global database of 100+ IATA airports (`src/data/airports.ts`) and flight lookup with `2.5s` timeout + offline presets (`src/utils/flightLookup.ts`).
- Multi-pillar circadian engine (`src/utils/jetLagAlgorithm.ts`) with International Date Line shortest-path calculation (`[-12h, +12h]`), Eastward/Westward PRC cues, adaptation pace (`SLOW`, `AVERAGE`, `FAST`), `PRE_FLIGHT` vs. `ARRIVAL_ONLY` strategies, Melatonin, Caffeine, Anchor Meals, Strategic Naps, and `applyFlightDelay`.
- RFC 5545 `.ics` export with 15-minute `VALARM` reminders (`src/utils/icsGenerator.ts`) and offline `localStorage` trip CRUD (`src/utils/tripStorage.ts`).
- Vitest automated test runner (`vitest.config.ts`) and `AGENTS.md`.

---

## [1.1.0] — 2026-03-19

### Added
- Renamed project to **Chrono Healer**, added native `<datalist>` for IANA timezones, explicit UTC offsets, sleep duration summaries, dynamic GitHub Pages `basePath` configuration, and DST handling verification.

---

## [1.0.0] — 2026-03-19

### Added
- Initial Next.js Jet Lag Calculator proof-of-concept with Eastward/Westward phase shifting and `.ics` export.
