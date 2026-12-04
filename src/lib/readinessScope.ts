import { writable } from 'svelte/store';
import type { DomainSpec, V3PortfolioStudy, V3SiteSpec } from '../data/v3Data';
import { DEFAULT_V3_WEIGHTS } from './v3Weights';

export type ReadinessScope = 'critical_only' | 'all_pending';

const STORAGE_KEY = 'dblock_readiness_scope_v1';

function loadScope(): ReadinessScope {
  if (typeof window === 'undefined') return 'critical_only';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'critical_only' || saved === 'all_pending') return saved;
  } catch {
    // ignore storage errors
  }
  return 'critical_only';
}

/**
 * Global readiness scope store.
 * Defaults to 'critical_only' so only critical pending work is treated as compulsory
 * and counted for the primary readiness score, while all-pending readiness (including
 * non-critical items) is always computed and surfaced alongside it.
 */
export const readinessScope = writable<ReadinessScope>(loadScope());

readinessScope.subscribe((val) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, val);
  } catch {
    // ignore storage errors
  }
});

export function setReadinessScope(scope: ReadinessScope): void {
  readinessScope.set(scope);
}

export interface DomainCriticalBreakdown {
  criticalReadiness: number;
  criticalPending: number;
  criticalTotal: number;
  nonCriticalPending: number;
  allTotal: number;
}

/**
 * Per-domain critical-only (compulsory) and all-pending totals where:
 *   (criticalTotal - criticalPending) / criticalTotal === criticalReadiness%
 *   (allTotal - (criticalPending + nonCriticalPending)) / allTotal === allPendingReadiness%
 */
export const DOMAIN_CRITICAL_BREAKDOWN: Record<string, DomainCriticalBreakdown> = {
  edc: { criticalReadiness: 97, criticalPending: 12, criticalTotal: 400, nonCriticalPending: 144, allTotal: 1950 },
  queries: { criticalReadiness: 93, criticalPending: 14, criticalTotal: 200, nonCriticalPending: 54, allTotal: 453 },
  external_data: { criticalReadiness: 78, criticalPending: 48, criticalTotal: 218, nonCriticalPending: 722, allTotal: 2200 },
  safety: { criticalReadiness: 86, criticalPending: 6, criticalTotal: 43, nonCriticalPending: 38, allTotal: 220 },
  coding: { criticalReadiness: 96, criticalPending: 50, criticalTotal: 1250, nonCriticalPending: 160, allTotal: 2100 },
  pi_signatures: { criticalReadiness: 84, criticalPending: 42, criticalTotal: 263, nonCriticalPending: 144, allTotal: 744 },
  deviations: { criticalReadiness: 95, criticalPending: 6, criticalTotal: 120, nonCriticalPending: 24, allTotal: 250 },
  sdv: { criticalReadiness: 94, criticalPending: 22, criticalTotal: 367, nonCriticalPending: 498, allTotal: 4000 },
};

export const STUDY_BASE_CRITICAL_READINESS = 84;
export const STUDY_BASE_ALL_PENDING_READINESS = 72;

export interface DomainReadinessDual {
  criticalReadiness: number;
  allPendingReadiness: number;
  criticalVariance: number;
  allPendingVariance: number;
  criticalPending: number;
  criticalTotal: number;
  nonCriticalPending: number;
  allTotal: number;
  nonCriticalDragPts: number;
}

export function getDomainReadinessDual(dom: DomainSpec): DomainReadinessDual {
  const meta = DOMAIN_CRITICAL_BREAKDOWN[dom.id];
  const allPendingReadiness = dom.readiness;
  const criticalReadiness = meta
    ? meta.criticalReadiness
    : Math.min(99, Math.round(allPendingReadiness + (100 - allPendingReadiness) * 0.45));
  const criticalPending = meta?.criticalPending ?? 0;
  const criticalTotal =
    meta?.criticalTotal ??
    Math.max(criticalPending, Math.round(criticalPending / Math.max(0.01, (100 - criticalReadiness) / 100)));
  const nonCriticalPending = meta?.nonCriticalPending ?? 0;
  const allPending = criticalPending + nonCriticalPending;
  const allTotal =
    meta?.allTotal ??
    Math.max(allPending, Math.round(allPending / Math.max(0.01, (100 - allPendingReadiness) / 100)));

  return {
    criticalReadiness,
    allPendingReadiness,
    criticalVariance: criticalReadiness - dom.expected,
    allPendingVariance: allPendingReadiness - dom.expected,
    criticalPending,
    criticalTotal,
    nonCriticalPending,
    allTotal,
    nonCriticalDragPts: Math.max(0, criticalReadiness - allPendingReadiness),
  };
}

