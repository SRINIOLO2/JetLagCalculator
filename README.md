# ChronoHealer (`v4.0.0`) — Offline-First Circadian & Jet Lag Companion

ChronoHealer is a local-first, 100% offline-capable Progressive Web App (PWA) designed under the **Humanist & Sovereign Engineering Constitution** (`static_webapp`, monochrome-first dual polarity + 1-bit E-Ink compatibility). It builds personalized circadian phase-shifting protocols—combining **Sleep**, **Light Exposure**, **Melatonin**, **Caffeine**, **Anchor Meals**, and **Strategic Power Naps**—to reduce jet lag before, during, and after air travel.

**Live App (GitHub Pages):** https://sriniolo2.github.io/JetLagCalculator/

---

## Architecture & Hardware Targets

- **Archetype:** `static_webapp` — Zero-server offline-first static PWA (`output: "export"`, TypeScript, monochrome-first dual polarity, GitHub Pages).
- **Display Physics (`Quiet` Pillar):**
  - **Positive Polarity Light (`#F2F2F2` / `#FAFAFA` / `#121212`)** for high-acuity daytime reading.
  - **Anti-Halation Emissive Dark (`#121212` / `#1E1E1E` / `#FAFAFA`)** with $\ge 7:1$ primary text contrast to prevent OLED bloom in dark aircraft cabins.
  - **High-Contrast E-Ink / 1-Bit (`#FFFFFF` / `#000000`)** selectable in Settings with crisp `2px` borders and zero transitions for e-paper displays.
  - **WCAG 1.4.1 Patterned Encoding:** Swimlane timeline bars and legend swatches use distinct geometric fills, hatches, double-borders, dashed frames, and direct inline text labels—reserving color strictly for system status and warnings (`Online`, `Offline / Delay`, `Reset`).
- **Module Separation (Rule of Three):**
  1. **Pure Domain Core:** `src/utils/jetLagAlgorithm.ts`, `src/utils/icsGenerator.ts` (zero DOM, storage, or network I/O).
  2. **Thin I/O Adapters:** `src/utils/flightLookup.ts`, `src/utils/tripStorage.ts`, `src/utils/settingsStorage.ts`, `src/data/airports.ts`, `src/data/researchCitations.ts`.
  3. **Presentation & Control Surface:** `src/app/page.tsx`, `src/app/layout.tsx`, `src/app/globals.css`, `src/components/ServiceWorkerRegistrar.tsx`.

---

## Key Capabilities

- **100% Airplane Mode Operation:** Service Worker offline caching ([public/sw.js](./public/sw.js)), 100+ embedded global IATA airports ([src/data/airports.ts](./src/data/airports.ts)), and on-device `localStorage` persistence ([src/utils/tripStorage.ts](./src/utils/tripStorage.ts)).
- **2-Tab + Live Top "Now" Banner Workflow:**
  - **Top Banner:** Live Origin vs. Destination clocks (`tabular-nums`), International Date Line normalized shift summary, current **Right Now / Up Next** action, and one-tap **Delay** shifter.
  - **`1. Plan Trip`:** Clean Simple Mode upfront (Origin/Destination, Departure/Arrival, optional Flight #). Enable **Demo Mode** (sample routes) or **Advanced Options** (custom sleep hours, pace, Short-Trip $\le 3\text{d}$ home anchor, Melatonin/Caffeine cues) in **Menu**.
  - **`2. Schedule`:** Zero-scrollbar, 100%-fit patterned Swimlane Timeline (`Transit`, `Sleep / Nap`, `Light`, plus `Cues` in Advanced Mode), `All Days` progression strips, `Expand All` / `Collapse All` agenda cards with clickable research footnotes (`[1]`–`[4]`), live actual Sleep/Meal logging (Advanced Mode), and offline Delay/Re-route shifting.
- **Settings, Appearance & Calendar Drawer (`Menu`):**
  - **Browser / Light / Dark / E-Ink (1-Bit)** appearance selector + opt-in **Auto-Adjust for Light / Dark Exposure**.
  - Unified `.ics` calendar export with 15-minute `VALARM` reminders for Apple Calendar and Outlook, direct Google Calendar `.ics` import link, PWA Home Screen install guide, Research References, and 2-step **Reset App**.

---

## Quickstart & Pre-Flight Verification

```bash
make setup
make check
```

Or run commands individually:

```bash
npm install
npm run dev      # Local dev server at http://localhost:3000
npm test         # Vitest unit & invariant suite
npm run lint     # ESLint checks
npm run build    # Static export to ./out
```

---

## Documentation & Knowledge Base

| Document | Purpose |
|---|---|
| [CHANGELOG.md](./CHANGELOG.md) | Release notes from `v1.0.0` through `v4.0.0`. |
| [AGENTS.md](./AGENTS.md) | Engineering invariants, Constitution rules, Spec-vs-Implementation boundary, and verification gate. |
| [CONTRIBUTING.md](./CONTRIBUTING.md) | Contributor setup, testing requirements, and PWA cache-versioning checklist. |
| [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) | Open-source software licenses, data sources, and chronobiology references. |
| [docs/jet_lag_science_app_algorithm.md](./docs/jet_lag_science_app_algorithm.md) | Chronobiology reference (PRC, $T_{\min}$, $\text{DLMO}$, and Forger-Jewett-Kronauer 1999 oscillator equations). |
| [docs/jet_lag_agent_knowledge_base.json](./docs/jet_lag_agent_knowledge_base.json) | Machine-readable domain knowledge base and architectural blueprint. |

---

## Medical & Informational Disclaimer

Circadian, light, caffeine, meal, and melatonin schedules are generated for informational and educational purposes only and do not constitute medical advice. Consult a qualified healthcare professional before starting melatonin or making significant changes to your sleep or supplement regimen.

---

## Honor, Land Acknowledgment, Authorship & Attribution

> "Intellectual Property is a lie, but attribution is an honor"

**Land Acknowledgment:** This project was created on the ancestral, traditional, and unceded homelands of the Mutsun, Tamien, Chochenyo, and Ohlone peoples. We honor their enduring stewardship, sovereignty, and living presence.

**Authorship:** This software was designed by a transgender person.

**AI Transparency:** Developed collaboratively by Sasha R with AI architectural, coding, and verification assistance, reviewed through deterministic pre-flight test gates.

**Attribution:** Built with gratitude to the open-source communities, research papers, and clean-room inspirations documented in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).

**Licensing:** Copyright (c) 2026 Sasha R — [MIT License](./LICENSE). Third-party component licenses are listed in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
