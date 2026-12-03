'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import {
  generateJetLagSchedule,
  applyFlightDelay,
  calculateShortestPhaseShift,
  FlightDetails,
  UserPreferences,
  JetLagEvent,
  AdaptationSpeed,
  AdjustmentStrategy,
  EventType,
  ScheduleOverrides,
} from '@/utils/jetLagAlgorithm';
import { generateICS } from '@/utils/icsGenerator';
import {
  OFFLINE_AIRPORTS,
  formatAirportLabel,
  resolveTimezone,
  findAirportByIata,
} from '@/data/airports';
import { lookupFlightNumber, FLIGHT_ROUTE_PRESETS } from '@/utils/flightLookup';
import {
  loadSavedTrips,
  saveTrip,
  deleteTrip,
  clearAllSavedTrips,
  loadActiveTripId,
  SavedTrip,
} from '@/utils/tripStorage';
import {
  loadAppSettings,
  saveAppSettings,
  resetAppSettings,
  DEFAULT_APP_SETTINGS,
  AppSettings,
  ThemeMode,
} from '@/utils/settingsStorage';
import { RESEARCH_CITATIONS, APP_VERSION } from '@/data/researchCitations';
import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import { addDays, format, differenceInMinutes } from 'date-fns';
import {
  Sun,
  Moon,
  Coffee,
  Plane,
  EyeOff,
  Calendar,
  MapPin,
  Pill,
  Utensils,
  BedDouble,
  Clock,
  Wifi,
  WifiOff,
  Search,
  AlertTriangle,
  Bookmark,
  Trash2,
  Info,
  Sparkles,
  Droplets,
  CheckCircle2,
  ArrowLeftRight,
  ChevronRight,
  SlidersHorizontal,
  Maximize2,
  Minimize2,
  X,
  Settings,
  BookOpen,
  Download,
  Smartphone,
  Monitor,
  ExternalLink,
  RotateCcw,
  ChevronsUpDown,
  Contrast,
} from 'lucide-react';

type PrimaryTab = 'PLANNER' | 'TIMELINE';
type SwimlaneKey = 'flight' | 'sleep' | 'light' | 'cues';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface SwimlaneSegment {
  id: string;
  type: EventType;
  lane: SwimlaneKey;
  subRow: number;
  title: string;
  shortLabel: string;
  shortTime: string;
  timeRangeLabel: string;
  leftPct: number;
  widthPct: number;
}

interface SwimlaneLaneData {
  key: SwimlaneKey;
  label: string;
  badge: string;
  subRowCount: number;
  heightPx: number;
  segments: SwimlaneSegment[];
}

interface SwimlaneTick {
  pct: number;
  timeLabel: string;
  dateLabel?: string;
}

const SWIMLANE_DEFS: { key: SwimlaneKey; label: string; badge: string }[] = [
  { key: 'flight', label: 'Transit', badge: '✈️' },
  { key: 'sleep', label: 'Sleep / Nap', badge: '🛏️' },
  { key: 'light', label: 'Light', badge: '☀️' },
  { key: 'cues', label: 'Cues', badge: '☕' },
];

const EVENT_PRIORITY: Record<EventType, number> = {
  FLIGHT: 1,
  SLEEP: 2,
  NAP: 3,
  AVOID_LIGHT: 4,
  SEEK_LIGHT: 5,
  MELATONIN: 6,
  CAFFEINE: 7,
  MEAL: 8,
};

function getEventLane(type: EventType): SwimlaneKey {
  switch (type) {
    case 'FLIGHT':
      return 'flight';
    case 'SLEEP':
    case 'NAP':
      return 'sleep';
    case 'SEEK_LIGHT':
    case 'AVOID_LIGHT':
      return 'light';
    case 'MELATONIN':
    case 'CAFFEINE':
    case 'MEAL':
      return 'cues';
  }
}

function createDefaultFlight(): FlightDetails {
  const tomorrow = format(addDays(new Date(), 1), 'yyyy-MM-dd');
  const dayAfter = format(addDays(new Date(), 2), 'yyyy-MM-dd');
  return {
    flightNumber: undefined,
    originCode: 'JFK',
    destinationCode: 'LHR',
    departureTimeLocal: `${tomorrow}T18:30`,
    arrivalTimeLocal: `${dayAfter}T06:30`,
    originTimezone: 'America/New_York',
    destinationTimezone: 'Europe/London',
  };
}

const DEFAULT_USER_PREFS: UserPreferences = {
  normalBedtime: '23:00',
  normalWakeTime: '07:00',
  strategy: 'PRE_FLIGHT',
  speed: 'AVERAGE',
  useMelatonin: true,
  useCaffeine: true,
  shortTripStayHome: false,
};

