export interface ResearchCitation {
  id: number;
  shortTitle: string;
  authors: string;
  summary: string;
  url: string;
}

export const RESEARCH_CITATIONS: ResearchCitation[] = [
  {
    id: 1,
    shortTitle: 'Circadian Pacemaker Model (FJK 1999)',
    authors: 'Forger, D. B., Jewett, M. E., & Kronauer, R. E. (1999)',
    summary:
      'Establishes the human intrinsic circadian period (τ ≈ 24.2h), why delaying westward is biologically easier than advancing eastward, and the photic Phase Response Curve (PRC) inflection around Core Body Temperature Minimum (Tmin).',
    url: 'https://github.com/SRINIOLO2/JetLagCalculator/blob/main/docs/jet_lag_science_app_algorithm.md',
  },
  {
    id: 2,
    shortTitle: 'Timeshifter / Circadian Light & Antidromic Shifting',
    authors: 'Dr. Steven Lockley — Circadian Neuroscience Methodology',
    summary:
      'Applies personalized Tmin and DLMO estimates, light-avoidance danger zones, short-trip home-anchoring (≤3 days), antidromic phase delay for extreme 9–12h eastward crossings, and flight-practicality filters.',
    url: 'https://github.com/SRINIOLO2/JetLagCalculator/blob/main/docs/jet_lag_science_app_algorithm.md#2-benchmarking-existing-tools',
  },
  {
    id: 3,
    shortTitle: 'Pre-Flight Progressive Shifting Heuristics',
    authors: 'Rule-Based Jet Lag Calculator Heuristics',
    summary:
      'Supports progressive 1–3 day pre-departure bedtime/wake adjustments paired with peripheral meal timing to ease transition before boarding.',
    url: 'https://github.com/SRINIOLO2/JetLagCalculator/blob/main/docs/jet_lag_agent_knowledge_base.json',
  },
  {
    id: 4,
    shortTitle: 'AASM Clinical Circadian Sleep-Wake Guidelines',
    authors: 'American Academy of Sleep Medicine (AASM)',
    summary:
      'Clinical guidance for chronobiotic melatonin dosing (0.5mg–3mg), strict caffeine cutoffs (6–8h before target sleep), strategic 20–30m power naps ending ≥6h before target bedtime, and avoiding in-flight alcohol.',
    url: 'https://github.com/SRINIOLO2/JetLagCalculator/blob/main/docs/jet_lag_science_app_algorithm.md#4-secondary-zeitgebers--best-practices',
  },
];

export const APP_VERSION = '3.1.0';
