import { writable, derived, get } from 'svelte/store';
import { V3_STUDY_META } from '../data/v3Data';

const STORAGE_KEY = 'dblock_target_dbl_overrides_v1';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_INDEX: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

/** Parses display dates like "15 Dec 2026" or ISO "2026-12-15" into "YYYY-MM-DD". */
export function parseDisplayDateToIso(input: string): string {
  const trimmed = input.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const m = trimmed.match(/^(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})$/);
  if (m) {
    const day = Number(m[1]);
    const month = MONTH_INDEX[m[2].toLowerCase()];
    const year = Number(m[3]);
    if (!Number.isNaN(day) && month !== undefined && !Number.isNaN(year)) {
      const mm = String(month + 1).padStart(2, '0');
      const dd = String(day).padStart(2, '0');
      return `${year}-${mm}-${dd}`;
    }
  }
  return V3_STUDY_META.targetDblIso;
}

/** Formats "YYYY-MM-DD" into "15 Dec 2026". */
export function formatIsoToDisplayDate(isoDate: string): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return isoDate;
  const year = Number(m[1]);
  const monthIdx = Number(m[2]) - 1;
  const day = Number(m[3]);
  const mon = MONTHS_SHORT[monthIdx] ?? 'Dec';
  return `${String(day).padStart(2, '0')} ${mon} ${year}`;
}

/** Adds (or subtracts) integer days from an ISO date string. */
export function addDaysToIso(isoDate: string, days: number): string {
  const ms = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(ms)) return isoDate;
  const d = new Date(ms);
  d.setUTCDate(d.getUTCDate() + Math.round(days));
  return d.toISOString().slice(0, 10);
}

