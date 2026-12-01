# Chrono Healer (v3.0) — In-Flight Circadian & Jet Lag Companion ✈️⏱️

Chrono Healer is a mobile-first, 100% offline-capable Progressive Web App (PWA) that builds personalized circadian phase-shifting protocols—combining **Sleep**, **Light Exposure**, **Melatonin**, **Caffeine**, **Anchor Meals**, and **Strategic Power Naps**—to reduce jet lag before, during, and after travel.

**Live App (GitHub Pages):** https://sriniolo2.github.io/JetLagCalculator/

---

## Key Capabilities (`v3.0.0`)

Built for real-world air travel where cellular and Wi-Fi connectivity cannot be trusted at 35,000 feet:

- **100% Airplane Mode Operation**: Powered by a `Network-First` (navigation) + `Stale-While-Revalidate` (assets) Service Worker ([public/sw.js](./public/sw.js)), an embedded 100+ global IATA airport & city database ([src/data/airports.ts](./src/data/airports.ts)), and on-device `localStorage` persistence ([src/utils/tripStorage.ts](./src/utils/tripStorage.ts)).
- **Streamlined 2-Tab + Live Top "Now" Banner Workflow**:
  - **Live Top Banner**: Displays dual live clocks (Origin vs. Destination) and your current **Right Now / Up Next** circadian action with one-tap access to jump directly into the schedule or shift for flight delays.
  - **`1. Plan Trip`**: Clean Simple Mode upfront (Origin/Destination, Departure/Arrival, optional Flight #). Enable **Demo Mode** (sample routes) or **Advanced Options** (custom sleep hours, pace, Short-Trip $\le 3\text{d}$ anchor, supplements) anytime in **Menu (`⚙`)**.
  - **`2. Schedule`**: Focused **Flight Day** view with a **100%-fit, zero-scrollbar 4-Lane Visual Timeline** (`Transit`, `Sleep / Nap`, `Light`, `Cues`), stacked multi-day strips in `All Days`, tap-to-inspect agenda rows with clickable research footnotes (`[1]`–`[4]`), and collapsible offline delay/diversion controls.
- **Settings, Themes & Research Menu (`⚙`)**:
  - **Browser / Light / Dark** appearance modes plus an opt-in **Circadian Auto-Theme** toggle (switches to Light during `SEEK_LIGHT` and Dark during `AVOID_LIGHT`/`SLEEP`).
  - Unified **Calendar Sync (`.ics`)** download with explanation, **Install Web App** home-screen helper, clickable **Science & Research** references, and **Version / License / Attributions**.
- **Research-Backed Circadian Engine** ([src/utils/jetLagAlgorithm.ts](./src/utils/jetLagAlgorithm.ts)):
  - Explicit $T_{\min}$ ($T_{\text{wake}} - 2.5\text{h}$) & $\text{DLMO}$ ($T_{\text{bed}} - 2.0\text{h}$) estimates with biologically asymmetric Eastward vs. Westward shift rates ($\tau \approx 24.2\text{h}$).
  - **International Date Line Shortest-Path & Antidromic Re-entrainment**: Automatically wraps `[-12h, +12h]` and applies faster Westward delay for extreme `+9h..+12h` Eastward crossings.
  - **Short-Trip Mode & AASM Cutoffs**: Optional stay-on-home-time anchor for trips $\le 3$ days, non-overlapping light/sleep/meal/caffeine windows, 7-hour caffeine cutoff, and 25-minute recovery naps ending $\ge 6\text{h}$ before target bedtime.
- **Calendar Export with Alarms**: Exports RFC 5545 `.ics` files ([src/utils/icsGenerator.ts](./src/utils/icsGenerator.ts)) complete with visual emojis, explanations, and 15-minute `VALARM` reminders for Apple Calendar, Google Calendar, and Outlook.

---

## How to Use Across Your Trip

1. **Before Departure (`1. Plan Trip`)**
   - Load a saved itinerary from **Your Saved Trips** or plan a new flight using your Origin & Destination airports (or try one of the labeled **Built-in Sample Routes**).
   - *(Note on flight numbers: online lookup via ADSBDB resolves airport pairs by callsign; always verify exact departure and arrival times against your airline ticket.)*
   - Expand **Customize Sleep, Pace & Supplements** if needed, then tap **Save Trip & View Schedule**.
2. **Review & Export (`2. Schedule`)**
   - Inspect your **Flight Day** swimlane chart (tap **Expand Timeline** to zoom into individual blocks or swipe horizontally) and tap any bar or row to read why each recommendation matters.
   - Tap **Add .ics** to import alerts into your phone and smartwatch calendar.
3. **Install for In-Flight Access & Use (`3. Flight Deck`)**
   - **iOS / iPadOS (Safari):** Tap **Share** → **Add to Home Screen**.
   - **Android (Chrome):** Tap **Menu (`⋮`)** → **Install App**.
   - Launch from your Home Screen in Airplane Mode, check **3. Flight Deck** for *Right Now* instructions, and use the delay shifter if your flight shifts or diverts.

---

## Documentation & Knowledge Base

| Document | Purpose |
|---|---|
| [CHANGELOG.md](./CHANGELOG.md) | Release notes from `v1.0.0` through `v2.3.0`. |
| [AGENTS.md](./AGENTS.md) | Engineering invariants, codebase map, Spec-vs-Implementation boundary, and TDD verification gate. |
| [CONTRIBUTING.md](./CONTRIBUTING.md) | Contributor setup, testing requirements, and PWA cache-versioning checklist. |
| [docs/jet_lag_science_app_algorithm.md](./docs/jet_lag_science_app_algorithm.md) | Chronobiology reference (PRC, $T_{\min}$, $\text{DLMO}$, and Forger-Jewett-Kronauer 1999 oscillator equations). |
| [docs/jet_lag_agent_knowledge_base.json](./docs/jet_lag_agent_knowledge_base.json) | Machine-readable domain knowledge base and architectural blueprint. |

---

## Development & Testing

```bash
# Install dependencies
npm install

# Run local development server
npm run dev

# Run the automated Vitest test suite (15 tests across 3 suites)
npm test

# Build the static production export (outputs to ./out)
npm run build
```

---

## Attributions, Data Sources & Scientific References

### Chronobiology & Methodology References
Chrono Healer's scheduling heuristics and educational explanations draw on published circadian science and established jet lag mitigation frameworks documented in [docs/jet_lag_science_app_algorithm.md](./docs/jet_lag_science_app_algorithm.md) and [docs/jet_lag_agent_knowledge_base.json](./docs/jet_lag_agent_knowledge_base.json):
- **Forger, D. B., Jewett, M. E., & Kronauer, R. E. (1999)** — Mathematical circadian pacemaker limit-cycle oscillator model reference.
- **Dr. Steven Lockley / Timeshifter Methodology** — Phase Response Curve (PRC) light/darkness timing, optional melatonin/caffeine integration, and travel-practicality principles.
- **Sleep Junkie Jet Lag Heuristics** — Multi-day pre-flight progressive bedtime/wake shifting heuristics.
- **American Academy of Sleep Medicine (AASM)** — Clinical practice guidelines for circadian rhythm sleep-wake timing, strategic napping, and caffeine cutoffs.

### External Data, Standards & Open-Source Libraries
- **Aviation Callsign Route Lookup:** Optional online lookup uses the public [ADSBDB](https://www.adsbdb.com/) API (`api.adsbdb.com/v0/callsign/`), strictly degrading to offline presets with no live flight-status guarantee.
- **Timezones & Calendar Standards:** Built on browser `Intl` bindings to the [IANA Time Zone Database](https://www.iana.org/time-zones) and [RFC 5545](https://datatracker.ietf.org/doc/html/rfc5545) iCalendar specification.
- **Open-Source Software:** [Next.js](https://nextjs.org/) (MIT), [React](https://react.dev/) (MIT), [date-fns](https://date-fns.org/) & [date-fns-tz](https://github.com/marnusw/date-fns-tz) (MIT), [Lucide Icons](https://lucide.dev/) (ISC), and [Vitest](https://vitest.dev/) (MIT).

---

## License & Medical Disclaimer

Released under the [MIT License](./LICENSE) (`Copyright (c) 2026 Sasha R`). Circadian, light, caffeine, meal, and melatonin schedules are generated for informational and educational purposes only and do not constitute medical advice. Consult a qualified healthcare professional before starting melatonin or making significant changes to your sleep or supplement regimen.
