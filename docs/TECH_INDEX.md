# Technical Index — ChronoHealer (`jet-lag-calculator`)

## Runtime & Build Pins
- **Framework:** Next.js (`output: "export"` static PWA, version `4.1.0` in `package.json`), TypeScript, Vitest (`21` tests).
- **Offline Cache:** `public/sw.js` (`CACHE_NAME = 'chrono-healer-pwa-v4.1'`, Network-First HTML + Stale-While-Revalidate assets).
- **Hosting:** GitHub Pages via `.github/workflows/deploy.yml` (`actions/deploy-pages@v4`).

## Module Map & Observable Contracts
| File | Contract |
| :--- | :--- |
| `src/data/airports.ts` | 100+ offline IATA airports and IANA timezone resolution (`searchLocations`, `resolveTimezone`). |
| `src/data/researchCitations.ts` | Numbered clinical citations (`[1]`–`[4]`) attached to generated cues. |
| `src/utils/flightLookup.ts` | Flight callsign lookup (`api.adsbdb.com`, `2.5s` timeout) with 18 offline route presets. |
| `src/utils/jetLagAlgorithm.ts` | Pure circadian engine (`SLEEP`, `NAP`, `SEEK_LIGHT`, `AVOID_LIGHT`, `MELATONIN`, `CAFFEINE`, `MEAL`, `FLIGHT`, `applyFlightDelay`). |
| `src/utils/icsGenerator.ts` | RFC 5545 `.ics` export with 15m `VALARM` triggers. |
| `src/utils/tripStorage.ts`, `settingsStorage.ts` | Offline `localStorage` persistence. |

## Verification & Recovery
```bash
npm test && npm run lint && npm run build
```