/** Returns whole-day difference: laterIso - earlierIso (positive if laterIso is after earlierIso). */
export function diffDaysIso(laterIso: string, earlierIso: string): number {
  const a = Date.parse(`${laterIso}T00:00:00Z`);
  const b = Date.parse(`${earlierIso}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((a - b) / 86400000);
}

/** Formats delay days into a concise badge label. */
export function formatDelayDays(delayDays: number, verbose = false): string {
  if (delayDays > 0) {
    return verbose
      ? `+${delayDays} ${delayDays === 1 ? 'day' : 'days'} delay`
      : `+${delayDays}d delay`;
  }
  if (delayDays < 0) {
    const abs = Math.abs(delayDays);
    return verbose
      ? `${abs} ${abs === 1 ? 'day' : 'days'} early`
      : `-${abs}d early`;
  }
  return verbose ? '0 days delay' : '0d delay';
}

/** Estimates probability of meeting Target DBL when Target DBL shifts relative to Predicted DBL (P80). */
export function estimateProbMeetingDbl(
  baseProbPct: number,
  baseDelayDays: number,
  newDelayDays: number
): number {
  if (newDelayDays === baseDelayDays) return baseProbPct;
  // Moving target to Predicted DBL (P80, 0d delay) yields ~80% probability
  const deltaDays = baseDelayDays - newDelayDays;
  const est = Math.round(baseProbPct + deltaDays * 8.6);
  return Math.max(5, Math.min(96, est));
}

function loadOverrides(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') return parsed as Record<string, string>;
  } catch {
    // ignore storage errors
  }
  return {};
}

function persistOverrides(map: Record<string, string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export const targetDblOverrides = writable<Record<string, string>>(loadOverrides());

targetDblOverrides.subscribe((map) => {
  persistOverrides(map);
});

export function setStudyTargetDbl(studyId: string, newTargetIso: string, originalTargetIso?: string): void {
  targetDblOverrides.update((prev) => {
    const next = { ...prev };
    if (originalTargetIso && newTargetIso === originalTargetIso) {
      delete next[studyId];
    } else {
      next[studyId] = newTargetIso;
    }
    return next;
  });
}

export function resetStudyTargetDbl(studyId: string): void {
  targetDblOverrides.update((prev) => {
    if (!(studyId in prev)) return prev;
    const next = { ...prev };
    delete next[studyId];
    return next;
  });
}

export interface ActiveStudyDblState {
  studyId: string;
  studyTitle: string;
  originalTargetDblIso: string;
  originalTargetDbl: string;
  targetDblIso: string;
  targetDbl: string;
  predictedDblIso: string;
  predictedDbl: string;
  delayDays: number;
  probMeetingDbl: number;
  isCustom: boolean;
}

/** Reactive Target DBL / Delay state for the active featured study (CA-209-301). */
export const activeStudyDbl = derived(targetDblOverrides, ($overrides): ActiveStudyDblState => {
  const studyId = V3_STUDY_META.protocol;
  const originalTargetDblIso = V3_STUDY_META.targetDblIso;
  const predictedDblIso = V3_STUDY_META.predictedDblIso;
  const targetDblIso = $overrides[studyId] ?? originalTargetDblIso;
  const delayDays = diffDaysIso(predictedDblIso, targetDblIso);
  const probMeetingDbl = estimateProbMeetingDbl(
    V3_STUDY_META.probMeetingDbl,
    V3_STUDY_META.delayDays,
    delayDays
  );
  return {
    studyId,
    studyTitle: V3_STUDY_META.title,
    originalTargetDblIso,
    originalTargetDbl: V3_STUDY_META.targetDbl,
    targetDblIso,
    targetDbl: formatIsoToDisplayDate(targetDblIso),
    predictedDblIso,
    predictedDbl: V3_STUDY_META.predictedDbl,
    delayDays,
    probMeetingDbl,
    isCustom: targetDblIso !== originalTargetDblIso,
  };
});

/** Computes live Target DBL & delay days for any portfolio study row. */
export function resolvePortfolioStudyDbl(
  study: { id: string; title: string; targetDbl: string; predictedDbl: string; delayDays: number; probDelay: number },
  overrides: Record<string, string>
) {
  const originalTargetDblIso = parseDisplayDateToIso(study.targetDbl);
  const predictedDblIso = parseDisplayDateToIso(study.predictedDbl);
  const targetDblIso = overrides[study.id] ?? originalTargetDblIso;
  const delayDays = diffDaysIso(predictedDblIso, targetDblIso);
  const baseProbMeeting = Math.max(5, Math.min(95, 100 - study.probDelay));
  const probMeetingDbl = estimateProbMeetingDbl(baseProbMeeting, study.delayDays, delayDays);
  return {
    originalTargetDblIso,
    targetDblIso,
    targetDbl: formatIsoToDisplayDate(targetDblIso),
    predictedDblIso,
    predictedDbl: study.predictedDbl,
    delayDays,
    probMeetingDbl,
    isCustom: targetDblIso !== originalTargetDblIso,
  };
}

export interface TargetDblModalContext {
  studyId: string;
  studyTitle: string;
  originalTargetDblIso: string;
  currentTargetDblIso: string;
  predictedDblIso: string;
  baseProbPct: number;
  baseDelayDays: number;
}

export const targetDblModalState = writable<TargetDblModalContext | null>(null);

/** Controls whether Predicted DBL dates are expanded across views (collapsed by default). */
export const showPredictedDbl = writable<boolean>(false);

export function togglePredictedDbl(): void {
  showPredictedDbl.update((v) => !v);
}

export function openTargetDblModal(ctx?: Partial<TargetDblModalContext>): void {
  const active = get(activeStudyDbl);
  targetDblModalState.set({
    studyId: ctx?.studyId ?? active.studyId,
    studyTitle: ctx?.studyTitle ?? active.studyTitle,
    originalTargetDblIso: ctx?.originalTargetDblIso ?? active.originalTargetDblIso,
    currentTargetDblIso: ctx?.currentTargetDblIso ?? active.targetDblIso,
    predictedDblIso: ctx?.predictedDblIso ?? active.predictedDblIso,
    baseProbPct: ctx?.baseProbPct ?? V3_STUDY_META.probMeetingDbl,
    baseDelayDays: ctx?.baseDelayDays ?? V3_STUDY_META.delayDays,
  });
}

export function closeTargetDblModal(): void {
  targetDblModalState.set(null);
}
