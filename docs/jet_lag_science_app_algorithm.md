---
title: Jet Lag Science, Mitigation & App Algorithm
aliases:
  - Jet Lag Algorithm
  - Circadian Shifting Guide
tags:
  - circadian-rhythm
  - jet-lag
  - sleep-science
  - app-architecture
  - algorithms
status: complete
---

# Jet Lag Science, Mitigation & App Algorithm

> [!abstract] Executive Summary
> Jet lag (desynchronosis) occurs when the body's internal primary clock—the **Suprachiasmatic Nucleus (SCN)**—is misaligned with the external light-dark cycle of a new time zone. Building an effective jet lag mitigation app (like **Timeshifter** or **Sleep Junkie**) requires estimating a user's biological phase markers and prescribing precisely timed **zeitgebers** (time-givers), primarily light, darkness, and melatonin, to shift the circadian pacemaker as rapidly and safely as possible.

---

## 1. Core Circadian Physiology

To calculate an accurate shifting schedule, an algorithm must track two primary biological phase markers:

*   **Intrinsic Period ($\tau$):** The human circadian clock runs slightly longer than 24 hours, averaging $\tau \approx 24.2\text{ hours}$. Because of this, it is biologically easier to **delay** the clock (traveling west) than to **advance** it (traveling east).
*   **Core Body Temperature Minimum ($T_{\min}$):** The lowest point of core body temperature during the 24-hour cycle. It acts as the **inflection point** of the light Phase Response Curve (PRC).
    *   *Estimation:* Typically occurs **2 to 3 hours before habitual wake time** (or ~7 hours after Dim Light Melatonin Onset).
*   **Dim Light Melatonin Onset (DLMO):** The time when the pineal gland begins secreting melatonin in dim light.
    *   *Estimation:* Typically occurs **2 hours before habitual bedtime**.

### The Phase Response Curve (PRC)
Light is the most potent zeitgeber. Its effect depends entirely on when it hits the retina relative to $T_{\min}$:

| Timing Relative to $T_{\min}$ | Circadian Effect | Travel Use Case |
| :--- | :--- | :--- |
| **Before $T_{\min}$** (Evening / Early Night) | **Phase Delay** (Shifts clock later) | Westward travel |
| **After $T_{\min}$** (Late Night / Morning) | **Phase Advance** (Shifts clock earlier) | Eastward travel |

> [!warning] The Danger Zone
> Getting bright light on the **wrong side** of $T_{\min}$ will shift the traveler's clock in the *opposite* direction of their destination, severely worsening jet lag. This is why **light avoidance** (darkness or blue-blocking glasses) is just as critical as light exposure.

---

## 2. Benchmarking Existing Tools

### Timeshifter (Gold Standard)
*   **Approach:** Built on circadian neuroscience (Dr. Steven Lockley). Uses a personalized, dynamic circadian model rather than static rules.
*   **Key Features:**
    *   Accounts for **chronotype** (morning lark vs. night owl) and normal sleep patterns.
    *   Includes a **Quick Turnaround / Short Trip** mode (for trips $\le 3$ days, advises staying on home time to avoid double jet lag).
    *   **Practicality Filter:** Adjusts recommendations around actual flight times, layovers, and real-world constraints.
    *   Integrates **caffeine** and **melatonin** as optional, toggleable modules.

### Sleep Junkie (Rule-Based Calculator)
*   **Approach:** Simpler heuristic-based calculator designed for broad accessibility.
*   **Key Features:**
    *   Focuses on **pre-flight sleep shifting** (moving bedtime 1 hour per day for 2–3 days prior to departure).
    *   Provides straightforward windows for light exposure, meal timing, and sleep.
    *   Lower friction for users, though less precise for complex multi-leg itineraries or extreme time zone shifts (9–12 hours).

---

## 3. The Jet Lag Calculation Algorithm

An app can be built using either a **Rule-Based Heuristic Engine** (fast, transparent, easy to debug) or a **Mathematical Oscillator Model** (e.g., the Forger-Jewett-Kronauer limit-cycle oscillator) for continuous-time precision.

### Step 1: User & Trip Inputs
1.  **Baseline Profile:** Habitual bedtime ($T_{\text{bed}}$), habitual wake time ($T_{\text{wake}}$), chronotype.
2.  **Itinerary:** Origin timezone, destination timezone, departure/arrival timestamps, layovers, and trip duration ($D_{\text{trip}}$).
3.  **Preferences:** Willingness to pre-adapt (1–3 days pre-flight), use melatonin, use caffeine, or take strategic naps.

### Step 2: Estimate Initial Biological Phase
$$T_{\min} \approx T_{\text{wake}} - 2.5\text{ hours}$$
$$\text{DLMO} \approx T_{\text{bed}} - 2.0\text{ hours}$$

### Step 3: Determine Shift Direction & Strategy
Let $\Delta TZ$ be the timezone difference in hours (positive for East, negative for West).

