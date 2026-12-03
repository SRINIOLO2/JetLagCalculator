# Third-Party Notices & Clean-Room Inspirations

This project incorporates and builds upon open-source software, public data standards, and published chronobiology literature.

## Runtime & Development Dependencies

| Component | Maintainer | License | Role |
| :--- | :--- | :--- | :--- |
| [Next.js](https://nextjs.org/) | Vercel, Inc. | MIT | Static-exported application framework (`output: "export"`) |
| [React & React DOM](https://react.dev/) | Meta Platforms, Inc. | MIT | Client component UI runtime |
| [date-fns](https://date-fns.org/) | Sasha Koss & contributors | MIT | Pure date arithmetic and formatting |
| [date-fns-tz](https://github.com/marnusw/date-fns-tz) | Marnus Weststrate | MIT | Explicit IANA wall-clock timezone conversion (`fromZonedTime`, `formatInTimeZone`) |
| [lucide-react](https://lucide.dev/) | Lucide Contributors | ISC | Crisp monochrome stroke icons |
| [Vitest](https://vitest.dev/) | Vitest Contributors | MIT | Deterministic unit & scheduling invariant test runner |
| [TypeScript](https://www.typescriptlang.org/) | Microsoft Corporation | Apache-2.0 | Static type checking |
| [ESLint & eslint-config-next](https://eslint.org/) | OpenJS Foundation / Vercel | MIT | Code quality and accessibility linting |

## Data Sources & Standards

| Source / Standard | Maintainer | Role |
| :--- | :--- | :--- |
| [ADSBDB](https://www.adsbdb.com/) | ADSBDB Contributors | Optional online aviation callsign-to-route lookup (`api.adsbdb.com`, strictly optional with 2.5s timeout and full offline fallback) |
| [IANA Time Zone Database](https://www.iana.org/time-zones) | IANA | Canonical DST-aware timezone identifiers via browser `Intl` |
| [RFC 5545 iCalendar](https://datatracker.ietf.org/doc/html/rfc5545) | IETF | Portable `.ics` event and `VALARM` calendar export format |

## Chronobiology Literature & Clean-Room Methodology Inspirations

| Reference | Authors / Organization | Role |
| :--- | :--- | :--- |
| Mathematical circadian pacemaker limit-cycle oscillator (`tau ~= 24.2h`) | Forger, D. B., Jewett, M. E., & Kronauer, R. E. (1999) | Biophysical model reference for Phase Response Curve (PRC) and asymmetric advance/delay rates documented in [docs/jet_lag_science_app_algorithm.md](./docs/jet_lag_science_app_algorithm.md) |
| Circadian light/darkness PRC, Tmin/DLMO estimation & antidromic shifting heuristics | Dr. Steven Lockley / Timeshifter Methodology | Clean-room scientific conceptual reference for light avoidance, antidromic `+9h..+12h` shifting, and short-trip home anchoring |
| Pre-flight progressive sleep shifting heuristics | Sleep Junkie Jet Lag Calculator | Clean-room conceptual reference for multi-day pre-flight progressive sleep adjustments |
| Clinical Practice Guidelines for Circadian Rhythm Sleep-Wake Disorders | American Academy of Sleep Medicine (AASM) | Clinical framing for low-dose melatonin, 7h caffeine cutoff, and 25m strategic power naps |
