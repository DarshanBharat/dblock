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
  nonCriticalPending: number;
}

/**
 * Per-domain critical-only (compulsory) readiness and critical vs non-critical pending counts.
 * Derived directly from each domain's critical pending subset vs total pending backlog.
 */
export const DOMAIN_CRITICAL_BREAKDOWN: Record<string, DomainCriticalBreakdown> = {
  edc: { criticalReadiness: 97, criticalPending: 12, nonCriticalPending: 144 },
  queries: { criticalReadiness: 93, criticalPending: 14, nonCriticalPending: 54 },
  external_data: { criticalReadiness: 78, criticalPending: 48, nonCriticalPending: 722 },
  safety: { criticalReadiness: 86, criticalPending: 6, nonCriticalPending: 38 },
  coding: { criticalReadiness: 96, criticalPending: 50, nonCriticalPending: 160 },
  pi_signatures: { criticalReadiness: 84, criticalPending: 42, nonCriticalPending: 144 },
  deviations: { criticalReadiness: 95, criticalPending: 6, nonCriticalPending: 24 },
  sdv: { criticalReadiness: 94, criticalPending: 22, nonCriticalPending: 498 },
};

export const STUDY_BASE_CRITICAL_READINESS = 84;
export const STUDY_BASE_ALL_PENDING_READINESS = 72;

export interface DomainReadinessDual {
  criticalReadiness: number;
  allPendingReadiness: number;
  criticalVariance: number;
  allPendingVariance: number;
  criticalPending: number;
  nonCriticalPending: number;
  nonCriticalDragPts: number;
}

export function getDomainReadinessDual(dom: DomainSpec): DomainReadinessDual {
  const meta = DOMAIN_CRITICAL_BREAKDOWN[dom.id];
  const allPendingReadiness = dom.readiness;
  const criticalReadiness = meta
    ? meta.criticalReadiness
    : Math.min(99, Math.round(allPendingReadiness + (100 - allPendingReadiness) * 0.45));
  return {
    criticalReadiness,
    allPendingReadiness,
    criticalVariance: criticalReadiness - dom.expected,
    allPendingVariance: allPendingReadiness - dom.expected,
    criticalPending: meta?.criticalPending ?? 0,
    nonCriticalPending: meta?.nonCriticalPending ?? 0,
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
