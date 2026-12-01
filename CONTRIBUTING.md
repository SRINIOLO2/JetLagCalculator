# Contributing to Chrono Healer

Thanks for contributing to **Chrono Healer**! Before opening a pull request or pushing changes, please review [AGENTS.md](./AGENTS.md) for the project's core architectural invariants.

---

## Local Setup

```bash
git clone https://github.com/SRINIOLO2/JetLagCalculator.git
cd JetLagCalculator
npm install
npm run dev
```

Open http://localhost:3000 in your browser.

---

## Engineering Checklist

1. **Preserve 100% Offline Execution & Static Export Compatibility**
   - Every core scheduling, storage, airport-lookup, and `.ics` feature must work with zero internet access.
   - Do not add server-only Next.js APIs that break `output: "export"` in [next.config.mjs](./next.config.mjs).
2. **Use Explicit IANA Wall-Clock Math**
   - Always use `fromZonedTime` and `formatInTimeZone` from `date-fns-tz` instead of `new Date("YYYY-MM-DDTHH:mm")`.
3. **Follow Test-Driven Development (TDD)**
   - Add or update deterministic unit tests in `src/utils/__tests__/` before modifying scheduling or export behavior.
   - Ensure `AVOID_LIGHT` / `SEEK_LIGHT` windows never overlap `SLEEP` / `NAP`, and keep post-wake cues staggered.
4. **Bump the Service Worker Cache When Changing UI/Assets**
   - Update `CACHE_NAME` in [public/sw.js](./public/sw.js) whenever `src/app/` changes ship so installed PWAs refresh cached assets cleanly.
5. **Run the Verification Gate**

```bash
npm test
npm run build
```

Both commands must pass with zero warnings or errors before merging to `main`.
