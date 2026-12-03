import { describe, it, expect } from 'vitest';
import {
  generateJetLagSchedule,
  applyFlightDelay,
  calculateShortestPhaseShift,
  getMajorityDateLabel,
  FlightDetails,
  UserPreferences,
  JetLagEvent,
} from '../jetLagAlgorithm';

describe('Multi-Pillar Circadian Algorithm & Delay Engine', () => {
  const baseFlight: FlightDetails = {
    flightNumber: 'BA112',
    originCode: 'JFK',
    destinationCode: 'LHR',
    departureTimeLocal: '2026-11-15T18:00',
    arrivalTimeLocal: '2026-11-16T06:00',
    originTimezone: 'America/New_York',
    destinationTimezone: 'Europe/London',
  };

  const basePrefs: UserPreferences = {
    normalBedtime: '23:00',
    normalWakeTime: '07:00',
    strategy: 'PRE_FLIGHT',
    speed: 'AVERAGE',
    useMelatonin: true,
    useCaffeine: true,
  };

  it('1. parses departure and arrival wall-clock times in their respective IANA timezones', () => {
    const events = generateJetLagSchedule(baseFlight, basePrefs);
    const flightEvent = events.find(e => e.type === 'FLIGHT');
    expect(flightEvent).toBeDefined();
    // 2026-11-15T18:00 in America/New_York (EST, UTC-5) is 23:00 UTC
    expect(flightEvent?.startTime.toISOString()).toBe('2026-11-15T23:00:00.000Z');
    // 2026-11-16T06:00 in Europe/London (GMT, UTC+0) is 06:00 UTC
    expect(flightEvent?.endTime.toISOString()).toBe('2026-11-16T06:00:00.000Z');
  });

  it('2. calculates shortest circadian path across the International Date Line', () => {
    // Los Angeles (UTC-8 in Nov) to Tokyo (UTC+9): raw diff is +17h, shortest path is -7h WEST
    const shift = calculateShortestPhaseShift(
      'America/Los_Angeles',
      'Asia/Tokyo',
      new Date('2026-11-15T12:00:00Z')
    );
    expect(shift.shiftHours).toBe(-7);
    expect(shift.direction).toBe('WEST');

    // New York (UTC-5) to London (UTC+0): +5h EAST
    const nyToLon = calculateShortestPhaseShift(
      'America/New_York',
      'Europe/London',
      new Date('2026-11-15T12:00:00Z')
    );
    expect(nyToLon.shiftHours).toBe(5);
    expect(nyToLon.direction).toBe('EAST');
  });

  it('3. respects adaptation speed (SLOW vs AVERAGE vs FAST)', () => {
    const slowEvents = generateJetLagSchedule(baseFlight, { ...basePrefs, speed: 'SLOW', strategy: 'ARRIVAL_ONLY' });
    const fastEvents = generateJetLagSchedule(baseFlight, { ...basePrefs, speed: 'FAST', strategy: 'ARRIVAL_ONLY' });

    const maxDaySlow = Math.max(...slowEvents.map(e => e.dayOffset));
    const maxDayFast = Math.max(...fastEvents.map(e => e.dayOffset));
    expect(maxDaySlow).toBeGreaterThan(maxDayFast);
  });

  it('4. respects PRE_FLIGHT vs ARRIVAL_ONLY adjustment strategy', () => {
    const preFlightEvents = generateJetLagSchedule(baseFlight, { ...basePrefs, strategy: 'PRE_FLIGHT' });
    const arrivalOnlyEvents = generateJetLagSchedule(baseFlight, { ...basePrefs, strategy: 'ARRIVAL_ONLY' });

    expect(preFlightEvents.some(e => e.dayOffset < 0)).toBe(true);
    expect(arrivalOnlyEvents.some(e => e.dayOffset < 0)).toBe(false);
  });

  it('5. respects Melatonin and Caffeine opt-in/opt-out toggles and attaches explanations', () => {
    const withBoth = generateJetLagSchedule(baseFlight, {
      ...basePrefs,
      useMelatonin: true,
      useCaffeine: true,
    });
    expect(withBoth.some(e => e.type === 'MELATONIN')).toBe(true);
    expect(withBoth.some(e => e.type === 'CAFFEINE')).toBe(true);
    expect(withBoth.every(e => e.explanation && e.explanation.length > 10)).toBe(true);

    const withoutBoth = generateJetLagSchedule(baseFlight, {
      ...basePrefs,
      useMelatonin: false,
      useCaffeine: false,
    });
    expect(withoutBoth.some(e => e.type === 'MELATONIN')).toBe(false);
    expect(withoutBoth.some(e => e.type === 'CAFFEINE')).toBe(false);
  });

  it('6. generates Meal windows and inserts a strategic Nap when flight truncates main sleep', () => {
    const events = generateJetLagSchedule(baseFlight, basePrefs);
    expect(events.some(e => e.type === 'MEAL')).toBe(true);
    // Overnight red-eye flight from 18:00 EST (23:00 UTC) to 06:00 GMT truncates sleep window -> triggers NAP
    expect(events.some(e => e.type === 'NAP')).toBe(true);
  });

  it('7. shifts flight departure and arrival accurately when applyFlightDelay is called', () => {
    const delayed = applyFlightDelay(baseFlight, 150); // +2.5 hours
    expect(delayed.departureTimeLocal).toBe('2026-11-15T20:30');
    expect(delayed.arrivalTimeLocal).toBe('2026-11-16T08:30');

    // Reroute to Paris (Europe/Paris, UTC+1 in Nov)
    const rerouted = applyFlightDelay(baseFlight, 60, 'Europe/Paris', 'CDG');
    expect(rerouted.destinationTimezone).toBe('Europe/Paris');
    expect(rerouted.destinationCode).toBe('CDG');
    // Original arrival 06:00 GMT + 60m delay = 07:00 GMT = 08:00 CET (Europe/Paris)
    expect(rerouted.arrivalTimeLocal).toBe('2026-11-16T08:00');
  });

  it('8. keeps Sleep and Light Control windows non-overlapping and staggers Cues without overlap', () => {
    const westFlight: FlightDetails = {
      flightNumber: 'BA117',
      originCode: 'LHR',
      destinationCode: 'JFK',
      departureTimeLocal: '2026-11-15T08:25',
      arrivalTimeLocal: '2026-11-15T11:10',
      originTimezone: 'Europe/London',
      destinationTimezone: 'America/New_York',
    };

    const overlaps = (aStart: Date, aEnd: Date, bStart: Date, bEnd: Date) =>
      aStart.getTime() < bEnd.getTime() && bStart.getTime() < aEnd.getTime();

    for (const flightCase of [baseFlight, westFlight]) {
      const events = generateJetLagSchedule(flightCase, basePrefs);
      const dayOffsets = Array.from(new Set(events.map(e => e.dayOffset)));

      for (const d of dayOffsets) {
        const dayEvents = events.filter(e => e.dayOffset === d);
        const sleepOrNap = dayEvents.filter(e => e.type === 'SLEEP' || e.type === 'NAP');
        const lightCues = dayEvents.filter(e => e.type === 'SEEK_LIGHT' || e.type === 'AVOID_LIGHT');
        const fuelCues = dayEvents.filter(
          e => e.type === 'MELATONIN' || e.type === 'MEAL' || e.type === 'CAFFEINE'
        );

        // Sleep/Nap blocks must never overlap Light control or each other
        for (const s of sleepOrNap) {
          for (const l of lightCues) {
            expect(overlaps(s.startTime, s.endTime, l.startTime, l.endTime)).toBe(false);
          }
        }

        // Fuel/Supplement cues on the same day must be staggered cleanly
        for (let i = 0; i < fuelCues.length; i++) {
          for (let j = i + 1; j < fuelCues.length; j++) {
            expect(
              overlaps(
                fuelCues[i].startTime,
                fuelCues[i].endTime,
                fuelCues[j].startTime,
                fuelCues[j].endTime
              )
            ).toBe(false);
          }
        }
      }
    }
  });

  it('9. applies antidromic westward phase delay for extreme +9h to +12h eastward shifts', () => {
    // New York (UTC-5 in Nov) to New Delhi (UTC+5.5): +10.5h Eastward -> Antidromic -13.5h WEST delay
    const shift = calculateShortestPhaseShift(
      'America/New_York',
      'Asia/Kolkata',
      new Date('2026-11-15T12:00:00Z')
    );
    expect(shift.direction).toBe('WEST');
    expect(shift.shiftHours).toBe(-13.5);
    expect(shift.antidromic).toBe(true);

    const indiaFlight: FlightDetails = {
      flightNumber: 'AI102',
      originCode: 'JFK',
      destinationCode: 'DEL',
      departureTimeLocal: '2026-11-15T12:00',
      arrivalTimeLocal: '2026-11-16T12:30',
      originTimezone: 'America/New_York',
      destinationTimezone: 'Asia/Kolkata',
    };
    const events = generateJetLagSchedule(indiaFlight, basePrefs);
    const seekEvent = events.find(e => e.type === 'SEEK_LIGHT');
    expect(seekEvent?.title).toContain('Evening');
  });

  it('10. anchors schedule to home timezone when shortTripStayHome is enabled', () => {
    const shortTripEvents = generateJetLagSchedule(baseFlight, {
      ...basePrefs,
      shortTripStayHome: true,
    });
    // No pre-flight shifting needed when staying on home clock
    expect(shortTripEvents.some(e => e.dayOffset < 0)).toBe(false);
    const sleepEvent = shortTripEvents.find(e => e.type === 'SLEEP');
    expect(sleepEvent?.title).toContain('Home-Anchored');
  });

  it('11. attaches valid research citation IDs to every generated circadian event', () => {
    const events = generateJetLagSchedule(baseFlight, basePrefs);
    expect(events.length).toBeGreaterThan(0);
    for (const ev of events) {
      expect(Array.isArray(ev.citationIds)).toBe(true);
      expect(ev.citationIds.length).toBeGreaterThan(0);
      expect(ev.citationIds.every(id => id >= 1 && id <= 4)).toBe(true);
    }
  });

  it('12. recalculates downstream cues and bridges subsequent days when actual sleep or meal times are logged', () => {
    const baseline = generateJetLagSchedule(baseFlight, basePrefs);
    const baseDay0Sleep = baseline.find(e => e.dayOffset === 0 && e.type === 'SLEEP')!;
    const baseDay1Sleep = baseline.find(e => e.dayOffset === 1 && e.type === 'SLEEP')!;

    // Log waking up 2 hours later than planned on Flight Day (day 0) + eating meal 30m after wake
    const lateWakeUtc = new Date(baseDay0Sleep.endTime.getTime() + 120 * 60000);
    const customMealUtc = new Date(lateWakeUtc.getTime() + 45 * 60000);

    const recalculated = generateJetLagSchedule(baseFlight, basePrefs, {
      0: {
        actualSleepStartUtc: baseDay0Sleep.startTime.toISOString(),
        actualSleepEndUtc: lateWakeUtc.toISOString(),
        actualMealStartUtc: customMealUtc.toISOString(),
      },
    });

    const newDay0Sleep = recalculated.find(e => e.dayOffset === 0 && e.type === 'SLEEP')!;
    const newDay0Light = recalculated.find(e => e.dayOffset === 0 && e.type === 'SEEK_LIGHT')!;
    const newDay0Meal = recalculated.find(e => e.dayOffset === 0 && e.type === 'MEAL')!;
    const newDay0Caffeine = recalculated.find(e => e.dayOffset === 0 && e.type === 'CAFFEINE')!;
    const newDay1Sleep = recalculated.find(e => e.dayOffset === 1 && e.type === 'SLEEP')!;

    expect(newDay0Sleep.endTime.toISOString()).toBe(lateWakeUtc.toISOString());
    expect(newDay0Sleep.isLoggedActual).toBe(true);
    // Same-day morning light shifts immediately to actual wake time
    expect(newDay0Light.startTime.toISOString()).toBe(lateWakeUtc.toISOString());
    // Logged meal uses exact timestamp and pushes caffeine clear so they do not overlap
    expect(newDay0Meal.startTime.toISOString()).toBe(customMealUtc.toISOString());
    expect(newDay0Meal.isLoggedActual).toBe(true);
    expect(newDay0Caffeine.startTime.getTime()).toBeGreaterThanOrEqual(newDay0Meal.endTime.getTime());
    // Day +1 target sleep shifts later to bridge from the late wake instead of jumping harshly
    expect(newDay1Sleep.startTime.getTime()).toBeGreaterThan(baseDay1Sleep.startTime.getTime());
  });

  it('13. Computes majority calendar date label for overnight day schedules', () => {
    const overnightEvents: JetLagEvent[] = [
      {
        id: 'ev-1',
        type: 'AVOID_LIGHT',
        // 23:00 to 00:00 Dec 3 GMT (60m on Dec 3)
        startTime: new Date('2026-12-03T23:00:00Z'),
        endTime: new Date('2026-12-04T00:00:00Z'),
        title: 'Avoid Light',
        description: '',
        explanation: '',
        dayOffset: 0,
        displayTimezone: 'Europe/London',
      },
      {
        id: 'ev-2',
        type: 'FLIGHT',
        // 23:30 Dec 3 to 06:30 Dec 4 GMT (30m Dec 3, 390m Dec 4)
        startTime: new Date('2026-12-03T23:30:00Z'),
        endTime: new Date('2026-12-04T06:30:00Z'),
        title: 'Flight',
        description: '',
        explanation: '',
        dayOffset: 0,
        displayTimezone: 'Europe/London',
      },
      {
        id: 'ev-3',
        type: 'SEEK_LIGHT',
        // 06:30 to 08:30 Dec 4 GMT (120m Dec 4)
        startTime: new Date('2026-12-04T06:30:00Z'),
        endTime: new Date('2026-12-04T08:30:00Z'),
        title: 'Seek Light',
        description: '',
        explanation: '',
        dayOffset: 0,
        displayTimezone: 'Europe/London',
      },
    ];

    expect(getMajorityDateLabel(overnightEvents, 'Europe/London')).toBe('Dec 4');
    expect(getMajorityDateLabel([], 'Europe/London')).toBe('');
  });
});