1.  **Short Trip Rule:** If $D_{\text{trip}} \le 3\text{ days}$ and $|\Delta TZ| \ge 3\text{ hours}$, **do not shift**. Anchor the user to their home timezone's light/dark cycle.
2.  **Standard Shifting:**
    *   **Westward ($\Delta TZ < 0$):** Phase Delay. Achievable rate: $\approx 1.5\text{ to }2.0\text{ hours/day}$.
    *   **Eastward ($0 < \Delta TZ \le 8$):** Phase Advance. Achievable rate: $\approx 1.0\text{ to }1.5\text{ hours/day}$.
3.  **Antidromic Re-entrainment (The 9–12 Hour Eastward Rule):**
    *   Advancing by 10 hours eastward is extremely slow and biologically taxing.
    *   It is often faster and easier to **delay** by 14 hours (acting as if traveling west) to reach the target phase.

### Step 4: Generate Daily Intervention Windows
For each day $d$ until $T_{\min}^{\text{current}} = T_{\min}^{\text{target}}$:

*   **To Phase Advance (Eastward):**
    *   **Seek Bright Light:** $T_{\min} + 0.5\text{h}$ to $T_{\min} + 4.5\text{h}$ (intensity $\ge 2,500\text{ lux}$).
    *   **Avoid Light:** $T_{\min} - 4.0\text{h}$ to $T_{\min}$ (wear dark sunglasses / stay indoors).
    *   **Melatonin (Optional):** $0.5\text{ mg}$ to $3\text{ mg}$ taken **5–6 hours before habitual bedtime** (or ~3–4 hours before DLMO) to maximize phase advance.
*   **To Phase Delay (Westward):**
    *   **Seek Bright Light:** $T_{\min} - 4.5\text{h}$ to $T_{\min} - 0.5\text{h}$.
    *   **Avoid Light:** $T_{\min}$ to $T_{\min} + 4.0\text{h}$.
    *   **Melatonin (Optional):** $0.5\text{ mg}$ taken in the **biological morning** (upon waking) to induce a slight phase delay (often omitted in favor of light alone to avoid morning grogginess).

### Step 5: Advance the Internal Clock State
Update $T_{\min}$ daily based on expected compliance:
*   Advance: $T_{\min}^{(d+1)} = T_{\min}^{(d)} - 1.0\text{h}$ (up to $1.5\text{h}$ with optimal light + melatonin).
*   Delay: $T_{\min}^{(d+1)} = T_{\min}^{(d)} + 1.5\text{h}$ (up to $2.0\text{h}$ with optimal light).

### Advanced Modeling: Limit-Cycle Oscillators
For research-grade precision (used in apps like Entrain and Timeshifter), the circadian pacemaker is modeled using the **Forger-Jewett-Kronauer (1999)** coupled differential equations:
$$\frac{dx}{dt} = \frac{\pi}{12} \left( x_c + B \right)$$
$$\frac{dx_c}{dt} = \frac{\pi}{12} \left[ \mu \left( x_c - \frac{4}{3} x_c^3 \right) - x \left( \left( \frac{24}{0.99669 \tau_x} \right)^2 + k B \right) \right]$$
Where $x$ represents the core body temperature rhythm, $x_c$ is a complementary state variable, $\mu$ is the stiffness of the oscillator, and $B$ is the photic drive (light input processed through retinal photoreceptors).

---

## 4. Secondary Zeitgebers & Best Practices

> [!tip] Supporting Interventions
> While light and melatonin drive the central clock (SCN), secondary cues synchronize peripheral clocks (liver, gut, muscles) and manage alertness.

*   **Caffeine:** Use strategically during biological lows to maintain alertness, but enforce a strict **caffeine cutoff 6–8 hours before the target sleep window** to protect sleep architecture.
*   **Meal Timing (Peripheral Clocks):** Shift meal times immediately to the destination schedule upon boarding or arrival. Fasting during the flight and eating a high-protein breakfast at the destination's morning time helps reset the gut clock.
*   **Strategic Napping:** If sleep-deprived, prescribe a 20-minute power nap (avoids sleep inertia) or a full 90-minute cycle, strictly ending at least 6 hours before target bedtime.
*   **Hydration & Alcohol:** Avoid alcohol in-flight; it fragments REM sleep and exacerbates circadian misalignment.

---

## 5. App Architecture & UX Recommendations

1.  **Timeline-First UI:** Display interventions as a clean, scrollable 24-hour timeline with color-coded blocks (Yellow = Seek Light, Dark Blue = Avoid Light, Purple = Sleep, Pill Icon = Melatonin, Coffee Icon = Caffeine).
2.  **Offline-First Execution:** Travelers are frequently in Airplane Mode. All schedule calculations and local push notifications must be pre-computed and stored on-device.
3.  **Dynamic Timezone Handling:** Always store internal calculations in **UTC** and render UI blocks in the user's *current local timezone* (with an option to preview destination time).
4.  **Wearable Integration:** Pull habitual sleep/wake data from Apple HealthKit, Oura, Whoop, or Garmin to automatically calculate baseline $T_{\min}$ without manual onboarding friction.