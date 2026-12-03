import {
  addDays,
  addMinutes,
  differenceInMinutes,
  isAfter,
  isBefore,
  format,
  parseISO,
} from 'date-fns';
import { formatInTimeZone, fromZonedTime, getTimezoneOffset } from 'date-fns-tz';

export type EventType =
  | 'SLEEP'
  | 'NAP'
  | 'SEEK_LIGHT'
  | 'AVOID_LIGHT'
  | 'CAFFEINE'
  | 'MELATONIN'
  | 'MEAL'
  | 'FLIGHT';

export type AdaptationSpeed = 'SLOW' | 'AVERAGE' | 'FAST';
export type AdjustmentStrategy = 'PRE_FLIGHT' | 'ARRIVAL_ONLY';

export interface DayActualOverride {
  actualSleepStartUtc?: string;
  actualSleepEndUtc?: string;
  actualMealStartUtc?: string;
}

export type ScheduleOverrides = Record<number, DayActualOverride>;

export interface JetLagEvent {
  id: string;
  type: EventType;
  startTime: Date;
  endTime: Date;
  title: string;
  description: string;
  explanation: string;
  dayOffset: number;
  displayTimezone: string;
  citationIds?: number[];
  isLoggedActual?: boolean;
}

export interface FlightDetails {
  flightNumber?: string;
  originCode?: string;
  destinationCode?: string;
  departureTimeLocal: string; // "YYYY-MM-DDTHH:mm" in originTimezone
  arrivalTimeLocal: string;   // "YYYY-MM-DDTHH:mm" in destinationTimezone
  originTimezone: string;
  destinationTimezone: string;
}

export interface UserPreferences {
  normalBedtime: string;  // "HH:mm" (24h)
  normalWakeTime: string; // "HH:mm" (24h)
  strategy: AdjustmentStrategy;
  speed: AdaptationSpeed;
  useMelatonin: boolean;
  useCaffeine: boolean;
  shortTripStayHome?: boolean;
}

// Asymmetric natural shift rates reflecting τ ≈ 24.2h (delaying westward is faster than advancing eastward)
const ASYMMETRIC_RATES: Record<AdaptationSpeed, { east: number; west: number }> = {
  SLOW: { east: 1.0, west: 1.25 },
  AVERAGE: { east: 1.35, west: 1.75 },
  FAST: { east: 1.75, west: 2.0 },
};

function getOffsetHours(date: Date, tz: string): number {
  return getTimezoneOffset(tz, date) / (1000 * 60 * 60);
}

/**
 * Calculates the biologically optimal circadian phase shift between two timezones.
 * - Normalizes raw delta across the International Date Line into [-12h, +12h].
 * - Applies Antidromic Re-entrainment for extreme +9h..+12h Eastward shifts,
 *   recommending a faster Westward phase delay (-(24 - diff)) instead of a taxing advance.
 */
export function calculateShortestPhaseShift(
  originTz: string,
  destTz: string,
  refDate: Date
): { shiftHours: number; direction: 'EAST' | 'WEST' | 'NONE'; antidromic?: boolean } {
  const originOffset = getOffsetHours(refDate, originTz);
  const destOffset = getOffsetHours(refDate, destTz);
  let diff = destOffset - originOffset;

  // Normalize across the International Date Line into [-12, +12]
  while (diff > 12) diff -= 24;
  while (diff < -12) diff += 24;

  if (Math.abs(diff) < 0.25) {
    return { shiftHours: 0, direction: 'NONE', antidromic: false };
  }

  // Antidromic Re-entrainment: +9h to +12h Eastward is biologically faster as a Westward delay
  if (diff >= 9 && diff <= 12) {
    return {
      shiftHours: -(24 - diff),
      direction: 'WEST',
      antidromic: true,
    };
  }

  return {
    shiftHours: diff,
    direction: diff > 0 ? 'EAST' : 'WEST',
    antidromic: false,
  };
}

/**
 * Shifts flight departure and arrival by `delayMinutes` and optionally re-routes destination.
 */