export interface StudyReadinessDual {
  criticalComposite: number;
  allPendingComposite: number;
  activeComposite: number;
  secondaryComposite: number;
  nonCriticalDragPts: number;
  totalWeight: number;
  isCustom: boolean;
}

/**
 * Computes both Critical-Only (Compulsory) and All-Pending (incl. Non-Critical)
 * weighted composite readiness scores for the study.
 */
export function computeStudyReadinessDual(
  weights: Record<string, number>,
  domains: DomainSpec[],
  scope: ReadinessScope,
  baseAllPendingOverall = STUDY_BASE_ALL_PENDING_READINESS,
  baseCriticalOverall = STUDY_BASE_CRITICAL_READINESS
): StudyReadinessDual {
  const totalWeight = domains.reduce((sum, d) => sum + (weights[d.id] ?? 0), 0);

  const weightedAll =
    totalWeight > 0
      ? domains.reduce((sum, d) => sum + d.readiness * (weights[d.id] ?? 0), 0) / totalWeight
      : baseAllPendingOverall;
  const defaultAll =
    domains.reduce((sum, d) => sum + d.readiness * (DEFAULT_V3_WEIGHTS[d.id] ?? 0), 0) / 100;

  const weightedCrit =
    totalWeight > 0
      ? domains.reduce((sum, d) => sum + getDomainReadinessDual(d).criticalReadiness * (weights[d.id] ?? 0), 0) / totalWeight
      : baseCriticalOverall;
  const defaultCrit =
    domains.reduce((sum, d) => sum + getDomainReadinessDual(d).criticalReadiness * (DEFAULT_V3_WEIGHTS[d.id] ?? 0), 0) / 100;

  const allPendingComposite = Math.max(
    0,
    Math.min(100, Math.round(baseAllPendingOverall + (weightedAll - defaultAll)))
  );
  const criticalComposite = Math.max(
    allPendingComposite,
    Math.min(100, Math.round(baseCriticalOverall + (weightedCrit - defaultCrit)))
  );
  const isCustom = domains.some((d) => (weights[d.id] ?? 0) !== (DEFAULT_V3_WEIGHTS[d.id] ?? 0));

  return {
    criticalComposite,
    allPendingComposite,
    activeComposite: scope === 'critical_only' ? criticalComposite : allPendingComposite,
    secondaryComposite: scope === 'critical_only' ? allPendingComposite : criticalComposite,
    nonCriticalDragPts: Math.max(0, criticalComposite - allPendingComposite),
    totalWeight,
    isCustom,
  };
}

/** Computes Critical-Only (Compulsory) readiness for a portfolio study alongside its All-Pending readiness. */
export function getPortfolioStudyCriticalReadiness(study: Pick<V3PortfolioStudy, 'id' | 'readiness' | 'hardGates'>): number {
  if (study.id === 'CA-209-301') return STUDY_BASE_CRITICAL_READINESS;
  if (study.hardGates === 0) {
    return Math.min(99, Math.max(study.readiness + 5, 97));
  }
  const gap = 100 - study.readiness;
  const criticalShare = Math.min(0.68, 0.35 + study.hardGates * 0.03);
  return Math.min(99, Math.max(study.readiness, Math.round(100 - gap * criticalShare)));
}

/** Computes Critical-Only (Compulsory) readiness for a site alongside its All-Pending readiness. */
export function getSiteCriticalReadiness(site: Pick<V3SiteSpec, 'readiness' | 'criticalSubjects' | 'hardGateBlockers'>): number {
  if (site.criticalSubjects === 0 && site.hardGateBlockers === 0) {
    return Math.min(99, Math.max(site.readiness + 5, 97));
  }
  const gap = 100 - site.readiness;
  const criticalShare = Math.min(0.7, 0.38 + site.hardGateBlockers * 0.08);
  return Math.min(99, Math.max(site.readiness, Math.round(100 - gap * criticalShare)));
}
