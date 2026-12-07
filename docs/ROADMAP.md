# Roadmap — ChronoHealer (`jet-lag-calculator`)

## Implemented Baseline (`v4.1.0`)
- Deterministic $T_{\min}$/$\text{DLMO}$-anchored rule engine with asymmetric East/West rates ($\tau \approx 24.2\text{h}$), `PRE_FLIGHT` (up to 3d) and `ARRIVAL_ONLY`.
- Normalized $\Delta TZ \in [-12\text{h}, +12\text{h}]$, antidromic westward delay (`+9h..+12h` Eastward), short-trip ($\le 3\text{d}$) home anchor, AASM 7h caffeine cutoff, 25m power nap, citations `[1]`–`[4]`, and live actual sleep/meal logging.
- Reference specs: [jet_lag_science_app_algorithm.md](jet_lag_science_app_algorithm.md) and [jet_lag_agent_knowledge_base.json](jet_lag_agent_knowledge_base.json).

## Future Research Roadmap `📋 PLANNED`
- **Continuous Oscillator Solver:** Forger-Jewett-Kronauer (1999) differential oscillator model.
- **Multi-Leg Layover Optimization:** Optimize multi-segment itineraries across intermediate time zones.
- **Melatonin & Adaptive Logging:** Peak advance melatonin timing (`5–6h` before habitual bedtime), optional wake-time delay dose, and missed-light quick-logging.
- **Integrations:** Wearable sleep sync (HealthKit / Oura / Garmin) and client-side Google Calendar OAuth sync.

## Rejected Patterns
- **Native `new Date("YYYY-MM-DDTHH:mm")` parsing:** Rejected because browser system timezone corrupts flight departure/arrival wall-clock math; always use `date-fns-tz`.