export function applyFlightDelay(
  flight: FlightDetails,
  delayMinutes: number,
  newDestinationTz?: string,
  newDestinationCode?: string
): FlightDetails {
  const depUtc = fromZonedTime(flight.departureTimeLocal, flight.originTimezone);
  const arrUtc = fromZonedTime(flight.arrivalTimeLocal, flight.destinationTimezone);

  const shiftedDepUtc = addMinutes(depUtc, delayMinutes);
  const shiftedArrUtc = addMinutes(arrUtc, delayMinutes);

  const targetDestTz = newDestinationTz || flight.destinationTimezone;

  return {
    ...flight,
    destinationTimezone: targetDestTz,
    destinationCode: newDestinationCode || flight.destinationCode,
    departureTimeLocal: formatInTimeZone(shiftedDepUtc, flight.originTimezone, "yyyy-MM-dd'T'HH:mm"),
    arrivalTimeLocal: formatInTimeZone(shiftedArrUtc, targetDestTz, "yyyy-MM-dd'T'HH:mm"),
  };
}

export function generateJetLagSchedule(
  flight: FlightDetails,
  prefs: UserPreferences,
  overrides: ScheduleOverrides = {}
): JetLagEvent[] {
  const depUtc = fromZonedTime(flight.departureTimeLocal, flight.originTimezone);
  const arrUtc = fromZonedTime(flight.arrivalTimeLocal, flight.destinationTimezone);

  const { shiftHours, direction, antidromic } = calculateShortestPhaseShift(
    flight.originTimezone,
    flight.destinationTimezone,
    depUtc
  );

  const absShift = Math.abs(shiftHours);
  const isShortTripAnchor = Boolean(prefs.shortTripStayHome && absShift >= 3);
  const isEastward = direction === 'EAST';

  const rateConfig = ASYMMETRIC_RATES[prefs.speed] ?? ASYMMETRIC_RATES.AVERAGE;
  const baseRate = isEastward ? rateConfig.east : rateConfig.west;
  const ratePerDay = prefs.useMelatonin ? Math.min(2.0, baseRate + 0.15) : baseRate;

  const totalAdaptationDays = isShortTripAnchor
    ? 3
    : Math.max(1, Math.ceil(absShift / ratePerDay));
  const preFlightDays = isShortTripAnchor
    ? 0
    : prefs.strategy === 'PRE_FLIGHT'
      ? Math.min(3, Math.max(1, Math.floor(totalAdaptationDays / 2)))
      : 0;
  const postFlightDays = isShortTripAnchor
    ? 2
    : Math.max(1, totalAdaptationDays - preFlightDays);

  const events: JetLagEvent[] = [];

  // Boarding & Landing active buffers (45 mins before/after)
  const boardingStart = addMinutes(depUtc, -45);
  const boardingEnd = addMinutes(depUtc, 45);
  const landingStart = addMinutes(arrUtc, -45);
  const landingEnd = addMinutes(arrUtc, 45);

  const originLabel = flight.originCode || flight.originTimezone;
  const destLabel = flight.destinationCode || flight.destinationTimezone;
  const flightTag = flight.flightNumber ? ` (${flight.flightNumber})` : '';

  events.push({
    id: 'flight-main',
    type: 'FLIGHT',
    startTime: depUtc,
    endTime: arrUtc,
    title: `Flight: ${originLabel} → ${destLabel}${flightTag}`,
    description: isShortTripAnchor
      ? `Short-trip flight ${originLabel} → ${destLabel}. Stay hydrated and keep your body clock anchored to ${originLabel} home time.`
      : `In-flight transit from ${originLabel} to ${destLabel}. Set your watch to ${destLabel} time upon boarding and stay hydrated.`,
    explanation:
      'Cabin air has low humidity (<20%), accelerating fatigue; avoid alcohol in-flight because it fragments REM sleep. Setting your mental clock early reinforces behavioral entrainment.',
    dayOffset: 0,
    displayTimezone: flight.destinationTimezone,
    citationIds: [2, 4],
  });

  const depDatePrefix = flight.departureTimeLocal.slice(0, 10); // "YYYY-MM-DD"
  const [bedH, bedM] = prefs.normalBedtime.split(':').map(Number);
  const [wakeH, wakeM] = prefs.normalWakeTime.split(':').map(Number);

  // Compute baseline sleep duration in minutes
  let baseSleepMinutes = (wakeH * 60 + wakeM) - (bedH * 60 + bedM);
  if (baseSleepMinutes <= 0) baseSleepMinutes += 24 * 60;

  const totalSteps = preFlightDays + postFlightDays + 1;

  // Track most recent logged sleep deviation to smoothly bridge subsequent days
  let activeDeviationMinutes = 0;
  let lastLoggedDayOffset: number | null = null;

  for (let dayOffset = -preFlightDays; dayOffset <= postFlightDays; dayOffset++) {
    const stepIndex = dayOffset + preFlightDays + 1; // 1 .. totalSteps
    const fraction = Math.min(1, stepIndex / totalSteps);

    const baseShiftMinutes = isShortTripAnchor
      ? 0
      : Math.round((isEastward ? -1 : 1) * absShift * 60 * fraction);

    // Apply decaying carry-over from any prior day's logged actual wake deviation
    let bridgeMinutes = 0;
    if (lastLoggedDayOffset !== null && dayOffset > lastLoggedDayOffset && activeDeviationMinutes !== 0) {
      const remainingSpan = Math.max(1, postFlightDays - lastLoggedDayOffset + 1);
      const stepsRemaining = Math.max(0, postFlightDays - dayOffset + 1);
      bridgeMinutes = Math.round(activeDeviationMinutes * (stepsRemaining / (remainingSpan + 1)));
    }

    const dayCalendarDate = format(
      addDays(parseISO(`${depDatePrefix}T00:00:00`), dayOffset),
      'yyyy-MM-dd'
    );

    const baseBedLocalStr = `${dayCalendarDate}T${String(bedH).padStart(2, '0')}:${String(bedM).padStart(2, '0')}:00`;
    let baseBedUtc = fromZonedTime(baseBedLocalStr, flight.originTimezone);

    if (bedH < 12) {
      baseBedUtc = addMinutes(baseBedUtc, 24 * 60);
    }

    let sleepStart = addMinutes(baseBedUtc, baseShiftMinutes + bridgeMinutes);
    let sleepEnd = addMinutes(sleepStart, baseSleepMinutes);

    const displayTz = dayOffset < 0 ? flight.originTimezone : flight.destinationTimezone;
    const dayLabel =
      dayOffset === 0
        ? 'Flight Day'
        : dayOffset < 0
          ? `Day ${dayOffset} (Pre-Flight)`
          : `Day +${dayOffset} (Post-Arrival)`;

    let sleepTruncatedByFlight = false;

    // Resolve conflicts with active boarding/landing windows for planned schedule
    if (isBefore(sleepStart, boardingEnd) && isAfter(sleepEnd, boardingStart)) {
      sleepTruncatedByFlight = true;
      if (isBefore(sleepStart, boardingStart) && differenceInMinutes(boardingStart, sleepStart) >= 180) {
        sleepEnd = boardingStart;
      } else {
        sleepStart = boardingEnd;
      }
    }

    if (isBefore(sleepStart, landingEnd) && isAfter(sleepEnd, landingStart)) {
      sleepTruncatedByFlight = true;
      if (isAfter(sleepEnd, landingEnd) && differenceInMinutes(sleepEnd, landingEnd) >= 180) {
        sleepStart = landingEnd;
      } else {
        sleepEnd = landingStart;
      }
    }

    const plannedScheduledSleepEnd = sleepEnd;
    const dayOverride = overrides[dayOffset];
    const hasLoggedSleep = Boolean(
      dayOverride?.actualSleepStartUtc || dayOverride?.actualSleepEndUtc
    );

    if (hasLoggedSleep) {
      if (dayOverride?.actualSleepStartUtc) {
        sleepStart = new Date(dayOverride.actualSleepStartUtc);
      }
      if (dayOverride?.actualSleepEndUtc) {
        sleepEnd = new Date(dayOverride.actualSleepEndUtc);
      } else {
        sleepEnd = addMinutes(sleepStart, baseSleepMinutes);
      }
      if (differenceInMinutes(sleepEnd, sleepStart) < 120) {
        sleepEnd = addMinutes(sleepStart, 120);
      }

      const rawDev = differenceInMinutes(sleepEnd, plannedScheduledSleepEnd);
      activeDeviationMinutes = Math.max(-360, Math.min(360, rawDev));
      lastLoggedDayOffset = dayOffset;
    }

    const actualSleepMins = differenceInMinutes(sleepEnd, sleepStart);

    // Estimate biological phase markers: Tmin ≈ wake - 2.5h, DLMO ≈ bedtime - 2.0h
    const tMinFormatted = formatInTimeZone(addMinutes(sleepEnd, -150), displayTz, 'h:mm a');
    const dlmoFormatted = formatInTimeZone(addMinutes(sleepStart, -120), displayTz, 'h:mm a');

    if (actualSleepMins >= 120) {
      const hoursFormatted = (actualSleepMins / 60).toFixed(1).replace(/\.0$/, '');
      events.push({
        id: `sleep-${dayOffset}`,
        type: 'SLEEP',
        startTime: sleepStart,
        endTime: sleepEnd,
        title: hasLoggedSleep
          ? `Logged Sleep (${hoursFormatted}h) — ${dayLabel}`
          : isShortTripAnchor
            ? `Home-Anchored Sleep (${hoursFormatted}h) — ${dayLabel}`
            : `Target Sleep (${hoursFormatted}h) — ${dayLabel}`,
        description: hasLoggedSleep
          ? 'Updated from your logged sleep/wake times; downstream light, meal, and recovery cues have recalculated.'
          : isShortTripAnchor
            ? `Short-trip protocol: stay anchored to ${originLabel} home sleep hours to avoid double jet lag.`
            : antidromic
              ? `Antidromic westward delay window (easier than advancing ${Math.round(24 - absShift)}h east). Use an eye mask if in transit.`
              : `Sleep window shifted for ${isEastward ? 'eastward advance' : 'westward delay'}. Use an eye mask and earplugs if in transit.`,
        explanation: isShortTripAnchor
          ? `For trips of 3 days or less across ≥3 time zones, staying on home time prevents double circadian disruption. Estimated biological Tmin: ${tMinFormatted}.`
          : `Estimated biological DLMO: ${dlmoFormatted}, Tmin: ${tMinFormatted}. Because the human clock averages τ ≈ 24.2h, delaying westward is biologically faster than advancing eastward.`,
        dayOffset,
        displayTimezone: displayTz,
        citationIds: isShortTripAnchor ? [2] : [1, 2],
        isLoggedActual: hasLoggedSleep,
      });

      // Light exposure windows based on Phase Response Curve (PRC) relative to Tmin, non-overlapping with SLEEP
      if (isShortTripAnchor) {
        events.push({
          id: `seek-light-${dayOffset}`,
          type: 'SEEK_LIGHT',
          startTime: sleepEnd,
          endTime: addMinutes(sleepEnd, 120),
          title: 'Anchor Light (Home Morning)',
          description: `Get bright light during your ${originLabel} morning window to hold your home rhythm steady.`,
          explanation: `Reinforcing bright light after your home Tmin (${tMinFormatted}) keeps your SCN anchored so you return home without re-adapting.`,
          dayOffset,
          displayTimezone: displayTz,
          citationIds: [1, 2],
        });
      } else if (isEastward) {
        events.push({
          id: `avoid-light-${dayOffset}`,
          type: 'AVOID_LIGHT',
          startTime: addMinutes(sleepStart, -90),
          endTime: sleepStart,
          title: 'Dim Lights & Blue-Blockers Before Sleep',
          description: 'Keep environment dim or wear blue-blocking glasses before target sleep onset.',
          explanation: `Bright light after DLMO (${dlmoFormatted}) and before Tmin (${tMinFormatted}) delays your body clock—the opposite of what you need when flying east.`,
          dayOffset,
          displayTimezone: displayTz,
          citationIds: [1, 2],
        });

        events.push({
          id: `seek-light-${dayOffset}`,
          type: 'SEEK_LIGHT',
          startTime: sleepEnd,
          endTime: addMinutes(sleepEnd, 120),
          title: 'Seek Bright Morning Light',
          description: 'Get direct outdoor sunlight (≥2,500 lux) or bright indoor light immediately after waking.',
          explanation: `Bright light after your estimated Tmin (${tMinFormatted}) suppresses melatonin and advances your central circadian clock toward your eastern destination.`,
          dayOffset,
          displayTimezone: displayTz,
          citationIds: [1, 2],
        });
      } else {
        events.push({
          id: `seek-light-${dayOffset}`,
          type: 'SEEK_LIGHT',
          startTime: addMinutes(sleepStart, -150),
          endTime: addMinutes(sleepStart, -30),
          title: antidromic ? 'Seek Evening Light (Antidromic Delay)' : 'Seek Evening Bright Light',
          description: 'Expose yourself to bright natural or indoor light (≥2,500 lux) in the hours before bedtime.',
          explanation: antidromic
            ? `Advancing 9–12h eastward is biologically slow; evening light before Tmin (${tMinFormatted}) drives a faster, smoother antidromic westward delay.`
            : `Evening light exposure before Tmin (${tMinFormatted}) delays your circadian phase, helping you stay awake later to match a western timezone.`,
          dayOffset,
          displayTimezone: displayTz,
          citationIds: [1, 2],
        });

        events.push({
          id: `avoid-light-${dayOffset}`,
          type: 'AVOID_LIGHT',
          startTime: sleepEnd,
          endTime: addMinutes(sleepEnd, 120),
          title: 'Avoid Early Morning Glare',
          description: 'Wear dark sunglasses outdoors for the first 2 hours after waking.',
          explanation: `Avoiding intense light right after Tmin (${tMinFormatted}) prevents accidental phase advancement while your clock is delaying westward.`,
          dayOffset,
          displayTimezone: displayTz,
          citationIds: [1, 2],
        });
      }

      // Melatonin guidance (if enabled)
      if (prefs.useMelatonin) {
        const melTime = addMinutes(sleepStart, -45);
        events.push({
          id: `melatonin-${dayOffset}`,
          type: 'MELATONIN',
          startTime: melTime,
          endTime: addMinutes(melTime, 30),
          title: 'Take Low-Dose Melatonin (0.5mg – 3mg)',
          description: 'Take melatonin 30–45 minutes before target sleep in a dim environment.',
          explanation:
            'Exogenous melatonin acts as a chronobiotic signal ("chemical darkness") to the suprachiasmatic nucleus, easing sleep onset at your shifted bedtime.',
          dayOffset,
          displayTimezone: displayTz,
          citationIds: [2, 4],
        });
      }

      // Meal timing advice (supports logged actual meal timestamp)
      const hasLoggedMeal = Boolean(dayOverride?.actualMealStartUtc);
      const breakfastStart = hasLoggedMeal
        ? new Date(dayOverride!.actualMealStartUtc!)
        : addMinutes(sleepEnd, 15);
      const breakfastEnd = addMinutes(breakfastStart, 45);

      events.push({
        id: `meal-breakfast-${dayOffset}`,
        type: 'MEAL',
        startTime: breakfastStart,
        endTime: breakfastEnd,
        title: hasLoggedMeal
          ? 'Logged Anchor Meal (Peripheral Clock)'
          : 'Anchor Meal (High-Protein Breakfast)',
        description: hasLoggedMeal
          ? 'Recorded actual meal time; peripheral metabolic rhythm updated.'
          : 'Eat a protein-rich meal shortly after waking and hydrate with electrolytes.',
        explanation:
          'Peripheral clocks in your liver and gut synchronize to feeding-fasting cycles. Anchoring breakfast to target morning time resets metabolic rhythms.',
        dayOffset,
        displayTimezone: displayTz,
        citationIds: [3, 4],
        isLoggedActual: hasLoggedMeal,
      });

      // Caffeine guidance (staggered clear of breakfast and respects AASM 7h cutoff before next sleep)
      if (prefs.useCaffeine) {
        let cafStart = addMinutes(sleepEnd, 60);
        let rawCafEnd = addMinutes(sleepEnd, 180);

        if (isBefore(breakfastStart, rawCafEnd) && isAfter(breakfastEnd, cafStart)) {
          cafStart = breakfastEnd;
          if (differenceInMinutes(rawCafEnd, cafStart) < 60) {
            rawCafEnd = addMinutes(cafStart, 90);
          }
        }

        const nextSleepApprox = addMinutes(sleepStart, 24 * 60);
        const aasmCutoff = addMinutes(nextSleepApprox, -420); // 7h before next sleep
        const cafEnd = isBefore(aasmCutoff, rawCafEnd) ? aasmCutoff : rawCafEnd;

        if (differenceInMinutes(cafEnd, cafStart) >= 30) {
          events.push({
            id: `caffeine-${dayOffset}`,
            type: 'CAFFEINE',
            startTime: cafStart,
            endTime: cafEnd,
            title: 'Strategic Caffeine Window (Strict Cutoff After)',
            description: 'Enjoy coffee or tea during this morning window; stop all caffeine at least 7 hours before target sleep.',
            explanation:
              'Caffeine blocks adenosine receptors to boost daytime alertness, but has a 5–6 hour half-life that fragments deep recovery sleep if taken too late.',
            dayOffset,
            displayTimezone: displayTz,
            citationIds: [4],
          });
        }
      }
    }

    // Strategic Nap if main sleep was truncated or logged under 5 hours (300 mins)
    if ((sleepTruncatedByFlight && !hasLoggedSleep) || actualSleepMins < 300) {
      let napStart = addMinutes(sleepEnd, 300);
      let napEnd = addMinutes(napStart, 25);

      if (isBefore(napStart, boardingEnd) && isAfter(napEnd, boardingStart)) {
        napStart = boardingEnd;
        napEnd = addMinutes(napStart, 25);
      }
      if (isBefore(napStart, landingEnd) && isAfter(napEnd, landingStart)) {
        napStart = landingEnd;
        napEnd = addMinutes(napStart, 25);
      }

      const nextSleepCutoff = addMinutes(sleepStart, 18 * 60);
      if (isBefore(napEnd, nextSleepCutoff)) {
        events.push({
          id: `nap-${dayOffset}`,
          type: 'NAP',
          startTime: napStart,
          endTime: napEnd,
          title: 'Strategic Power Nap (25 mins)',
          description: 'Take a brief 20–25 minute recovery nap. Set an alarm so you avoid deep slow-wave sleep inertia.',
          explanation:
            'Because core sleep was under 5 hours, a 20–25 minute nap clears homeostatic sleep pressure while ending ≥6h before tonight’s target bedtime.',
          dayOffset,
          displayTimezone: displayTz,
          citationIds: [4],
        });
      }
    }
  }

  return events.sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
}

