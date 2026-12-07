# AGENTS.md — ChronoHealer (`v4.1.0`)

Architectural invariants and verification gates for **ChronoHealer** (`SRINIOLO2/JetLagCalculator`).

## 1. Core Architectural Invariants
1. **Rule-of-Three Separation:**
   - **Pure Core** (`src/utils/jetLagAlgorithm.ts`, `src/utils/icsGenerator.ts`): deterministic logic with zero DOM, network, or `localStorage` imports.
   - **Thin Adapters** (`src/utils/flightLookup.ts`, `src/utils/tripStorage.ts`, `src/utils/settingsStorage.ts`, `src/data/`).
   - **UI Surface** (`src/app/page.tsx`, `src/app/layout.tsx`, `src/app/globals.css`, `src/components/ServiceWorkerRegistrar.tsx`).
2. **Monochrome-First Display Physics & Ergonomics:** Dual polarity (`#F2F2F2`/`#121212` light, `#121212`/`#FAFAFA` dark, `>= 7:1` contrast) + 1-bit E-Ink mode, `48px` touch targets, `tabular-nums`, and `prefers-reduced-motion`.
3. **Browser Support Policy:** Baseline Widely available / Safari 17.4+ & Chrome PWA (custom fallbacks `<= 20` lines, zero external CDN dependencies).
4. **100% Offline-First Static Export:** Next.js `output: "export"` for GitHub Pages (`./` relative assets); online flight lookups (`api.adsbdb.com`) use `2.5s` timeouts and degrade to offline presets.
5. **Wall-Clock Timezone & Scheduling Math:** Always parse flight times via `fromZonedTime` / `formatInTimeZone` (`date-fns-tz`); normalize $\Delta TZ \in [-12, +12]$ (`calculateShortestPhaseShift`); never overlap `AVOID_LIGHT`/`SEEK_LIGHT` with `SLEEP`/`NAP`.
6. **PWA Cache-Busting:** Bump `CACHE_NAME` in `public/sw.js` (`chrono-healer-pwa-v4.1`) whenever UI, styles, or routing change.

## 2. Where to Look
- `docs/TECH_INDEX.md` — Runtime pins, module contracts, `21` Vitest specs, and deployment workflow.
- `docs/ROADMAP.md` — Implemented `v4.1.0` baseline vs. future research roadmap (`docs/jet_lag_agent_knowledge_base.json`).

## 3. Verification Gate (TDD)
```bash
make check    # npm test && npm run lint && npm run build
```