export default function Home() {
  const [mounted, setMounted] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [activeTab, setActiveTab] = useState<PrimaryTab>('PLANNER');
  const [now, setNow] = useState<Date>(new Date());

  // Persistent App Settings (Demo Mode OFF, Advanced Options OFF, System Theme, Circadian Auto-Theme OFF)
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [systemPrefersDark, setSystemPrefersDark] = useState(true);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [researchSectionOpen, setResearchSectionOpen] = useState(false);
  const [activeCitationId, setActiveCitationId] = useState<number | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  // PWA Install Prompt State
  const [deferredInstallPrompt, setDeferredInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIosSafari, setIsIosSafari] = useState(false);

  const [flightNumberQuery, setFlightNumberQuery] = useState('');
  const [lookupStatus, setLookupStatus] = useState<string>('');

  const [originInput, setOriginInput] = useState('JFK - New York (America/New_York)');
  const [destInput, setDestInput] = useState('LHR - London (Europe/London)');

  const [flight, setFlight] = useState<FlightDetails>(createDefaultFlight);
  const [prefs, setPrefs] = useState<UserPreferences>(DEFAULT_USER_PREFS);
  const [overrides, setOverrides] = useState<ScheduleOverrides>({});
  const [sleepStartDrafts, setSleepStartDrafts] = useState<Record<number, string>>({});
  const [sleepEndDrafts, setSleepEndDrafts] = useState<Record<number, string>>({});
  const [mealStartDrafts, setMealStartDrafts] = useState<Record<number, string>>({});

  const [schedule, setSchedule] = useState<JetLagEvent[]>([]);
  const [selectedDayOffset, setSelectedDayOffset] = useState<number | 'ALL'>(0);
  const [isTimelineExpanded, setIsTimelineExpanded] = useState(false);
  const [highlightedEventId, setHighlightedEventId] = useState<string | null>(null);
  const [expandedEventIds, setExpandedEventIds] = useState<Record<string, boolean>>({});
  const [delayDrawerOpen, setDelayDrawerOpen] = useState(false);

  const [savedTrips, setSavedTrips] = useState<SavedTrip[]>([]);
  const [activeTripId, setActiveTripId] = useState<string>('default-trip');
  const [rerouteInput, setRerouteInput] = useState('');
  const [delayNotice, setDelayNotice] = useState<string>('');
  const [extraZones, setExtraZones] = useState<string[]>([]);

  const menuDialogRef = useRef<HTMLDialogElement | null>(null);

  const updateSettings = (patch: Partial<AppSettings>) => {
    setSettings(prev => {
      const next = { ...prev, ...patch };
      saveAppSettings(next);
      return next;
    });
  };

  useEffect(() => {
    setMounted(true);
    setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    setSettings(loadAppSettings());

    const standaloneCheck =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    setIsStandalone(standaloneCheck);
    const ua = navigator.userAgent || '';
    const iosDevice = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Mac') && 'ontouchend' in document);
    setIsIosSafari(iosDevice && !standaloneCheck);

    const colorQuery = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemPrefersDark(colorQuery.matches);
    const handleColorChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    colorQuery.addEventListener('change', handleColorChange);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    if (typeof Intl !== 'undefined' && typeof Intl.supportedValuesOf === 'function') {
      setExtraZones(Intl.supportedValuesOf('timeZone'));
    }

    const storedTrips = loadSavedTrips();
    setSavedTrips(storedTrips);
    const lastId = loadActiveTripId();
    const initialTrip = storedTrips.find(t => t.id === lastId) || storedTrips[0];

    if (initialTrip) {
      const restoredPrefs: UserPreferences = {
        ...initialTrip.prefs,
        shortTripStayHome: Boolean(initialTrip.prefs.shortTripStayHome),
      };
      const restoredOverrides: ScheduleOverrides = initialTrip.overrides || {};
      setActiveTripId(initialTrip.id);
      setFlight(initialTrip.flight);
      setPrefs(restoredPrefs);
      setOverrides(restoredOverrides);
      setFlightNumberQuery(initialTrip.flight.flightNumber || '');
      setOriginInput(
        initialTrip.flight.originCode
          ? `${initialTrip.flight.originCode} (${initialTrip.flight.originTimezone})`
          : initialTrip.flight.originTimezone
      );
      setDestInput(
        initialTrip.flight.destinationCode
          ? `${initialTrip.flight.destinationCode} (${initialTrip.flight.destinationTimezone})`
          : initialTrip.flight.destinationTimezone
      );
      const initialSchedule = generateJetLagSchedule(
        initialTrip.flight,
        restoredPrefs,
        restoredOverrides
      );
      setSchedule(initialSchedule);

      const nowMs = Date.now();
      const tripStartMs = initialSchedule[0]?.startTime.getTime() ?? 0;
      const tripEndMs = initialSchedule[initialSchedule.length - 1]?.endTime.getTime() ?? 0;
      setActiveTab(nowMs >= tripStartMs && nowMs <= tripEndMs ? 'TIMELINE' : 'PLANNER');
    } else {
      setSchedule(generateJetLagSchedule(flight, prefs, {}));
    }

    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => {
      colorQuery.removeEventListener('change', handleColorChange);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const dialog = menuDialogRef.current;
    if (!dialog) return;
    if (isMenuOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isMenuOpen && dialog.open) {
      dialog.close();
    }
    if (!isMenuOpen) {
      setConfirmResetOpen(false);
    }
  }, [isMenuOpen]);

  // In Simple Mode (!showAdvancedOptions), hide MELATONIN & CAFFEINE across schedule, banner, & export
  const visibleSchedule = useMemo(() => {
    if (settings.showAdvancedOptions) return schedule;
    return schedule.filter(ev => ev.type !== 'MELATONIN' && ev.type !== 'CAFFEINE');
  }, [schedule, settings.showAdvancedOptions]);

  // Determine current active event (prioritized) & next upcoming event for the Top "Now" Banner
  const { primaryActiveEvent, secondaryActiveEvents, nextEvent } = useMemo(() => {
    const currentMs = now.getTime();
    const active = visibleSchedule
      .filter(e => e.startTime.getTime() <= currentMs && e.endTime.getTime() >= currentMs)
      .sort((a, b) => (EVENT_PRIORITY[a.type] ?? 99) - (EVENT_PRIORITY[b.type] ?? 99));
    const upcoming =
      visibleSchedule.find(e => e.startTime.getTime() > currentMs) || visibleSchedule[0];
    return {
      primaryActiveEvent: active[0] || null,
      secondaryActiveEvents: active.slice(1),
      nextEvent: upcoming,
    };
  }, [visibleSchedule, now]);

  // Compute effective Light / Dark / E-Ink theme (Base Theme + optional Circadian Auto-Theme override)
  const { effectiveTheme, circadianThemeLabel } = useMemo(() => {
    if (settings.themeMode === 'eink') {
      return { effectiveTheme: 'eink' as const, circadianThemeLabel: 'E-Ink 1-Bit High Contrast' };
    }
    const baseTheme: 'light' | 'dark' =
      settings.themeMode === 'system'
        ? systemPrefersDark
          ? 'dark'
          : 'light'
        : settings.themeMode;

    if (settings.autoCircadianTheme && primaryActiveEvent) {
      if (primaryActiveEvent.type === 'SEEK_LIGHT') {
        return { effectiveTheme: 'light' as const, circadianThemeLabel: 'Auto Light (Seek Light)' };
      }
      if (
        primaryActiveEvent.type === 'AVOID_LIGHT' ||
        primaryActiveEvent.type === 'SLEEP' ||
        primaryActiveEvent.type === 'NAP'
      ) {
        return {
          effectiveTheme: 'dark' as const,
          circadianThemeLabel: `Auto Dark (${
            primaryActiveEvent.type === 'AVOID_LIGHT' ? 'Avoid Light' : 'Sleep Window'
          })`,
        };
      }
    }
    return { effectiveTheme: baseTheme, circadianThemeLabel: null };
  }, [settings.themeMode, settings.autoCircadianTheme, systemPrefersDark, primaryActiveEvent]);

  useEffect(() => {
    if (!mounted) return;
    document.documentElement.dataset.theme = effectiveTheme;
    document.documentElement.style.colorScheme = effectiveTheme === 'eink' ? 'light' : effectiveTheme;
  }, [mounted, effectiveTheme]);

  const locationOptions = useMemo(() => {
    const airportLabels = OFFLINE_AIRPORTS.map(a => ({
      key: a.iata,
      label: formatAirportLabel(a),
      tz: a.tz,
    }));
    const existingTzs = new Set(airportLabels.map(a => a.tz));
    const additional = extraZones
      .filter(tz => !existingTzs.has(tz))
      .map(tz => ({ key: tz, label: tz, tz }));
    return [...airportLabels, ...additional];
  }, [extraZones]);

  const extractIataCode = (input: string): string | undefined => {
    const match = input.trim().match(/^([A-Za-z]{3})\b/);
    if (match && findAirportByIata(match[1])) {
      return match[1].toUpperCase();
    }
    return undefined;
  };

  const persistCurrentTrip = (
    nextFlight: FlightDetails,
    nextPrefs: UserPreferences,
    nextOverrides: ScheduleOverrides
  ) => {
    const tripId = activeTripId || `trip-${Date.now()}`;
    const origCode =
      nextFlight.originCode ||
      nextFlight.originTimezone.split('/').pop()?.replace(/_/g, ' ') ||
      'Origin';
    const destCode =
      nextFlight.destinationCode ||
      nextFlight.destinationTimezone.split('/').pop()?.replace(/_/g, ' ') ||
      'Dest';
    const tripName = `${origCode} → ${destCode}${
      nextFlight.flightNumber ? ` (${nextFlight.flightNumber})` : ''
    }`;
    const updatedList = saveTrip({
      id: tripId,
      name: tripName,
      updatedAt: new Date().toISOString(),
      flight: nextFlight,
      prefs: nextPrefs,
      overrides: nextOverrides,
    });
    setSavedTrips(updatedList);
    setActiveTripId(tripId);
  };

  const executeFlightLookup = async (rawCode: string) => {
    if (!rawCode.trim()) return;
    setFlightNumberQuery(rawCode);
    setLookupStatus('Searching route...');
    const datePart = flight.departureTimeLocal.slice(0, 10);
    const result = await lookupFlightNumber(rawCode, datePart);
    if (result) {
      const origLabel = formatAirportLabel(result.origin);
      const destLabel = formatAirportLabel(result.destination);
      setOriginInput(origLabel);
      setDestInput(destLabel);
      const nextFlight: FlightDetails = {
        flightNumber: result.flightNumber,
        originCode: result.origin.iata,
        destinationCode: result.destination.iata,
        departureTimeLocal: result.departureLocal,
        arrivalTimeLocal: result.arrivalLocal,
        originTimezone: result.origin.tz,
        destinationTimezone: result.destination.tz,
      };
      setFlight(nextFlight);
      setOverrides({});
      setSchedule(generateJetLagSchedule(nextFlight, prefs, {}));
      if (result.source === 'online') {
        setLookupStatus(
          `${result.origin.iata} → ${result.destination.iata} (${result.airline}) loaded via ADSBDB callsign lookup. ${
            result.timesEstimated
              ? 'Placeholder times shown — update with your ticket times below.'
              : 'Verify departure & arrival times match your ticket.'
          }`
        );
      } else {
        setLookupStatus(
          `Loaded built-in sample schedule for ${result.flightNumber} (${result.airline}: ${result.origin.iata} → ${result.destination.iata}). Verify your ticket times below.`
        );
      }
    } else {
      setLookupStatus(
        'Not in built-in presets — select Origin & Destination airports directly below.'
      );
    }
  };

  const handleClearFlightQuery = () => {
    setFlightNumberQuery('');
    setLookupStatus('');
  };

  const handleSwapLocations = () => {
    const prevOrigin = originInput;
    const prevDest = destInput;
    setOriginInput(prevDest);
    setDestInput(prevOrigin);

    const nextOriginTz = resolveTimezone(prevDest, flight.destinationTimezone);
    const nextDestTz = resolveTimezone(prevOrigin, flight.originTimezone);
    const nextOriginCode = extractIataCode(prevDest) || flight.destinationCode;
    const nextDestCode = extractIataCode(prevOrigin) || flight.originCode;

    const swappedFlight: FlightDetails = {
      ...flight,
      originTimezone: nextOriginTz,
      destinationTimezone: nextDestTz,
      originCode: nextOriginCode,
      destinationCode: nextDestCode,
    };
    setFlight(swappedFlight);
    setOverrides({});
    setSchedule(generateJetLagSchedule(swappedFlight, prefs, {}));
  };

  const handleGenerateAndSave = (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    const origTz = resolveTimezone(originInput, flight.originTimezone);
    const destTz = resolveTimezone(destInput, flight.destinationTimezone);
    const origCode = extractIataCode(originInput) || origTz.split('/').pop()?.replace(/_/g, ' ');
    const destCode = extractIataCode(destInput) || destTz.split('/').pop()?.replace(/_/g, ' ');

    const updatedFlight: FlightDetails = {
      ...flight,
      flightNumber: flightNumberQuery.trim().toUpperCase() || undefined,
      originTimezone: origTz,
      destinationTimezone: destTz,
      originCode: origCode,
      destinationCode: destCode,
    };

    setFlight(updatedFlight);
    setOverrides({});
    setSleepStartDrafts({});
    setSleepEndDrafts({});
    setMealStartDrafts({});
    const events = generateJetLagSchedule(updatedFlight, prefs, {});
    setSchedule(events);
    setSelectedDayOffset(0);
    setHighlightedEventId(null);

    persistCurrentTrip(updatedFlight, prefs, {});
    setActiveTab('TIMELINE');
  };

  const handleQuickDelay = (minutes: number) => {
    const newDestTz = rerouteInput.trim()
      ? resolveTimezone(rerouteInput, flight.destinationTimezone)
      : undefined;
    const newDestCode = rerouteInput.trim() ? extractIataCode(rerouteInput) : undefined;

    const shiftedFlight = applyFlightDelay(flight, minutes, newDestTz, newDestCode);
    setFlight(shiftedFlight);
    if (newDestTz) {
      setDestInput(rerouteInput);
      setRerouteInput('');
    }
    setSchedule(generateJetLagSchedule(shiftedFlight, prefs, overrides));
    persistCurrentTrip(shiftedFlight, prefs, overrides);

    const sign = minutes >= 0 ? `+${minutes}m` : `${minutes}m`;
    setDelayNotice(
      `Updated offline: Flight shifted ${sign}${newDestCode ? ` & rerouted to ${newDestCode}` : ''}.`
    );
    setTimeout(() => setDelayNotice(''), 4000);
  };

  // Live Sleep & Meal Actual-Time Logging Handlers (Advanced Mode)
  const handleApplySleepOverride = (
    dayOffset: number,
    displayTz: string,
    startLocalStr: string,
    endLocalStr: string
  ) => {
    try {
      const startUtc = fromZonedTime(startLocalStr, displayTz).toISOString();
      const endUtc = fromZonedTime(endLocalStr, displayTz).toISOString();
      const nextOverrides: ScheduleOverrides = {
        ...overrides,
        [dayOffset]: {
          ...overrides[dayOffset],
          actualSleepStartUtc: startUtc,
          actualSleepEndUtc: endUtc,
        },
      };
      setOverrides(nextOverrides);
      setSchedule(generateJetLagSchedule(flight, prefs, nextOverrides));
      persistCurrentTrip(flight, prefs, nextOverrides);
    } catch {
      // Ignore malformed datetime input
    }
  };

  const handleWokeUpNow = (event: JetLagEvent) => {
    const wakeNowIso = new Date().toISOString();
    const nextOverrides: ScheduleOverrides = {
      ...overrides,
      [event.dayOffset]: {
        ...overrides[event.dayOffset],
        actualSleepStartUtc:
          overrides[event.dayOffset]?.actualSleepStartUtc || event.startTime.toISOString(),
        actualSleepEndUtc: wakeNowIso,
      },
    };
    setOverrides(nextOverrides);
    setSleepEndDrafts(prev => ({
      ...prev,
      [event.dayOffset]: formatInTimeZone(new Date(wakeNowIso), event.displayTimezone, "yyyy-MM-dd'T'HH:mm"),
    }));
    setSchedule(generateJetLagSchedule(flight, prefs, nextOverrides));
    persistCurrentTrip(flight, prefs, nextOverrides);
  };

  const handleApplyMealOverride = (
    dayOffset: number,
    displayTz: string,
    mealLocalStr: string
  ) => {
    try {
      const mealUtc = fromZonedTime(mealLocalStr, displayTz).toISOString();
      const nextOverrides: ScheduleOverrides = {
        ...overrides,
        [dayOffset]: {
          ...overrides[dayOffset],
          actualMealStartUtc: mealUtc,
        },
      };
      setOverrides(nextOverrides);
      setSchedule(generateJetLagSchedule(flight, prefs, nextOverrides));
      persistCurrentTrip(flight, prefs, nextOverrides);
    } catch {
      // Ignore malformed datetime input
    }
  };

  const handleAteNow = (event: JetLagEvent) => {
    const mealNowIso = new Date().toISOString();
    const nextOverrides: ScheduleOverrides = {
      ...overrides,
      [event.dayOffset]: {
        ...overrides[event.dayOffset],
        actualMealStartUtc: mealNowIso,
      },
    };
    setOverrides(nextOverrides);
    setMealStartDrafts(prev => ({
      ...prev,
      [event.dayOffset]: formatInTimeZone(new Date(mealNowIso), event.displayTimezone, "yyyy-MM-dd'T'HH:mm"),
    }));
    setSchedule(generateJetLagSchedule(flight, prefs, nextOverrides));
    persistCurrentTrip(flight, prefs, nextOverrides);
  };

  const handleClearEventOverride = (dayOffset: number, kind: 'SLEEP' | 'MEAL') => {
    const existing = { ...(overrides[dayOffset] || {}) };
    if (kind === 'SLEEP') {
      delete existing.actualSleepStartUtc;
      delete existing.actualSleepEndUtc;
      setSleepStartDrafts(prev => {
        const copy = { ...prev };
        delete copy[dayOffset];
        return copy;
      });
      setSleepEndDrafts(prev => {
        const copy = { ...prev };
        delete copy[dayOffset];
        return copy;
      });
    } else {
      delete existing.actualMealStartUtc;
      setMealStartDrafts(prev => {
        const copy = { ...prev };
        delete copy[dayOffset];
        return copy;
      });
    }
    const nextOverrides: ScheduleOverrides = { ...overrides };
    if (!existing.actualSleepStartUtc && !existing.actualSleepEndUtc && !existing.actualMealStartUtc) {
      delete nextOverrides[dayOffset];
    } else {
      nextOverrides[dayOffset] = existing;
    }
    setOverrides(nextOverrides);
    setSchedule(generateJetLagSchedule(flight, prefs, nextOverrides));
    persistCurrentTrip(flight, prefs, nextOverrides);
  };

  const handleLoadTrip = (trip: SavedTrip) => {
    const restoredPrefs: UserPreferences = {
      ...trip.prefs,
      shortTripStayHome: Boolean(trip.prefs.shortTripStayHome),
    };
    const restoredOverrides: ScheduleOverrides = trip.overrides || {};
    setActiveTripId(trip.id);
    setFlight(trip.flight);
    setPrefs(restoredPrefs);
    setOverrides(restoredOverrides);
    setSleepStartDrafts({});
    setSleepEndDrafts({});
    setMealStartDrafts({});
    setFlightNumberQuery(trip.flight.flightNumber || '');
    setLookupStatus('');
    setOriginInput(
      trip.flight.originCode
        ? `${trip.flight.originCode} (${trip.flight.originTimezone})`
        : trip.flight.originTimezone
    );
    setDestInput(
      trip.flight.destinationCode
        ? `${trip.flight.destinationCode} (${trip.flight.destinationTimezone})`
        : trip.flight.destinationTimezone
    );
    setSchedule(generateJetLagSchedule(trip.flight, restoredPrefs, restoredOverrides));
    setSelectedDayOffset(0);
    setHighlightedEventId(null);
    setActiveTab('TIMELINE');
  };

  const handleDeleteTrip = (id: string) => {
    setSavedTrips(deleteTrip(id));
  };

  // Full App Reset (wipes saved trips, settings, and overrides back to factory defaults)
  const handleFullAppReset = () => {
    clearAllSavedTrips();
    const freshSettings = resetAppSettings();
    const freshFlight = createDefaultFlight();

    setSettings(freshSettings);
    setSavedTrips([]);
    setActiveTripId('default-trip');
    setFlight(freshFlight);
    setPrefs(DEFAULT_USER_PREFS);
    setOverrides({});
    setSleepStartDrafts({});
    setSleepEndDrafts({});
    setMealStartDrafts({});
    setFlightNumberQuery('');
    setLookupStatus('');
    setOriginInput('JFK - New York (America/New_York)');
    setDestInput('LHR - London (Europe/London)');
    setRerouteInput('');
    setDelayNotice('');
    setSelectedDayOffset(0);
    setIsTimelineExpanded(false);
    setHighlightedEventId(null);
    setExpandedEventIds({});
    setDelayDrawerOpen(false);
    setConfirmResetOpen(false);
    setIsMenuOpen(false);
    setSchedule(generateJetLagSchedule(freshFlight, DEFAULT_USER_PREFS, {}));
    setActiveTab('PLANNER');
  };

  const handleExportICS = () => {
    if (visibleSchedule.length === 0) return;
    const tripLabel = `${flight.originCode || 'Origin'} to ${flight.destinationCode || 'Destination'}`;
    const icsString = generateICS(visibleSchedule, tripLabel);
    const blob = new Blob([icsString], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'chrono-healer-protocol.ics');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleTriggerInstall = async () => {
    if (!deferredInstallPrompt) return;
    await deferredInstallPrompt.prompt();
    const choice = await deferredInstallPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setDeferredInstallPrompt(null);
      updateSettings({ installPromptDismissed: true });
    }
  };

  const handleFocusScheduleEvent = (eventId: string, dayOffset?: number) => {
    setActiveTab('TIMELINE');
    if (typeof dayOffset === 'number') {
      setSelectedDayOffset(dayOffset);
    }
    setHighlightedEventId(eventId);
    setExpandedEventIds(prev => ({ ...prev, [eventId]: true }));
    setTimeout(() => {
      const targetEl = document.getElementById(`agenda-row-${eventId}`);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }, 60);
  };

  const handleOpenDelayShifter = () => {
    setActiveTab('TIMELINE');
    setDelayDrawerOpen(true);
    setTimeout(() => {
      const el = document.getElementById('delay-shifter-card');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };

  const handleOpenCitation = (citationId: number) => {
    setActiveCitationId(citationId);
    setResearchSectionOpen(true);
    setIsMenuOpen(true);
    setTimeout(() => {
      const el = document.getElementById(`citation-card-${citationId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 80);
  };

  const renderEventBadge = (type: JetLagEvent['type']) => {
    const lower = type.toLowerCase();
    let iconNode = <Calendar size={18} aria-hidden="true" />;
    switch (type) {
      case 'SLEEP':
        iconNode = <Moon size={18} aria-hidden="true" />;
        break;
      case 'NAP':
        iconNode = <BedDouble size={18} aria-hidden="true" />;
        break;
      case 'SEEK_LIGHT':
        iconNode = <Sun size={18} aria-hidden="true" />;
        break;
      case 'AVOID_LIGHT':
        iconNode = <EyeOff size={18} aria-hidden="true" />;
        break;
      case 'CAFFEINE':
        iconNode = <Coffee size={18} aria-hidden="true" />;
        break;
      case 'MELATONIN':
        iconNode = <Pill size={18} aria-hidden="true" />;
        break;
      case 'MEAL':
        iconNode = <Utensils size={18} aria-hidden="true" />;
        break;
      case 'FLIGHT':
        iconNode = <Plane size={18} aria-hidden="true" />;
        break;
    }
    return <div className={`event-icon-badge ${lower}`}>{iconNode}</div>;
  };

  const phaseSummary = useMemo(() => {
    try {
      const depUtc = fromZonedTime(flight.departureTimeLocal, flight.originTimezone);
      return calculateShortestPhaseShift(
        flight.originTimezone,
        flight.destinationTimezone,
        depUtc
      );
    } catch {
      return { shiftHours: 0, direction: 'NONE' as const, antidromic: false };
    }
  }, [flight.departureTimeLocal, flight.originTimezone, flight.destinationTimezone]);

  const uniqueDayOffsets = useMemo(() => {
    const set = new Set<number>();
    visibleSchedule.forEach(e => set.add(e.dayOffset));
    return Array.from(set).sort((a, b) => a - b);
  }, [visibleSchedule]);

  const filteredSchedule = useMemo(() => {
    if (selectedDayOffset === 'ALL') return visibleSchedule;
    const dayItems = visibleSchedule.filter(e => e.dayOffset === selectedDayOffset);
    return dayItems.length > 0 ? dayItems : visibleSchedule;
  }, [visibleSchedule, selectedDayOffset]);

  const areAllVisibleExpanded =
    filteredSchedule.length > 0 &&
    filteredSchedule.every(ev => Boolean(expandedEventIds[ev.id]));

  const handleToggleExpandAll = () => {
    if (areAllVisibleExpanded) {
      setExpandedEventIds({});
    } else {
      const next: Record<string, boolean> = { ...expandedEventIds };
      filteredSchedule.forEach(ev => {
        next[ev.id] = true;
      });
      setExpandedEventIds(next);
    }
  };

  const origShort =
    flight.originCode || flight.originTimezone.split('/').pop()?.replace(/_/g, ' ') || 'Origin';
  const destShort =
    flight.destinationCode ||
    flight.destinationTimezone.split('/').pop()?.replace(/_/g, ' ') ||
    'Dest';

  // Build 100%-fit, zero-scrollbar Swimlane model (Option B: Simple Mode shows Transit, Sleep/Nap, Light only)
  const swimlaneModel = useMemo(() => {
    if (selectedDayOffset === 'ALL' || filteredSchedule.length === 0) return null;

    const axisTz =
      selectedDayOffset < 0 ? flight.originTimezone : flight.destinationTimezone;

    const activeLaneDefs = settings.showAdvancedOptions
      ? SWIMLANE_DEFS
      : SWIMLANE_DEFS.filter(d => d.key !== 'cues');

    try {
      const chartEvents = settings.showAdvancedOptions
        ? filteredSchedule
        : filteredSchedule.filter(ev => getEventLane(ev.type) !== 'cues');
      if (chartEvents.length === 0) return null;

      const minStartMs = Math.min(...chartEvents.map(e => e.startTime.getTime()));
      const maxEndMs = Math.max(...chartEvents.map(e => e.endTime.getTime()));

      const padBefore = new Date(minStartMs - 45 * 60000);
      const startDateStr = formatInTimeZone(padBefore, axisTz, 'yyyy-MM-dd');
      const startHourRaw = Number(formatInTimeZone(padBefore, axisTz, 'H'));
      const alignedHour = Math.floor(startHourRaw / 3) * 3;
      const windowStartDate = fromZonedTime(
        `${startDateStr}T${String(alignedHour).padStart(2, '0')}:00:00`,
        axisTz
      );
      const windowStartMs = windowStartDate.getTime();

      const rawEndWithPadMs = maxEndMs + 45 * 60000;
      const totalHours = Math.max(
        18,
        Math.ceil((rawEndWithPadMs - windowStartMs) / (3 * 3600000)) * 3
      );
      const windowEndMs = windowStartMs + totalHours * 3600000;
      const spanMs = windowEndMs - windowStartMs;

      const stepHours = totalHours > 24 ? 6 : 3;
      const ticks: SwimlaneTick[] = [];
      let prevDateTag = '';
      for (let h = 0; h <= totalHours; h += stepHours) {
        const tickDate = new Date(windowStartMs + h * 3600000);
        const pct = (h / totalHours) * 100;
        const timeLabel = formatInTimeZone(tickDate, axisTz, 'HH:mm');
        const dateTag = formatInTimeZone(tickDate, axisTz, 'MMM d');
        const showDate = dateTag !== prevDateTag;
        prevDateTag = dateTag;
        ticks.push({ pct, timeLabel, dateLabel: showDate ? dateTag : undefined });
      }

      const pillH = isTimelineExpanded ? 44 : 26;
      const rowGap = 5;
      const padY = 6;

      const sortedEvents = [...chartEvents].sort(
        (a, b) => a.startTime.getTime() - b.startTime.getTime()
      );

      const lanes: SwimlaneLaneData[] = activeLaneDefs.map(def => {
        const laneEvents = sortedEvents.filter(ev => getEventLane(ev.type) === def.key);
        const rowEnds: number[] = [];
        const segments: SwimlaneSegment[] = [];

        for (const ev of laneEvents) {
          const evStartMs = ev.startTime.getTime();
          const evEndMs = ev.endTime.getTime();
          const sMs = Math.max(windowStartMs, evStartMs);
          const eMs = Math.min(windowEndMs, Math.max(sMs + 20 * 60000, evEndMs));
          if (eMs <= sMs) continue;

          let assignedRow = rowEnds.findIndex(lastEnd => lastEnd <= evStartMs);
          if (assignedRow === -1) {
            assignedRow = rowEnds.length;
            rowEnds.push(eMs);
          } else {
            rowEnds[assignedRow] = Math.max(rowEnds[assignedRow], eMs);
          }

          const leftPct = ((sMs - windowStartMs) / spanMs) * 100;
          const widthPct = ((eMs - sMs) / spanMs) * 100;

          let shortLabel = '';
          switch (ev.type) {
            case 'FLIGHT':
              shortLabel = flight.flightNumber || `${origShort}→${destShort}`;
              break;
            case 'SLEEP': {
              const hrs = (differenceInMinutes(ev.endTime, ev.startTime) / 60)
                .toFixed(1)
                .replace(/\.0$/, '');
              shortLabel = `${ev.isLoggedActual ? '✓ ' : ''}Sleep ${hrs}h`;
              break;
            }
            case 'NAP':
              shortLabel = 'Nap';
              break;
            case 'SEEK_LIGHT':
              shortLabel = 'Seek Light';
              break;
            case 'AVOID_LIGHT':
              shortLabel = 'Avoid Light';
              break;
            case 'MELATONIN':
              shortLabel = 'Melatonin';
              break;
            case 'CAFFEINE':
              shortLabel = 'Caffeine';
              break;
            case 'MEAL':
              shortLabel = ev.isLoggedActual ? '✓ Meal' : 'Meal';
              break;
          }

          const startFormatted = formatInTimeZone(ev.startTime, axisTz, 'h:mm a');
          const endFormatted = formatInTimeZone(ev.endTime, axisTz, 'h:mm a zzz');
          const shortTime = formatInTimeZone(ev.startTime, axisTz, 'HH:mm');

          segments.push({
            id: ev.id,
            type: ev.type,
            lane: def.key,
            subRow: assignedRow,
            title: ev.title,
            shortLabel,
            shortTime,
            timeRangeLabel: `${startFormatted} – ${endFormatted}`,
            leftPct,
            widthPct,
          });
        }

        const subRowCount = Math.max(1, rowEnds.length);
        const heightPx = padY * 2 + subRowCount * pillH + (subRowCount - 1) * rowGap;

        return {
          key: def.key,
          label: def.label,
          badge: def.badge,
          subRowCount,
          heightPx,
          segments,
        };
      });

      const axisTzShort = formatInTimeZone(windowStartDate, axisTz, 'zzz');
      const rangeStartLabel = formatInTimeZone(windowStartDate, axisTz, 'MMM d');
      const rangeEndLabel = formatInTimeZone(new Date(windowEndMs), axisTz, 'MMM d');
      const dateRangeTitle =
        rangeStartLabel === rangeEndLabel
          ? `${rangeStartLabel} (${axisTzShort})`
          : `${rangeStartLabel} – ${rangeEndLabel} (${axisTzShort})`;

      return { lanes, ticks, dateRangeTitle, pillH, rowGap, padY };
    } catch {
      return null;
    }
  }, [
    filteredSchedule,
    selectedDayOffset,
    settings.showAdvancedOptions,
    flight.originTimezone,
    flight.destinationTimezone,
    flight.flightNumber,
    origShort,
    destShort,
    isTimelineExpanded,
  ]);

  // Stacked per-day summary strips for "All Days"
  const allDaysStrips = useMemo(() => {
    if (selectedDayOffset !== 'ALL' || visibleSchedule.length === 0) return [];
    const barTypes = new Set<EventType>(['FLIGHT', 'SLEEP', 'NAP', 'SEEK_LIGHT', 'AVOID_LIGHT']);
    return uniqueDayOffsets.map(offset => {
      const dayEvents = visibleSchedule.filter(
        e => e.dayOffset === offset && barTypes.has(e.type)
      );
      const tz = offset < 0 ? flight.originTimezone : flight.destinationTimezone;
      const blocks = dayEvents
        .map(ev => {
          try {
            const startH = Number(formatInTimeZone(ev.startTime, tz, 'H'));
            const startM = Number(formatInTimeZone(ev.startTime, tz, 'm'));
            const leftPct = ((startH * 60 + startM) / 1440) * 100;
            const durMins = Math.max(
              45,
              Math.min(720, differenceInMinutes(ev.endTime, ev.startTime))
            );
            const widthPct = Math.min(100 - leftPct, (durMins / 1440) * 100);
            return {
              id: ev.id,
              type: ev.type,
              title: ev.title,
              leftPct,
              widthPct: Math.max(3, widthPct),
            };
          } catch {
            return null;
          }
        })
        .filter(Boolean) as {
        id: string;
        type: EventType;
        title: string;
        leftPct: number;
        widthPct: number;
      }[];
      return {
        offset,
        label: offset === 0 ? '✈️ Flight' : offset < 0 ? `Day ${offset}` : `Day +${offset}`,
        blocks,
      };
    });
  }, [
    selectedDayOffset,
    visibleSchedule,
    uniqueDayOffsets,
    flight.originTimezone,
    flight.destinationTimezone,
  ]);

  const highlightedEvent = useMemo(
    () => visibleSchedule.find(e => e.id === highlightedEventId) || null,
    [visibleSchedule, highlightedEventId]
  );

  if (!mounted) return null;

  let originNowFormatted = '--:--';
  let destNowFormatted = '--:--';
  try {
    originNowFormatted = formatInTimeZone(now, flight.originTimezone, 'h:mm a');
    destNowFormatted = formatInTimeZone(now, flight.destinationTimezone, 'h:mm a');
  } catch {
    // Fallback if invalid timezone string
  }

  const activeBannerEvent = primaryActiveEvent || nextEvent;
  const showInstallBanner =
    !isStandalone && !settings.installPromptDismissed && (Boolean(deferredInstallPrompt) || isIosSafari);

  return (
    <main className="main-container">
      {/* Compact Header, Dual Clocks & Live "Right Now" Strip */}
      <header className="top-bar surface-card">
        <div className="brand-row">
          <div className="brand-left">
            <div className="logo-badge">
              <Plane size={20} aria-hidden="true" />
            </div>
            <div>
              <h1>ChronoHealer</h1>
              <p className="subtitle">
                {circadianThemeLabel ? circadianThemeLabel : 'Offline Circadian Companion'}
              </p>
            </div>
          </div>

          <div className="header-right-controls">
            <div className={`status-pill ${isOnline ? 'online' : 'offline'}`}>
              {isOnline ? <Wifi size={13} aria-hidden="true" /> : <WifiOff size={13} aria-hidden="true" />}
              <span>{isOnline ? 'Online' : 'Offline'}</span>
            </div>

            <button
              type="button"
              className="btn-secondary menu-trigger-btn"
              aria-label="Open Settings, Calendar Export & Research Menu"
              onClick={() => setIsMenuOpen(true)}
            >
              <Settings size={16} aria-hidden="true" />
              <span>Menu</span>
            </button>
          </div>
        </div>

        <div className="route-clock-strip">
          <div className="clock-node">
            <span className="clock-code">{origShort}</span>
            <strong className="clock-time">{originNowFormatted}</strong>
          </div>

          <div className="shift-pill">
            {prefs.shortTripStayHome && Math.abs(phaseSummary.shiftHours) >= 3
              ? 'Home-Anchored'
              : phaseSummary.direction === 'NONE'
                ? 'No Time Shift'
                : `${Math.abs(phaseSummary.shiftHours)}h ${
                    phaseSummary.direction === 'EAST'
                      ? 'East →'
                      : phaseSummary.antidromic
                        ? '← Antidromic'
                        : '← West'
                  }`}
          </div>

          <div className="clock-node right">
            <span className="clock-code">{destShort}</span>
            <strong className="clock-time">{destNowFormatted}</strong>
          </div>
        </div>

        {/* Simplified Live "Right Now / Up Next" Banner */}
        {activeBannerEvent && (
          <div className="now-banner-strip">
            <button
              type="button"
              className="now-banner-main"
              onClick={() => handleFocusScheduleEvent(activeBannerEvent.id, activeBannerEvent.dayOffset)}
            >
              {renderEventBadge(activeBannerEvent.type)}
              <div className="now-banner-text">
                <span className="now-banner-kicker">
                  {primaryActiveEvent ? (
                    <>
                      <span className="status-dot" /> RIGHT NOW ·{' '}
                      {Math.max(1, differenceInMinutes(primaryActiveEvent.endTime, now))}m left
                    </>
                  ) : (
                    <>
                      UP NEXT ·{' '}
                      {formatInTimeZone(
                        activeBannerEvent.startTime,
                        activeBannerEvent.displayTimezone,
                        'EEE h:mm a'
                      )}
                    </>
                  )}
                </span>
                <strong className="now-banner-title">{activeBannerEvent.title}</strong>
                {secondaryActiveEvents.length > 0 && (
                  <span className="now-banner-sub">
                    +{secondaryActiveEvents.length} concurrent cue
                    {secondaryActiveEvents.length > 1 ? 's' : ''} · Tap to view in Schedule
                  </span>
                )}
              </div>
              <ChevronRight size={17} aria-hidden="true" className="now-banner-arrow" />
            </button>

            <button
              type="button"
              className="btn-secondary now-delay-btn"
              onClick={handleOpenDelayShifter}
              title="Shift schedule for flight delay or diversion offline"
            >
              <AlertTriangle size={14} aria-hidden="true" className="warn-icon" />
              <span>Delay</span>
            </button>
          </div>
        )}
      </header>

      {/* Subtle Dismissible Mobile Home-Screen Install Suggestion */}
      {showInstallBanner && (
        <div className="install-hint-bar surface-card" role="region" aria-label="Install Web App">
          <div className="install-hint-left">
            <Smartphone size={17} aria-hidden="true" className="info-icon" />
            <div>
              <strong>Use Offline in Airplane Mode</strong>
              <span>
                {deferredInstallPrompt
                  ? 'Install Chrono Healer to your home screen for instant in-flight access.'
                  : 'In Safari, tap Share then "Add to Home Screen" for offline in-flight access.'}
              </span>
            </div>
          </div>
          <div className="install-hint-actions">
            {deferredInstallPrompt && (
              <button type="button" className="btn-secondary" onClick={handleTriggerInstall}>
                Install
              </button>
            )}
            <button
              type="button"
              className="icon-dismiss-btn"
              aria-label="Dismiss install suggestion"
              onClick={() => updateSettings({ installPromptDismissed: true })}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Streamlined 2-Tab Chronological Switcher */}
      <nav className="mode-tabs" aria-label="Primary Views">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'PLANNER' ? 'active' : ''}`}
          onClick={() => setActiveTab('PLANNER')}
        >
          <Sparkles size={16} aria-hidden="true" />
          <span>1. Plan Trip</span>
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'TIMELINE' ? 'active' : ''}`}
          onClick={() => setActiveTab('TIMELINE')}
        >
          <Calendar size={16} aria-hidden="true" />
          <span>2. Schedule</span>
        </button>
      </nav>

      {/* VIEW 1: PLAN TRIP */}
      {activeTab === 'PLANNER' && (
        <div className="planner-stack">
          {savedTrips.length > 0 && (
            <aside className="saved-trips-section surface-card">
              <div className="section-title-row">
                <Bookmark size={18} aria-hidden="true" className="info-icon" />
                <div>
                  <h2>Your Saved Trips ({savedTrips.length})</h2>
                  <p className="muted-sm">Stored locally on this device for offline access.</p>
                </div>
              </div>

              <div className="saved-list">
                {savedTrips.map(trip => (
                  <div
                    key={trip.id}
                    className={`saved-trip-item ${trip.id === activeTripId ? 'selected' : ''}`}
                  >
                    <button
                      type="button"
                      className="saved-trip-main"
                      onClick={() => handleLoadTrip(trip)}
                    >
                      <strong>{trip.name}</strong>
                      <span>
                        Dep: {trip.flight.departureTimeLocal.replace('T', ' ')} ·{' '}
                        {trip.prefs.shortTripStayHome
                          ? 'short-trip anchor'
                          : `${trip.prefs.speed.toLowerCase()} pace`}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="delete-trip-btn"
                      aria-label={`Delete ${trip.name}`}
                      onClick={() => handleDeleteTrip(trip.id)}
                    >
                      <Trash2 size={18} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </aside>
          )}

          <section className="form-section surface-card">
            <h2>Plan a Flight</h2>

            <div className="input-group">
              <label htmlFor="flight-num-input">Flight Number (Optional)</label>
              <div className="lookup-bar">
                <input
                  id="flight-num-input"
                  type="text"
                  placeholder="e.g. BA112, UA928 (optional)"
                  value={flightNumberQuery}
                  onChange={e => setFlightNumberQuery(e.target.value)}
                />
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => executeFlightLookup(flightNumberQuery)}
                >
                  <Search size={16} aria-hidden="true" />
                  <span>Lookup</span>
                </button>
                {flightNumberQuery && (
                  <button
                    type="button"
                    className="btn-secondary btn-subtle"
                    aria-label="Clear flight number"
                    onClick={handleClearFlightQuery}
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                )}
              </div>

              {settings.demoMode && (
                <>
                  <p className="preset-caption">
                    Demo Mode · Built-in Sample Routes (toggle off in Menu):
                  </p>
                  <div className="preset-chips-scroll" role="group" aria-label="Sample Routes">
                    {FLIGHT_ROUTE_PRESETS.slice(0, 5).map(p => (
                      <button
                        key={p.flightNumber}
                        type="button"
                        className={`mini-chip ${
                          flightNumberQuery.toUpperCase() === p.flightNumber ? 'active' : ''
                        }`}
                        onClick={() => executeFlightLookup(p.flightNumber)}
                      >
                        {p.flightNumber} · {p.originIata}→{p.destinationIata}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {lookupStatus && <p className="feedback-text">{lookupStatus}</p>}
            </div>

            <form onSubmit={handleGenerateAndSave}>
              <div className="route-inputs-box">
                <div className="input-group">
                  <label htmlFor="origin-tz-input">Origin Airport or City</label>
                  <input
                    id="origin-tz-input"
                    list="locations-datalist"
                    placeholder="JFK, New York, London, Tokyo..."
                    value={originInput}
                    onChange={e => setOriginInput(e.target.value)}
                  />
                  <p className="feedback-text">
                    <MapPin size={12} aria-hidden="true" />
                    <span>{resolveTimezone(originInput, flight.originTimezone)}</span>
                  </p>
                </div>

                <div className="swap-row">
                  <button
                    type="button"
                    className="btn-secondary swap-btn"
                    onClick={handleSwapLocations}
                  >
                    <ArrowLeftRight size={15} aria-hidden="true" />
                    <span>Swap Route</span>
                  </button>
                </div>

                <div className="input-group">
                  <label htmlFor="dest-tz-input">Destination Airport or City</label>
                  <input
                    id="dest-tz-input"
                    list="locations-datalist"
                    placeholder="LHR, London, HND, Sydney..."
                    value={destInput}
                    onChange={e => setDestInput(e.target.value)}
                  />
                  <p className="feedback-text">
                    <MapPin size={12} aria-hidden="true" />
                    <span>{resolveTimezone(destInput, flight.destinationTimezone)}</span>
                  </p>
                </div>
              </div>

              <div className="row datetime-row">
                <div className="input-group half">
                  <label htmlFor="dep-datetime-input">Departure (Origin Local)</label>
                  <input
                    id="dep-datetime-input"
                    type="datetime-local"
                    value={flight.departureTimeLocal.slice(0, 16)}
                    onChange={e => setFlight({ ...flight, departureTimeLocal: e.target.value })}
                  />
                </div>

                <div className="input-group half">
                  <label htmlFor="arr-datetime-input">Arrival (Destination Local)</label>
                  <input
                    id="arr-datetime-input"
                    type="datetime-local"
                    value={flight.arrivalTimeLocal.slice(0, 16)}
                    onChange={e => setFlight({ ...flight, arrivalTimeLocal: e.target.value })}
                  />
                </div>
              </div>

              <datalist id="locations-datalist">
                {locationOptions.map(opt => (
                  <option key={opt.key} value={opt.label} />
                ))}
              </datalist>

              {settings.showAdvancedOptions ? (
                <div className="advanced-options-card">
                  <div className="advanced-header">
                    <SlidersHorizontal size={16} aria-hidden="true" className="info-icon" />
                    <strong>Advanced Circadian Options</strong>
                  </div>

                  <div className="row">
                    <div className="input-group half">
                      <label htmlFor="bedtime-input">Usual Bedtime (Home)</label>
                      <input
                        id="bedtime-input"
                        type="time"
                        value={prefs.normalBedtime}
                        onChange={e => setPrefs({ ...prefs, normalBedtime: e.target.value })}
                      />
                    </div>
                    <div className="input-group half">
                      <label htmlFor="waketime-input">Usual Wake Time (Home)</label>
                      <input
                        id="waketime-input"
                        type="time"
                        value={prefs.normalWakeTime}
                        onChange={e => setPrefs({ ...prefs, normalWakeTime: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="row">
                    <div className="input-group half">
                      <label htmlFor="strategy-select">Adjustment Strategy</label>
                      <select
                        id="strategy-select"
                        value={prefs.strategy}
                        onChange={e =>
                          setPrefs({ ...prefs, strategy: e.target.value as AdjustmentStrategy })
                        }
                        disabled={Boolean(prefs.shortTripStayHome)}
                      >
                        <option value="PRE_FLIGHT">Start shifting before flight (up to 3d)</option>
                        <option value="ARRIVAL_ONLY">Shift upon departure/arrival only</option>
                      </select>
                    </div>

                    <div className="input-group half">
                      <label htmlFor="speed-select">Adaptation Pace</label>
                      <select
                        id="speed-select"
                        value={prefs.speed}
                        onChange={e =>
                          setPrefs({ ...prefs, speed: e.target.value as AdaptationSpeed })
                        }
                        disabled={Boolean(prefs.shortTripStayHome)}
                      >
                        <option value="SLOW">Gentle (1.0–1.25h / day)</option>
                        <option value="AVERAGE">Balanced (1.35–1.75h / day)</option>
                        <option value="FAST">Aggressive (1.75–2.0h / day)</option>
                      </select>
                    </div>
                  </div>

                  <div className="toggles-grid">
                    <label className="toggle-card">
                      <input
                        type="checkbox"
                        checked={Boolean(prefs.shortTripStayHome)}
                        onChange={e =>
                          setPrefs({ ...prefs, shortTripStayHome: e.target.checked })
                        }
                      />
                      <div className="toggle-text">
                        <strong>Short Trip (&le;3 Days)</strong>
                        <span>Stay anchored to home clock to avoid double jet lag</span>
                      </div>
                    </label>

                    <label className="toggle-card">
                      <input
                        type="checkbox"
                        checked={prefs.useMelatonin}
                        onChange={e => setPrefs({ ...prefs, useMelatonin: e.target.checked })}
                      />
                      <div className="toggle-text">
                        <strong>Melatonin Cues</strong>
                        <span>0.5mg–3mg timed before target sleep</span>
                      </div>
                    </label>

                    <label className="toggle-card">
                      <input
                        type="checkbox"
                        checked={prefs.useCaffeine}
                        onChange={e => setPrefs({ ...prefs, useCaffeine: e.target.checked })}
                      />
                      <div className="toggle-text">
                        <strong>Strategic Caffeine</strong>
                        <span>Morning alertness window with 7h sleep cutoff</span>
                      </div>
                    </label>
                  </div>
                </div>
              ) : (
                <div className="simple-mode-hint">
                  <span>
                    Simple Mode: core sleep, light &amp; meal cues only (23:00–07:00, Pre-Shift).
                  </span>
                  <button
                    type="button"
                    className="text-link-btn"
                    onClick={() => setIsMenuOpen(true)}
                  >
                    Advanced Options in Menu
                  </button>
                </div>
              )}

              <button type="submit" className="btn-primary">
                Save Trip &amp; View Schedule
              </button>
            </form>
          </section>
        </div>
      )}

      {/* VIEW 2: SCHEDULE */}
      {activeTab === 'TIMELINE' && (
        <section className="timeline-section">
          <div className="timeline-header surface-card">
            <div className="timeline-title-bar">
              <div>
                <h2>Circadian Schedule</h2>
                <p className="muted-sm">
                  {origShort} → {destShort}
                  {!settings.showAdvancedOptions ? ' · Simple Mode' : ' · Advanced Mode'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportICS}
                className="btn-secondary"
                title="Download .ics file for Apple, Google, or Outlook Calendar"
              >
                <Download size={15} aria-hidden="true" />
                <span>Calendar (.ics)</span>
              </button>
            </div>

            {/* Day Filter Pills */}
            <div className="day-pills-scroll" role="tablist" aria-label="Select Trip Day">
              {uniqueDayOffsets.map(offset => (
                <button
                  key={offset}
                  type="button"
                  role="tab"
                  aria-selected={selectedDayOffset === offset}
                  className={`day-pill ${selectedDayOffset === offset ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedDayOffset(offset);
                    setHighlightedEventId(null);
                  }}
                >
                  {offset === 0
                    ? '✈️ Flight Day'
                    : offset < 0
                      ? `Day ${offset}`
                      : `Day +${offset}`}
                </button>
              ))}
              <button
                type="button"
                role="tab"
                aria-selected={selectedDayOffset === 'ALL'}
                className={`day-pill ${selectedDayOffset === 'ALL' ? 'active' : ''}`}
                onClick={() => {
                  setSelectedDayOffset('ALL');
                  setHighlightedEventId(null);
                }}
              >
                All Days ({visibleSchedule.length})
              </button>
            </div>

            {/* Single-Day 100%-Fit Visual Timeline (Simple Mode hides Cues lane per Option B) */}
            {swimlaneModel && (
              <div className="visual-band-container" aria-label="Circadian Visual Timeline">
                <div className="swimlane-header-bar">
                  <div className="swimlane-title-meta">
                    <strong>Visual Timeline</strong>
                    <span>{swimlaneModel.dateRangeTitle}</span>
                  </div>

                  <button
                    type="button"
                    className={`btn-secondary zoom-toggle-btn ${isTimelineExpanded ? 'active' : ''}`}
                    aria-pressed={isTimelineExpanded}
                    onClick={() => setIsTimelineExpanded(prev => !prev)}
                  >
                    {isTimelineExpanded ? (
                      <>
                        <Minimize2 size={15} aria-hidden="true" />
                        <span>Compact</span>
                      </>
                    ) : (
                      <>
                        <Maximize2 size={15} aria-hidden="true" />
                        <span>Expand View</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="swimlane-chart no-scroll">
                  <div className="swimlane-gutter" aria-hidden="true">
                    <div className="swimlane-axis-spacer" />
                    {swimlaneModel.lanes.map(lane => (
                      <div
                        key={lane.key}
                        className="swimlane-gutter-cell"
                        style={{ height: `${lane.heightPx}px` }}
                      >
                        {lane.key === 'flight' && <Plane size={14} aria-hidden="true" />}
                        {lane.key === 'sleep' && <BedDouble size={14} aria-hidden="true" />}
                        {lane.key === 'light' && <Sun size={14} aria-hidden="true" />}
                        {lane.key === 'cues' && <Coffee size={14} aria-hidden="true" />}
                        <span className="lane-name">{lane.label}</span>
                      </div>
                    ))}
                  </div>

                  <div className="swimlane-fit-viewport">
                    <div className="swimlane-axis">
                      {swimlaneModel.ticks.map((tick, idx) => (
                        <div
                          key={`${tick.timeLabel}-${idx}`}
                          className={`swimlane-tick ${
                            idx === 0
                              ? 'align-start'
                              : idx === swimlaneModel.ticks.length - 1
                                ? 'align-end'
                                : ''
                          }`}
                          style={{ left: `${tick.pct.toFixed(2)}%` }}
                        >
                          {tick.dateLabel && <span className="tick-date">{tick.dateLabel}</span>}
                          <span className="tick-time">{tick.timeLabel}</span>
                        </div>
                      ))}
                    </div>

                    {swimlaneModel.lanes.map(lane => (
                      <div
                        key={lane.key}
                        className="swimlane-track"
                        style={{ height: `${lane.heightPx}px` }}
                      >
                        {swimlaneModel.ticks.map((tick, idx) => (
                          <span
                            key={`grid-${lane.key}-${idx}`}
                            className="swimlane-gridline"
                            style={{ left: `${tick.pct.toFixed(2)}%` }}
                            aria-hidden="true"
                          />
                        ))}

                        {lane.segments.map(seg => {
                          const showText = isTimelineExpanded ? seg.widthPct >= 8 : seg.widthPct >= 14;
                          const topPx =
                            swimlaneModel.padY +
                            seg.subRow * (swimlaneModel.pillH + swimlaneModel.rowGap);

                          return (
                            <button
                              key={seg.id}
                              type="button"
                              className={`swimlane-pill ${seg.type.toLowerCase()} ${
                                highlightedEventId === seg.id ? 'selected' : ''
                              } ${isTimelineExpanded ? 'expanded' : 'compact'}`}
                              style={{
                                left: `${seg.leftPct.toFixed(2)}%`,
                                width: `${Math.max(2.5, seg.widthPct).toFixed(2)}%`,
                                top: `${topPx}px`,
                                height: `${swimlaneModel.pillH}px`,
                              }}
                              title={`${seg.title} (${seg.timeRangeLabel})`}
                              aria-label={`${seg.title}, ${seg.timeRangeLabel}`}
                              onClick={() => handleFocusScheduleEvent(seg.id)}
                            >
                              {showText && (
                                <span className="swimlane-pill-content">
                                  <span className="swimlane-pill-text">{seg.shortLabel}</span>
                                  {isTimelineExpanded && seg.widthPct >= 13 && (
                                    <span className="swimlane-pill-time">{seg.shortTime}</span>
                                  )}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>

                {highlightedEvent && (
                  <div className="selected-pill-bar">
                    <strong>{highlightedEvent.title}</strong>
                    <span>
                      {formatInTimeZone(
                        highlightedEvent.startTime,
                        highlightedEvent.displayTimezone,
                        'h:mm a'
                      )}{' '}
                      –{' '}
                      {formatInTimeZone(
                        highlightedEvent.endTime,
                        highlightedEvent.displayTimezone,
                        'h:mm a zzz'
                      )}
                    </span>
                  </div>
                )}

                <div className="visual-legend">
                  <span>
                    <i className="legend-swatch flight" aria-hidden="true" /> Flight
                  </span>
                  <span>
                    <i className="legend-swatch sleep" aria-hidden="true" /> Sleep / Nap
                  </span>
                  <span>
                    <i className="legend-swatch seek_light" aria-hidden="true" /> Seek Light
                  </span>
                  <span>
                    <i className="legend-swatch avoid_light" aria-hidden="true" /> Avoid Light
                  </span>
                  {settings.showAdvancedOptions && (
                    <span>
                      <i className="legend-swatch cues" aria-hidden="true" /> Meals / Caffeine / Melatonin
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* All Days Stacked 24h Strips */}
            {selectedDayOffset === 'ALL' && allDaysStrips.length > 0 && (
              <div className="visual-band-container" aria-label="Multi-Day Shift Progression">
                <div className="swimlane-header-bar">
                  <div className="swimlane-title-meta">
                    <strong>Multi-Day Shift Progression</strong>
                    <span>Tap any day row to view its daily timeline</span>
                  </div>
                </div>
                <div className="all-days-strips">
                  <div className="all-days-axis">
                    <span>00:00</span>
                    <span>06:00</span>
                    <span>12:00</span>
                    <span>18:00</span>
                    <span>24:00</span>
                  </div>
                  {allDaysStrips.map(strip => (
                    <button
                      key={strip.offset}
                      type="button"
                      className="all-days-row"
                      onClick={() => setSelectedDayOffset(strip.offset)}
                    >
                      <span className="all-days-label">{strip.label}</span>
                      <span className="all-days-bar">
                        {strip.blocks.map(b => (
                          <span
                            key={b.id}
                            className={`mini-block ${b.type.toLowerCase()}`}
                            style={{ left: `${b.leftPct.toFixed(1)}%`, width: `${b.widthPct.toFixed(1)}%` }}
                            title={b.title}
                          />
                        ))}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Agenda List with Bulk Expand/Collapse Tooltips & Live Sleep/Meal Logging */}
          <div className="agenda-card surface-card" role="region" aria-label="Circadian Orders">
            <div className="agenda-toolbar">
              <span className="agenda-count-label">
                {filteredSchedule.length} Circadian Orders
              </span>
              <button
                type="button"
                className="btn-secondary agenda-expand-btn"
                onClick={handleToggleExpandAll}
              >
                <ChevronsUpDown size={14} aria-hidden="true" />
                <span>{areAllVisibleExpanded ? 'Collapse All' : 'Expand All'}</span>
              </button>
            </div>

            {filteredSchedule.map(event => {
              let startTimeShort = '';
              let endTimeShort = '';
              let dateBadge = '';
              let defaultStartLocal = '';
              let defaultEndLocal = '';
              try {
                startTimeShort = formatInTimeZone(event.startTime, event.displayTimezone, 'h:mm a');
                endTimeShort = formatInTimeZone(
                  event.endTime,
                  event.displayTimezone,
                  'h:mm a zzz'
                );
                dateBadge = formatInTimeZone(event.startTime, event.displayTimezone, 'EEE, MMM d');
                defaultStartLocal = formatInTimeZone(
                  event.startTime,
                  event.displayTimezone,
                  "yyyy-MM-dd'T'HH:mm"
                );
                defaultEndLocal = formatInTimeZone(
                  event.endTime,
                  event.displayTimezone,
                  "yyyy-MM-dd'T'HH:mm"
                );
              } catch {
                startTimeShort = format(event.startTime, 'h:mm a');
                endTimeShort = format(event.endTime, 'h:mm a');
                dateBadge = format(event.startTime, 'EEE, MMM d');
              }

              const sleepStartVal = sleepStartDrafts[event.dayOffset] ?? defaultStartLocal;
              const sleepEndVal = sleepEndDrafts[event.dayOffset] ?? defaultEndLocal;
              const mealStartVal = mealStartDrafts[event.dayOffset] ?? defaultStartLocal;

              return (
                <details
                  key={event.id}
                  id={`agenda-row-${event.id}`}
                  className={`agenda-row ${event.type.toLowerCase()} ${
                    highlightedEventId === event.id ? 'highlighted' : ''
                  }`}
                  open={!!expandedEventIds[event.id]}
                  onToggle={e => {
                    const isOpen = (e.currentTarget as HTMLDetailsElement).open;
                    setExpandedEventIds(prev =>
                      prev[event.id] === isOpen ? prev : { ...prev, [event.id]: isOpen }
                    );
                  }}
                >
                  <summary className="agenda-summary">
                    {renderEventBadge(event.type)}

                    <div className="agenda-main">
                      <div className="agenda-meta-line">
                        <span className="agenda-time">
                          {startTimeShort} – {endTimeShort}
                        </span>
                        <span className="agenda-date-chip">
                          {event.isLoggedActual && (
                            <span className="logged-pill">Logged</span>
                          )}
                          {selectedDayOffset === 'ALL'
                            ? `${
                                event.dayOffset === 0
                                  ? 'Flight Day'
                                  : event.dayOffset < 0
                                    ? `Day ${event.dayOffset}`
                                    : `Day +${event.dayOffset}`
                              } · ${dateBadge}`
                            : dateBadge}
                        </span>
                      </div>
                      <strong className="agenda-title">{event.title}</strong>
                      <span className="agenda-desc">{event.description}</span>
                    </div>

                    <ChevronRight size={18} aria-hidden="true" className="agenda-chevron" />
                  </summary>

                  <div className="agenda-science">
                    <Info size={15} aria-hidden="true" />
                    <div className="agenda-science-body">
                      <span>{event.explanation}</span>
                      {event.citationIds && event.citationIds.length > 0 && (
                        <span className="footnote-links" aria-label="Research citations">
                          {event.citationIds.map(cid => (
                            <button
                              key={cid}
                              type="button"
                              className="footnote-btn"
                              title="View scientific reference"
                              onClick={() => handleOpenCitation(cid)}
                            >
                              [{cid}]
                            </button>
                          ))}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Live Sleep & Meal Actual-Time Logging (Revealed in Advanced Mode) */}
                  {settings.showAdvancedOptions && event.type === 'SLEEP' && (
                    <div className="actual-log-panel">
                      <div className="actual-log-header">
                        <strong>Log Actual Sleep / Wake</strong>
                        <div className="actual-log-quick-btns">
                          <button
                            type="button"
                            className="btn-secondary mini-action-btn"
                            onClick={() => handleWokeUpNow(event)}
                          >
                            Woke Up Now
                          </button>
                          {event.isLoggedActual && (
                            <button
                              type="button"
                              className="btn-secondary btn-subtle mini-action-btn"
                              onClick={() => handleClearEventOverride(event.dayOffset, 'SLEEP')}
                            >
                              Reset
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="actual-log-inputs">
                        <label>
                          <span>Fell Asleep</span>
                          <input
                            type="datetime-local"
                            value={sleepStartVal}
                            onChange={e =>
                              setSleepStartDrafts(prev => ({
                                ...prev,
                                [event.dayOffset]: e.target.value,
                              }))
                            }
                          />
                        </label>
                        <label>
                          <span>Woke Up</span>
                          <input
                            type="datetime-local"
                            value={sleepEndVal}
                            onChange={e =>
                              setSleepEndDrafts(prev => ({
                                ...prev,
                                [event.dayOffset]: e.target.value,
                              }))
                            }
                          />
                        </label>
                        <button
                          type="button"
                          className="btn-secondary mini-action-btn"
                          onClick={() =>
                            handleApplySleepOverride(
                              event.dayOffset,
                              event.displayTimezone,
                              sleepStartVal,
                              sleepEndVal
                            )
                          }
                        >
                          Recalculate
                        </button>
                      </div>
                    </div>
                  )}

                  {settings.showAdvancedOptions && event.type === 'MEAL' && (
                    <div className="actual-log-panel">
                      <div className="actual-log-header">
                        <strong>Log Actual Meal Time</strong>
                        <div className="actual-log-quick-btns">
                          <button
                            type="button"
                            className="btn-secondary mini-action-btn"
                            onClick={() => handleAteNow(event)}
                          >
                            Ate Now
                          </button>
                          {event.isLoggedActual && (
                            <button
                              type="button"
                              className="btn-secondary btn-subtle mini-action-btn"
                              onClick={() => handleClearEventOverride(event.dayOffset, 'MEAL')}
                            >
                              Reset
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="actual-log-inputs single">
                        <label>
                          <span>Meal Start</span>
                          <input
                            type="datetime-local"
                            value={mealStartVal}
                            onChange={e =>
                              setMealStartDrafts(prev => ({
                                ...prev,
                                [event.dayOffset]: e.target.value,
                              }))
                            }
                          />
                        </label>
                        <button
                          type="button"
                          className="btn-secondary mini-action-btn"
                          onClick={() =>
                            handleApplyMealOverride(
                              event.dayOffset,
                              event.displayTimezone,
                              mealStartVal
                            )
                          }
                        >
                          Update Meal
                        </button>
                      </div>
                    </div>
                  )}
                </details>
              );
            })}
          </div>

          {/* Collapsible Offline Delay / Re-Route Shifter */}
          <details
            id="delay-shifter-card"
            className="surface-card disclosure-card schedule-tool-card"
            open={delayDrawerOpen || Boolean(delayNotice)}
            onToggle={e => setDelayDrawerOpen((e.currentTarget as HTMLDetailsElement).open)}
          >
            <summary className="disclosure-summary">
              <div className="summary-left">
                <AlertTriangle size={18} aria-hidden="true" className="warn-icon" />
                <div>
                  <strong>Flight Delayed or Re-routed?</strong>
                  <span className="summary-sub">Shift times or divert airport 100% offline</span>
                </div>
              </div>
              <ChevronRight size={18} aria-hidden="true" className="disclosure-chevron" />
            </summary>

            <div className="disclosure-body">
              <div className="delay-buttons-row">
                <button type="button" className="btn-chip" onClick={() => handleQuickDelay(-30)}>
                  -30m Early
                </button>
                <button type="button" className="btn-chip" onClick={() => handleQuickDelay(30)}>
                  +30m Delay
                </button>
                <button type="button" className="btn-chip" onClick={() => handleQuickDelay(60)}>
                  +1h Delay
                </button>
                <button type="button" className="btn-chip" onClick={() => handleQuickDelay(120)}>
                  +2h Delay
                </button>
              </div>

              <div className="reroute-row">
                <input
                  list="locations-datalist"
                  placeholder="Diverted airport code or city (optional, e.g. CDG)"
                  value={rerouteInput}
                  onChange={e => setRerouteInput(e.target.value)}
                />
                {rerouteInput.trim() && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => handleQuickDelay(0)}
                  >
                    Apply Re-route
                  </button>
                )}
              </div>

              {delayNotice && (
                <p className="delay-feedback">
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>{delayNotice}</span>
                </p>
              )}
            </div>
          </details>

          {/* Adaptation Tips (Hidden in Simple Mode; shown when Advanced Options is ON) */}
          {settings.showAdvancedOptions && (
            <details className="surface-card disclosure-card schedule-tool-card">
              <summary className="disclosure-summary">
                <div className="summary-left">
                  <Droplets size={18} aria-hidden="true" className="info-icon" />
                  <div>
                    <strong>In-Flight Hydration &amp; Adaptation Tips</strong>
                    <span className="summary-sub">
                      {prefs.shortTripStayHome
                        ? 'Short-trip home-anchor mode'
                        : `${prefs.speed.toLowerCase()} pace (${Math.abs(phaseSummary.shiftHours)}h shift)`}
                    </span>
                  </div>
                </div>
                <ChevronRight size={18} aria-hidden="true" className="disclosure-chevron" />
              </summary>
              <div className="disclosure-body">
                <ul className="tips-list">
                  <li>
                    <strong>Mental Clock:</strong> Switch your watch to{' '}
                    {prefs.shortTripStayHome ? origShort : destShort} time upon boarding.
                  </li>
                  <li>
                    <strong>Hydration &amp; Alcohol:</strong> Drink ~250ml water per hour in flight;
                    avoid alcohol, which fragments REM sleep.
                  </li>
                  <li>
                    <strong>Caffeine Cutoff:</strong> Stop all caffeine at least 7 hours before your
                    target sleep window.
                  </li>
                </ul>
              </div>
            </details>
          )}
        </section>
      )}

      {/* UNIFIED SETTINGS, CALENDAR EXPORT, RESEARCH, ABOUT & RESET DRAWER (<dialog>) */}
      <dialog
        ref={menuDialogRef}
        className="settings-dialog"
        aria-label="Settings, Calendar Export, Research & About"
        onClose={() => setIsMenuOpen(false)}
        onClick={e => {
          if (e.target === menuDialogRef.current) setIsMenuOpen(false);
        }}
      >
        <div className="settings-dialog-inner">
          <div className="dialog-header">
            <div className="dialog-title-group">
              <Settings size={18} aria-hidden="true" className="info-icon" />
              <h2>Settings &amp; Info</h2>
            </div>
            <button
              type="button"
              className="icon-dismiss-btn"
              aria-label="Close Settings Menu"
              onClick={() => setIsMenuOpen(false)}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <div className="dialog-content">
            {/* 1. Display & Theme Settings */}
            <section className="settings-group">
              <h3>Appearance</h3>
              <div className="theme-segmented" role="radiogroup" aria-label="Color Theme">
                {(['system', 'light', 'dark', 'eink'] as ThemeMode[]).map(mode => (
                  <button
                    key={mode}
                    type="button"
                    role="radio"
                    aria-checked={settings.themeMode === mode}
                    className={`theme-option-btn ${settings.themeMode === mode ? 'active' : ''}`}
                    onClick={() => updateSettings({ themeMode: mode })}
                  >
                    {mode === 'system' && <Monitor size={14} aria-hidden="true" />}
                    {mode === 'light' && <Sun size={14} aria-hidden="true" />}
                    {mode === 'dark' && <Moon size={14} aria-hidden="true" />}
                    {mode === 'eink' && <Contrast size={14} aria-hidden="true" />}
                    <span>
                      {mode === 'system'
                        ? 'Browser'
                        : mode === 'light'
                          ? 'Light'
                          : mode === 'dark'
                            ? 'Dark'
                            : 'E-Ink'}
                    </span>
                  </button>
                ))}
              </div>

              <label className="settings-toggle-row">
                <div>
                  <strong>Auto-Adjust for Light / Dark Exposure</strong>
                  <span>
                    Switches to Light during Seek Light windows and Dark during Avoid Light / Sleep
                    windows (paused while E-Ink 1-Bit is active).
                    {circadianThemeLabel ? ` Active: ${circadianThemeLabel}.` : ''}
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={settings.autoCircadianTheme}
                  onChange={e => updateSettings({ autoCircadianTheme: e.target.checked })}
                />
              </label>
            </section>

            {/* 2. Planning Complexity & Demo Mode */}
            <section className="settings-group">
              <h3>Planning &amp; Schedule Detail</h3>
              <label className="settings-toggle-row">
                <div>
                  <strong>Show Advanced Options</strong>
                  <span>
                    Enables Melatonin &amp; Caffeine cues, live Sleep/Meal logging, Adaptation Tips,
                    and custom sleep/pace controls.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={settings.showAdvancedOptions}
                  onChange={e => updateSettings({ showAdvancedOptions: e.target.checked })}
                />
              </label>

              <label className="settings-toggle-row">
                <div>
                  <strong>Demo Mode (Sample Routes)</strong>
                  <span>Show built-in example flight chips (BA178, BA112, UA928) in Plan Trip.</span>
                </div>
                <input
                  type="checkbox"
                  checked={settings.demoMode}
                  onChange={e => updateSettings({ demoMode: e.target.checked })}
                />
              </label>
            </section>

            {/* 3. Calendar Export (.ics) Explained */}
            <section className="settings-group">
              <h3>Calendar Sync (.ics)</h3>
              <p className="settings-explain">
                Downloads a standard <code>.ics</code> file with 15-minute reminders. On iPhone,
                iPad, or Mac, opening it launches Apple Calendar&rsquo;s native{' '}
                <em>Add All Events</em> sheet in two taps.
              </p>
              <button
                type="button"
                className="btn-secondary full-width-btn"
                onClick={handleExportICS}
              >
                <Download size={16} aria-hidden="true" />
                <span>Download Calendar File (.ics)</span>
              </button>
              <a
                href="https://calendar.google.com/calendar/r/settings/export"
                target="_blank"
                rel="noopener noreferrer"
                className="citation-link calendar-helper-link"
              >
                <span>Open Google Calendar .ics Import Page</span>
                <ExternalLink size={12} aria-hidden="true" />
              </a>
            </section>

            {/* 4. Mobile Home Screen Install */}
            <section className="settings-group">
              <h3>Install for Offline Airplane Mode</h3>
              {isStandalone ? (
                <p className="settings-explain">
                  Installed and running in standalone App Mode. Your saved trips and calculations
                  work 100% offline.
                </p>
              ) : deferredInstallPrompt ? (
                <>
                  <p className="settings-explain">
                    Install Chrono Healer on your device for instant home-screen launch in Airplane
                    Mode.
                  </p>
                  <button
                    type="button"
                    className="btn-secondary full-width-btn"
                    onClick={handleTriggerInstall}
                  >
                    <Smartphone size={16} aria-hidden="true" />
                    <span>Install Web App</span>
                  </button>
                </>
              ) : (
                <p className="settings-explain">
                  <strong>iPhone / iPad (Safari):</strong> Tap <strong>Share</strong> →{' '}
                  <strong>Add to Home Screen</strong>.{' '}
                  <strong>Android (Chrome):</strong> Tap <strong>Menu (⋮)</strong> →{' '}
                  <strong>Install App</strong>.
                </p>
              )}
            </section>

            {/* 5. Science & Research Citations */}
            <details
              className="settings-accordion"
              open={researchSectionOpen}
              onToggle={e => setResearchSectionOpen((e.currentTarget as HTMLDetailsElement).open)}
            >
              <summary className="settings-accordion-summary">
                <div className="summary-left">
                  <BookOpen size={16} aria-hidden="true" className="info-icon" />
                  <strong>Science &amp; Research References ({RESEARCH_CITATIONS.length})</strong>
                </div>
                <ChevronRight size={16} aria-hidden="true" className="disclosure-chevron" />
              </summary>
              <div className="citations-list">
                {RESEARCH_CITATIONS.map(cite => (
                  <div
                    key={cite.id}
                    id={`citation-card-${cite.id}`}
                    className={`citation-item ${activeCitationId === cite.id ? 'highlighted' : ''}`}
                  >
                    <div className="citation-top">
                      <span className="citation-num">[{cite.id}]</span>
                      <strong>{cite.shortTitle}</strong>
                    </div>
                    <span className="citation-authors">{cite.authors}</span>
                    <p>{cite.summary}</p>
                    <a
                      href={cite.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="citation-link"
                    >
                      <span>Read project research doc</span>
                      <ExternalLink size={12} aria-hidden="true" />
                    </a>
                  </div>
                ))}
              </div>
            </details>

            {/* 6. Version, License & Attributions */}
            <details className="settings-accordion">
              <summary className="settings-accordion-summary">
                <div className="summary-left">
                  <Clock size={16} aria-hidden="true" className="info-icon" />
                  <strong>Version, License &amp; Attributions</strong>
                </div>
                <ChevronRight size={16} aria-hidden="true" className="disclosure-chevron" />
              </summary>
              <div className="about-meta-body">
                <p>
                  <strong>ChronoHealer v{APP_VERSION}</strong> · Offline-First Monochrome Circadian PWA
                </p>
                <p>
                  <strong>License:</strong> MIT License (Copyright &copy; 2026 Sasha R). Provided
                  for informational and educational purposes only—not medical advice.
                </p>
                <p>
                  <strong>Attribution &amp; Notices:</strong> Full third-party notices and
                  chronobiology citations live in{' '}
                  <a
                    href="https://github.com/SRINIOLO2/JetLagCalculator/blob/main/THIRD_PARTY_NOTICES.md"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    THIRD_PARTY_NOTICES.md
                  </a>
                  . Optional callsign routing via{' '}
                  <a href="https://www.adsbdb.com/" target="_blank" rel="noopener noreferrer">
                    ADSBDB
                  </a>
                  ; timezone math via IANA TZDB (<code>Intl</code> &amp; <code>date-fns-tz</code>);
                  icons by Lucide (ISC); built with Next.js &amp; React (MIT).
                </p>
              </div>
            </details>

            {/* 7. Full App Reset */}
            <section className="settings-group reset-section">
              <h3>Reset Application</h3>
              {!confirmResetOpen ? (
                <button
                  type="button"
                  className="btn-secondary danger-outline-btn full-width-btn"
                  onClick={() => setConfirmResetOpen(true)}
                >
                  <RotateCcw size={15} aria-hidden="true" />
                  <span>Reset App &amp; Clear Saved Data</span>
                </button>
              ) : (
                <div className="danger-confirm-box">
                  <p>
                    Clear all saved trips, logged sleep/meals, and custom settings on this device?
                  </p>
                  <div className="danger-confirm-actions">
                    <button
                      type="button"
                      className="btn-danger"
                      onClick={handleFullAppReset}
                    >
                      Confirm Reset
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => setConfirmResetOpen(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      </dialog>
    </main>
  );
}