/**
 * Returns the calendar date ("MMM d", e.g. "Dec 4") containing the majority of
 * scheduled event minutes for a day group in the given IANA timezone.
 */
export function getMajorityDateLabel(
  eventsForDay: JetLagEvent[],
  displayTimezone: string
): string {
  if (eventsForDay.length === 0) return '';

  const tz = displayTimezone || eventsForDay[0].displayTimezone || 'UTC';
  const durationByDate = new Map<string, number>();

  for (const ev of eventsForDay) {
    const startMs = ev.startTime.getTime();
    const endMs = Math.max(startMs, ev.endTime.getTime());

    try {
      if (endMs === startMs) {
        const key = formatInTimeZone(ev.startTime, tz, 'yyyy-MM-dd');
        durationByDate.set(key, (durationByDate.get(key) ?? 0) + 1);
        continue;
      }

      let cursorMs = startMs;
      let guard = 0;
      while (cursorMs < endMs && guard < 14) {
        guard++;
        const dateKey = formatInTimeZone(new Date(cursorMs), tz, 'yyyy-MM-dd');
        const nextDayStr = format(addDays(parseISO(`${dateKey}T12:00:00`), 1), 'yyyy-MM-dd');
        const nextMidnightMs = fromZonedTime(`${nextDayStr}T00:00:00`, tz).getTime();
        const sliceEnd = nextMidnightMs > cursorMs ? Math.min(endMs, nextMidnightMs) : endMs;
        const mins = Math.max(1, Math.round((sliceEnd - cursorMs) / 60000));
        durationByDate.set(dateKey, (durationByDate.get(dateKey) ?? 0) + mins);
        cursorMs = sliceEnd;
      }
    } catch {
      const key = format(ev.startTime, 'yyyy-MM-dd');
      durationByDate.set(key, (durationByDate.get(key) ?? 0) + 1);
    }
  }

  let bestDateKey = '';
  let bestMins = -1;
  durationByDate.forEach((mins, dateKey) => {
    if (mins > bestMins || (mins === bestMins && dateKey > bestDateKey)) {
      bestMins = mins;
      bestDateKey = dateKey;
    }
  });

  return bestDateKey ? format(parseISO(`${bestDateKey}T12:00:00`), 'MMM d') : '';
}
