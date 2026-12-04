<script lang="ts">
  import {
    ArrowLeft,
    AlertTriangle,
    TrendingUp,
    TrendingDown,
    Info,
    CheckCircle2,
    ChevronRight,
    ChevronDown,
    FileText,
    SlidersHorizontal,
    RotateCcw,
    Calendar
  } from '@lucide/svelte';
  import {
    V3_STUDY_META,
    V3_OVERVIEW_TREND,
    V3_OVERVIEW_INSIGHTS,
    V3_DOMAINS,
    V3_COUNTRY_SUMMARY,
    V3_ACTIONS,
  } from '../data/v3Data';
  import {
    v3DomainWeights,
    resetV3Weights,
    applyV3WeightPreset,
    normalizeV3Weights,
  } from '../lib/v3Weights';
  import {
    activeStudyDbl,
    openTargetDblModal,
    formatDelayDays,
    showPredictedDbl,
    togglePredictedDbl,
  } from '../lib/targetDbl';
  import {
    readinessScope,
    setReadinessScope,
    computeStudyReadinessDual,
    getDomainReadinessDual,
  } from '../lib/readinessScope';
  import WorldMapWidgetV3 from './WorldMapWidgetV3.svelte';

  export let onSelectTab: (tab: string) => void;
  export let onSelectDomain: (domainId: string) => void;
  export let onSelectCountry: (country: string) => void = () => onSelectTab('sites_countries');
  export let onSelectSite: (siteId: string) => void = () => onSelectTab('sites_countries');

  // Readiness Weightage Configurator State (synced via v3DomainWeights store)
  let showWeightConfig = false;

  $: readinessMetrics = computeStudyReadinessDual(
    $v3DomainWeights,
    V3_DOMAINS,
    $readinessScope,
    V3_STUDY_META.overallReadiness
  );
  $: totalWeight = readinessMetrics.totalWeight;
  $: criticalReadiness = readinessMetrics.criticalComposite;
  $: allPendingReadiness = readinessMetrics.allPendingComposite;
  $: computedReadiness = readinessMetrics.activeComposite;
  $: computedGap = computedReadiness - V3_STUDY_META.expectedReadiness;
  $: isCustomWeights = readinessMetrics.isCustom;

  function openWeightConfigurator() {
    showWeightConfig = !showWeightConfig;
    if (showWeightConfig) {
      setTimeout(() => {
        document.getElementById('clinical-domain-readiness')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 40);
    }
  }

  // SVG chart geometry for Readiness Trend and Forecast
  const W = 580;
  const H = 152;
  const PAD_L = 34;
  const PAD_R = 14;
  const PAD_T = 14;
  const PAD_B = 28;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;

  const xPos = (idx: number) => PAD_L + (idx / (V3_OVERVIEW_TREND.length - 1)) * plotW;
  const yPos = (val: number) => PAD_T + ((100 - val) / 100) * plotH;

  function buildPolyline(key: 'actual' | 'expected' | 'forecast'): string {
    return V3_OVERVIEW_TREND.map((pt, i) => {
      const v = pt[key];
      return v !== null ? `${xPos(i)},${yPos(v)}` : null;
    })
      .filter(Boolean)
      .join(' ');
  }

  const actualLine = buildPolyline('actual');
  const expectedLine = buildPolyline('expected');
  const forecastLine = buildPolyline('forecast');

  function badgeClass(status: string): string {
    if (status === 'On track') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (status === 'High risk') return 'bg-rose-50 text-rose-700 border-rose-200';
    return 'bg-amber-50 text-amber-700 border-amber-200';
  }

  function dotColor(status: string): string {
    if (status === 'On track') return 'bg-emerald-500';
    if (status === 'High risk') return 'bg-rose-500';
    return 'bg-amber-500';
  }
</script>

<div class="space-y-2.5">
  <!-- Back & Top Study Banner -->
  <div class="bg-white rounded-xl border border-slate-200/80 shadow-xs px-3.5 py-2.5">
    <div class="flex flex-wrap items-start justify-between gap-2 pb-2 border-b border-slate-100">
      <div>
        <button
          type="button"
          on:click={() => onSelectTab('portfolio')}
          class="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-blue-600 mb-0.5 cursor-pointer"
        >
          <ArrowLeft size={12} /> Back to Portfolio
        </button>
        <div class="flex flex-wrap items-center gap-2">
          <h1 class="text-base font-bold text-slate-900 tracking-tight leading-tight">
            {V3_STUDY_META.protocol} <span class="text-slate-300 font-normal">|</span> Study Overview
          </h1>
          <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
            Medium Risk
          </span>
        </div>
        <p class="text-[11px] text-slate-500 mt-0.5">{V3_STUDY_META.title}</p>
      </div>
      <div class="flex flex-col items-end gap-1">
        <div class="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            on:click={openWeightConfigurator}
            class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer transition-colors {showWeightConfig || isCustomWeights ? 'border-blue-300 bg-blue-50 text-blue-700' : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'}"
          >
            <SlidersHorizontal size={12} />
            <span>{showWeightConfig ? 'Hide Weightage Config' : 'Configure Readiness Weights'}</span>
            {#if isCustomWeights}
              <span class="px-1.5 py-0.5 rounded bg-blue-600 text-white text-[9px] font-bold">Custom</span>
            {/if}
          </button>
          <button
            type="button"
            on:click={() => onSelectTab('actions_sim')}
            class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <FileText size={12} /> Generate Executive Report
          </button>
        </div>
        <span class="text-[10px] text-slate-400">Last refreshed: {V3_STUDY_META.lastRefreshed}</span>
      </div>
    </div>

    <!-- Protocol Metadata Strip -->
    <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 pt-2 text-[11px]">
      <div>
        <div class="text-[10px] text-slate-400">Therapeutic Area</div>
        <div class="font-semibold text-slate-800">{V3_STUDY_META.therapeuticArea}</div>
      </div>
      <div>
        <div class="text-[10px] text-slate-400">Phase</div>
        <div class="font-semibold text-slate-800">{V3_STUDY_META.phase}</div>
      </div>
      <div>
        <div class="text-[10px] text-slate-400">Regions</div>
        <div class="font-semibold text-slate-800">{V3_STUDY_META.regions}</div>
      </div>
      <div>
        <div class="text-[10px] text-slate-400">Enrolled Subjects</div>
        <div class="font-semibold text-slate-800">{V3_STUDY_META.enrolledSubjects}</div>
      </div>
      <div>
        <div class="text-[10px] text-slate-400">LSLV</div>
        <div class="font-semibold text-slate-800">{V3_STUDY_META.lslvDate}</div>
      </div>
      <div>
        <div class="text-[10px] text-slate-400">Target DBL</div>
        <button
          type="button"
          on:click={() => openTargetDblModal()}
          title="Click to adjust Target DBL / simulate delay (defaults to Forecasted DBL)"
          class="inline-flex flex-wrap items-center gap-1 font-semibold text-slate-800 hover:text-blue-600 cursor-pointer group text-left"
        >
          <span class="underline decoration-dotted decoration-slate-300 group-hover:decoration-blue-500 underline-offset-2">{$activeStudyDbl.targetDbl}</span>
          <span class="px-1.5 py-0.5 rounded text-[9px] font-bold {$activeStudyDbl.delayDays > 0 ? 'bg-rose-50 text-rose-600 border border-rose-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}">
            {formatDelayDays($activeStudyDbl.delayDays)}
          </span>
        </button>
      </div>
      <div>
        <div class="text-[10px] text-slate-400">Forecasted DBL Date (P80)</div>
        {#if $showPredictedDbl}
          <button
            type="button"
            on:click={togglePredictedDbl}
            title="Click to collapse Forecasted DBL Date"
            class="inline-flex items-center gap-1 font-bold cursor-pointer {$activeStudyDbl.delayDays > 0 ? 'text-rose-600' : 'text-emerald-600'}"
          >
            <span>{$activeStudyDbl.predictedDbl} ({$activeStudyDbl.delayDays > 0 ? `+${$activeStudyDbl.delayDays}d` : `${$activeStudyDbl.delayDays}d`})</span>
            <ChevronDown size={11} class="text-slate-400" />
          </button>
        {:else}
          <button
            type="button"
            on:click={togglePredictedDbl}
            title="Click to expand Forecasted DBL Date"
            class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200/80 text-[10px] font-semibold text-slate-600 cursor-pointer transition-colors"
          >
            <span>Show Forecasted</span>
            <ChevronRight size={10} />
          </button>
        {/if}
      </div>
      <div>
        <div class="text-[10px] text-slate-400">Prob. of Meeting DBL</div>
        <div class="font-bold {$activeStudyDbl.probMeetingDbl >= 70 ? 'text-emerald-600' : $activeStudyDbl.probMeetingDbl >= 45 ? 'text-amber-600' : 'text-rose-600'}">{$activeStudyDbl.probMeetingDbl}%</div>
      </div>
    </div>
  </div>

  <!-- 5 Executive KPI Cards with Drill-Down Buttons -->
  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
    <!-- Card 1: Overall Study Readiness -->
    <div class="bg-white rounded-xl border border-slate-200/80 p-2.5 shadow-xs flex flex-col justify-between">
      <div>
        <div class="flex items-center justify-between gap-1">
          <div class="text-[11px] font-medium text-slate-500">Overall Study Readiness</div>
          <div class="flex items-center gap-1">
            {#if isCustomWeights}
              <span class="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[9px] font-bold">Wt</span>
            {/if}
            <div class="inline-flex rounded-md bg-slate-100 p-0.5 text-[9px] font-bold">
              <button
                type="button"
                on:click={() => setReadinessScope('critical_only')}
                title="Only critical pending work is compulsory and counted"
                class="px-1.5 py-0.5 rounded cursor-pointer transition-colors {$readinessScope === 'critical_only' ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-500 hover:text-slate-800'}"
              >
                Critical
              </button>
              <button
                type="button"
                on:click={() => setReadinessScope('all_pending')}
                title="Count all pending work including non-critical items"
                class="px-1.5 py-0.5 rounded cursor-pointer transition-colors {$readinessScope === 'all_pending' ? 'bg-slate-800 text-white shadow-2xs' : 'text-slate-500 hover:text-slate-800'}"
              >
                All
              </button>
            </div>
          </div>
        </div>
        <div class="mt-0.5 flex items-baseline gap-2">
          <span class="text-2xl font-bold text-slate-900">{computedReadiness}%</span>
          <div class="text-[10px] leading-tight">
            <div class="font-semibold {computedGap >= 0 ? 'text-emerald-600' : 'text-rose-600'}">
              {computedGap >= 0 ? `+${computedGap}` : computedGap}% vs exp
            </div>
            <div class="text-slate-400">
              {$readinessScope === 'critical_only' ? 'Compulsory only' : 'Incl. non-critical'}
            </div>
          </div>
        </div>
        <div class="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
          <div class="h-full rounded-full transition-all {computedReadiness >= 80 ? 'bg-emerald-500' : 'bg-amber-500'}" style="width: {computedReadiness}%"></div>
        </div>
        <div class="mt-1.5 flex items-center justify-between gap-1 text-[10px] bg-slate-50 rounded-md px-1.5 py-1 border border-slate-100">
          <span class="{$readinessScope === 'critical_only' ? 'font-bold text-blue-700' : 'text-slate-500'}">
            Critical: <strong>{criticalReadiness}%</strong>
          </span>
          <span class="text-slate-300">|</span>
          <span class="{$readinessScope === 'all_pending' ? 'font-bold text-slate-900' : 'text-slate-500'}">
            All pending: <strong>{allPendingReadiness}%</strong>
          </span>
        </div>
      </div>
      <div class="mt-2 pt-1.5 border-t border-slate-100 flex items-center justify-between gap-2">
        <button
          type="button"
          on:click={openWeightConfigurator}
          class="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-blue-600 cursor-pointer"
        >
          <SlidersHorizontal size={11} /> Weights
        </button>
        <button
          type="button"
          on:click={() => onSelectTab('clinical_domains')}
          class="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
        >
          Drill into Domains <ChevronRight size={11} />
        </button>
      </div>
    </div>

    <!-- Card 2: Target DBL & Collapsible Forecasted DBL Date -->
    <div class="bg-white rounded-xl border border-slate-200/80 p-2.5 shadow-xs flex flex-col justify-between">
      <div>
        <div class="text-[11px] font-medium text-slate-500">Target DBL Date</div>
        <button
          type="button"
          on:click={() => openTargetDblModal()}
          title="Click to adjust Target DBL / simulate delay (defaults to Forecasted DBL Date)"
          class="mt-0.5 flex flex-wrap items-baseline gap-2 text-left cursor-pointer group"
        >
          <span class="text-xl font-bold text-slate-900 group-hover:text-blue-700 underline decoration-dotted decoration-slate-300 group-hover:decoration-blue-500 underline-offset-4">{$activeStudyDbl.targetDbl}</span>
          <span class="text-[11px] font-bold {$activeStudyDbl.delayDays > 0 ? 'text-rose-600' : 'text-emerald-600'}">
            {formatDelayDays($activeStudyDbl.delayDays, true)}
          </span>
        </button>

        <div class="mt-1.5">
          <button
            type="button"
            on:click={togglePredictedDbl}
            class="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 hover:text-blue-700 cursor-pointer"
          >
            {#if $showPredictedDbl}
              <ChevronDown size={11} />
              <span>Hide Forecasted DBL Date (P80)</span>
            {:else}
              <ChevronRight size={11} />
              <span>Show Forecasted DBL Date (P80)</span>
            {/if}
          </button>
          {#if $showPredictedDbl}
            <div class="mt-1 rounded-md bg-slate-50 border border-slate-100 px-2 py-1 text-[10px]">
              <div class="font-bold {$activeStudyDbl.delayDays > 0 ? 'text-rose-600' : 'text-emerald-600'}">
                Forecasted: {$activeStudyDbl.predictedDbl}
              </div>
              <div class="text-slate-500">
                Confidence: <span class="font-semibold text-slate-700">{V3_STUDY_META.confidence}</span> · P50: 19 Dec · P90: 23 Dec
              </div>
            </div>
          {/if}
        </div>
      </div>
      <div class="mt-2 pt-1.5 border-t border-slate-100">
        <button
          type="button"
          on:click={() => openTargetDblModal()}
          class="w-full inline-flex items-center justify-between text-[11px] font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
        >
          <span class="inline-flex items-center gap-1"><Calendar size={11} /> Adjust / Simulate DBL</span>
          <ChevronRight size={11} />
        </button>
      </div>
    </div>

    <!-- Card 3: Probability of Meeting DBL -->
    <div class="bg-white rounded-xl border border-slate-200/80 p-2.5 shadow-xs flex flex-col justify-between">
      <div>
        <div class="text-[11px] font-medium text-slate-500">Probability of Meeting DBL</div>
        <div class="mt-0.5 flex items-baseline gap-2">
          <span class="text-2xl font-bold text-slate-900">{$activeStudyDbl.probMeetingDbl}%</span>
        </div>
        <div class="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
          <div class="h-full rounded-full transition-all {$activeStudyDbl.probMeetingDbl >= 70 ? 'bg-emerald-500' : $activeStudyDbl.probMeetingDbl >= 45 ? 'bg-amber-500' : 'bg-rose-500'}" style="width: {$activeStudyDbl.probMeetingDbl}%"></div>
        </div>
        <div class="mt-1 text-[10px] text-slate-500">
          Velocity: {V3_STUDY_META.currentVelocity} (req {V3_STUDY_META.requiredVelocity})
        </div>
      </div>
      <div class="mt-2 pt-1.5 border-t border-slate-100">
        <button
          type="button"
          on:click={() => onSelectTab('actions_sim')}
          class="w-full inline-flex items-center justify-between text-[11px] font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
        >
          <span>View Forecast &amp; Drivers</span>
          <ChevronRight size={11} />
        </button>
      </div>
    </div>

    <!-- Card 4: Hard-Gate Blockers -->
    <div class="bg-white rounded-xl border border-slate-200/80 p-2.5 shadow-xs flex flex-col justify-between">
      <div>
        <div class="text-[11px] font-medium text-slate-500">Hard-Gate Blockers</div>
        <div class="mt-0.5 flex items-baseline gap-2">
          <span class="text-2xl font-bold text-slate-900">{V3_STUDY_META.hardGateBlockers}</span>
          <span class="text-[11px] font-semibold text-rose-600">+2 vs last week</span>
        </div>
        <div class="mt-2 text-[10px] text-slate-500">
          2 SAEs · 2 Labs · 3 Queries · 1 PI Signature
        </div>
      </div>
      <div class="mt-2 pt-1.5 border-t border-slate-100">
        <button
          type="button"
          on:click={() => onSelectDomain('external_data')}
          class="w-full inline-flex items-center justify-between text-[11px] font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
        >
          <span>Inspect Critical Blockers</span>
          <ChevronRight size={11} />
        </button>
      </div>
    </div>

    <!-- Card 5: High-Risk Sites -->
    <div class="bg-white rounded-xl border border-slate-200/80 p-2.5 shadow-xs flex flex-col justify-between">
      <div>
        <div class="text-[11px] font-medium text-slate-500">High-Risk Sites</div>
        <div class="mt-0.5 flex items-baseline gap-1.5">
          <span class="text-2xl font-bold text-slate-900">{V3_STUDY_META.highRiskSites}</span>
          <span class="text-base text-slate-400 font-semibold">/ {V3_STUDY_META.totalSites}</span>
        </div>
        <div class="mt-2 text-[10px] text-slate-500">
          Site 104 (🇺🇸 US), Site 317 (🇩🇪 DE), Site 405 (🇰🇷 KR)
        </div>
      </div>
      <div class="mt-2 pt-1.5 border-t border-slate-100">
        <button
          type="button"
          on:click={() => onSelectTab('sites_countries')}
          class="w-full inline-flex items-center justify-between text-[11px] font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
        >
          <span>Drill into High-Risk Sites</span>
          <ChevronRight size={11} />
        </button>
      </div>
    </div>
  </div>

  <!-- Row 2: Readiness by Clinical Domain + Key Insights -->
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
    <div id="clinical-domain-readiness" class="lg:col-span-7 bg-white rounded-xl border border-slate-200/80 p-3 shadow-xs space-y-2">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="text-xs font-bold text-slate-900">Readiness by Clinical Domain</h2>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
              Critical (Compulsory): {criticalReadiness}%
            </span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
              All Pending: {allPendingReadiness}%
            </span>
          </div>
          <p class="text-[10px] text-slate-400">Critical pending work is compulsory for lock; All Pending includes non-critical backlog</p>
        </div>
        <button
          type="button"
          on:click={() => (showWeightConfig = !showWeightConfig)}
          class="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors {showWeightConfig ? 'border-blue-300 bg-blue-50 text-blue-700' : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'}"
        >
          <SlidersHorizontal size={11} />
          <span>{showWeightConfig ? 'Done Configuring' : 'Configure Weights'}</span>
        </button>
      </div>

      {#if showWeightConfig}
        <div class="rounded-lg border border-blue-200/80 bg-blue-50/40 p-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="font-semibold text-slate-600 mr-1">Presets:</span>
            <button
              type="button"
              on:click={() => applyV3WeightPreset('balanced')}
              class="px-2 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-700 cursor-pointer"
            >
              Equal (12.5%)
            </button>
            <button
              type="button"
              on:click={() => applyV3WeightPreset('safety_ext')}
              class="px-2 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-700 cursor-pointer"
            >
              Safety &amp; External
            </button>
            <button
              type="button"
              on:click={() => applyV3WeightPreset('edc_query')}
              class="px-2 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-700 cursor-pointer"
            >
              EDC &amp; Query
            </button>
          </div>
          <div class="flex items-center gap-1.5">
            {#if totalWeight !== 100}
              <button
                type="button"
                on:click={() => normalizeV3Weights($v3DomainWeights, V3_DOMAINS)}
                class="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-700 text-white font-semibold cursor-pointer"
              >
                Normalize 100%
              </button>
            {/if}
            <button
              type="button"
              on:click={resetV3Weights}
              class="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-200 bg-white text-slate-600 hover:text-slate-900 font-semibold cursor-pointer"
            >
              <RotateCcw size={10} /> Reset
            </button>
          </div>
        </div>
      {/if}

      <div class="overflow-x-auto">
        <table class="w-full text-xs">
          <thead>
            <tr class="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
              <th class="pb-1.5 font-semibold">Domain</th>
              <th class="pb-1.5 font-semibold text-right text-blue-600">Critical (Compulsory)</th>
              <th class="pb-1.5 font-semibold text-right">All Pending</th>
              <th class="pb-1.5 font-semibold text-right">Var</th>
              <th class="pb-1.5 font-semibold text-right {showWeightConfig ? 'min-w-[125px]' : ''}">Weight</th>
              <th class="pb-1.5 font-semibold text-right">Status</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            {#each V3_DOMAINS as dom}
              {@const w = $v3DomainWeights[dom.id] ?? 0}
              {@const dual = getDomainReadinessDual(dom)}
              {@const activeVar = $readinessScope === 'critical_only' ? dual.criticalVariance : dual.allPendingVariance}
              <tr
                class="hover:bg-blue-50/50 transition-colors cursor-pointer"
                on:click={() => onSelectDomain(dom.id)}
              >
                <td class="py-1.5 font-medium text-slate-800">{dom.name}</td>
                <td class="py-1.5 text-right">
                  <div class="inline-flex items-center gap-1.5">
                    <div class="w-12 h-1.5 rounded-full bg-slate-100 overflow-hidden hidden sm:block">
                      <div
                        class="h-full rounded-full {dual.criticalReadiness >= 90 ? 'bg-emerald-500' : dual.criticalReadiness >= 80 ? 'bg-amber-500' : 'bg-rose-500'}"
                        style="width: {dual.criticalReadiness}%"
                      ></div>
                    </div>
                    <span class="font-bold {$readinessScope === 'critical_only' ? 'text-blue-700' : 'text-slate-700'}">{dual.criticalReadiness}%</span>
                  </div>
                </td>
                <td class="py-1.5 text-right">
                  <span class="font-semibold {$readinessScope === 'all_pending' ? 'text-slate-900 font-bold' : 'text-slate-500'}">{dual.allPendingReadiness}%</span>
                </td>
                <td class="py-1.5 text-right font-semibold {activeVar <= -10 ? 'text-rose-600' : activeVar < 0 ? 'text-amber-600' : 'text-emerald-600'}">
                  {activeVar > 0 ? `+${activeVar}` : activeVar}%
                </td>
                <td class="py-1.5 text-right" on:click|stopPropagation>
                  {#if showWeightConfig}
                    <div class="flex items-center justify-end gap-1.5">
                      <input
                        type="range"
                        min="0"
                        max="50"
                        step="0.5"
                        bind:value={$v3DomainWeights[dom.id]}
                        class="w-16 accent-blue-600 cursor-pointer"
                        aria-label="{dom.name} weightage"
                      />
                      <span class="font-mono font-bold text-blue-700 w-9 text-right">{w}%</span>
                    </div>
                  {:else}
                    <span class="font-mono font-semibold text-slate-600">{w}%</span>
                  {/if}
                </td>
                <td class="py-1.5 text-right">
                  <span class="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full border {badgeClass(dom.status)}">
                    <span class="w-1.5 h-1.5 rounded-full {dotColor(dom.status)}"></span>
                    {dom.status}
                  </span>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>

    <div class="lg:col-span-5 bg-white rounded-xl border border-slate-200/80 p-3 shadow-xs flex flex-col justify-between">
      <div>
        <div class="flex items-center justify-between mb-2 pb-1.5 border-b border-slate-100">
          <h2 class="text-xs font-bold text-slate-900">Key Insights</h2>
          <button
            type="button"
            on:click={() => onSelectTab('actions_sim')}
            class="text-[11px] font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-0.5 cursor-pointer"
          >
            View All Insights <ChevronRight size={12} />
          </button>
        </div>
        <div class="space-y-2">
          {#each V3_OVERVIEW_INSIGHTS as ins}
            <div class="flex items-start gap-2 text-xs">
              {#if ins.type === 'critical'}
                <span class="w-4 h-4 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 mt-0.5"><AlertTriangle size={10} /></span>
              {:else if ins.type === 'warning'}
                <span class="w-4 h-4 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center shrink-0 mt-0.5"><TrendingDown size={10} /></span>
              {:else if ins.type === 'info'}
                <span class="w-4 h-4 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center shrink-0 mt-0.5"><Info size={10} /></span>
              {:else}
                <span class="w-4 h-4 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5"><CheckCircle2 size={10} /></span>
              {/if}
              <div class="leading-snug">
                <div class="text-[11px] font-semibold text-slate-800">{ins.title}</div>
                <div class="text-slate-500 text-[10px] mt-0.5">{ins.detail}</div>
              </div>
            </div>
          {/each}
        </div>
      </div>
    </div>
  </div>

  <!-- Row 3: Readiness Trend & Forecast + Top Risks and Next Best Actions -->
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
    <div class="lg:col-span-6 bg-white rounded-xl border border-slate-200/80 p-3 shadow-xs">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-1.5">
        <h2 class="text-xs font-bold text-slate-900">Readiness Trend and Forecast</h2>
        <div class="flex items-center gap-3 text-[10px] text-slate-600">
          <span class="inline-flex items-center gap-1"><span class="w-2.5 h-0.5 bg-blue-600 inline-block"></span> Actual</span>
          <span class="inline-flex items-center gap-1"><span class="w-3 h-0.5 border-t-2 border-dashed border-slate-400 inline-block"></span> Expected</span>
          <span class="inline-flex items-center gap-1"><span class="w-3 h-0.5 border-t-2 border-dashed border-emerald-500 inline-block"></span> Forecast (P80)</span>
        </div>
      </div>

      <svg viewBox="0 0 {W} {H}" class="w-full h-auto overflow-visible" aria-label="Readiness Trend and Forecast">
        {#each [0, 20, 40, 60, 80, 100] as tick}
          <line x1={PAD_L} y1={yPos(tick)} x2={W - PAD_R} y2={yPos(tick)} stroke="#e2e8f0" stroke-width="1" />
          <text x={PAD_L - 6} y={yPos(tick) + 3} text-anchor="end" font-size="8.5" fill="#94a3b8">{tick}%</text>
        {/each}

        <!-- Today marker -->
        <line x1={xPos(2)} y1={PAD_T} x2={xPos(2)} y2={H - PAD_B} stroke="#cbd5e1" stroke-dasharray="3 3" />
        <text x={xPos(2)} y={PAD_T - 4} text-anchor="middle" font-size="8" fill="#64748b" font-weight="600">Today · 31 Oct</text>

        <polyline fill="none" stroke="#94a3b8" stroke-width="1.8" stroke-dasharray="4 4" points={expectedLine} />
        <polyline fill="none" stroke="#10b981" stroke-width="1.8" stroke-dasharray="4 3" points={forecastLine} />
        <polyline fill="none" stroke="#2563eb" stroke-width="2.2" points={actualLine} />

        {#each V3_OVERVIEW_TREND as pt, i}
          {#if pt.actual !== null}
            <circle cx={xPos(i)} cy={yPos(pt.actual)} r="3.2" fill="#2563eb" stroke="#fff" stroke-width="1.2" />
            <text x={xPos(i)} y={yPos(pt.actual) - 6} text-anchor="middle" font-size="8.5" font-weight="700" fill="#1e293b">{pt.actual}%</text>
          {/if}
          {#if pt.forecast !== null && pt.actual === null}
            <circle cx={xPos(i)} cy={yPos(pt.forecast)} r="2.8" fill="#10b981" stroke="#fff" stroke-width="1.2" />
            <text x={xPos(i)} y={yPos(pt.forecast) - 5} text-anchor="middle" font-size="8" font-weight="600" fill="#047857">{pt.forecast}%</text>
          {/if}
          {#each pt.label.split('\n') as line, lineIdx}
            <text x={xPos(i)} y={H - PAD_B + 11 + lineIdx * 9} text-anchor="middle" font-size="8" fill="#64748b">{line}</text>
          {/each}
        {/each}
      </svg>
    </div>

    <div class="lg:col-span-6 bg-white rounded-xl border border-slate-200/80 p-3 shadow-xs">
      <div class="flex items-center justify-between mb-2">
        <h2 class="text-xs font-bold text-slate-900">Top Risks and Next Best Actions</h2>
        <button
          type="button"
          on:click={() => onSelectTab('actions_sim')}
          class="text-[11px] font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-0.5 cursor-pointer"
        >
          View All Actions <ChevronRight size={12} />
        </button>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-xs">
          <thead>
            <tr class="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
              <th class="pb-1.5 font-semibold">Risk / Issue</th>
              <th class="pb-1.5 font-semibold">Impact on DBL</th>
              <th class="pb-1.5 font-semibold">Owner</th>
              <th class="pb-1.5 font-semibold">Target Date</th>
              <th class="pb-1.5 font-semibold">Status</th>
              <th class="pb-1.5 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            {#each V3_ACTIONS.slice(0, 6) as act}
              <tr class="hover:bg-slate-50/70">
                <td class="py-1.5 font-medium text-slate-800">{act.title}</td>
                <td class="py-1.5 font-semibold text-rose-600 whitespace-nowrap">+{Math.abs(act.estDblImpactDays)} days</td>
                <td class="py-1.5 text-slate-600">{act.owner}</td>
                <td class="py-1.5 text-slate-600 whitespace-nowrap">{act.dueDate}</td>
                <td class="py-1.5">
                  <span class="px-1.5 py-0.5 rounded-md text-[10px] font-medium {act.status === 'In Progress' ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700'}">
                    {act.status}
                  </span>
                </td>
                <td class="py-1.5 text-right">
                  <button
                    type="button"
                    on:click={() => onSelectTab('actions_sim')}
                    class="text-blue-600 hover:text-blue-800 font-semibold cursor-pointer"
                  >
                    {act.actionLabel}
                  </button>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
  </div>

  <!-- Row 4: Countries and Sites (Map on the Left + Table on the Right) -->
  <div class="bg-white rounded-xl border border-slate-200/80 p-3 shadow-xs space-y-2">
    <div class="flex items-center justify-between">
      <div>
        <h2 class="text-xs font-bold text-slate-900">Countries and Sites</h2>
        <p class="text-[10px] text-slate-400">Interactive global site readiness map alongside country-level DBL impact</p>
      </div>
      <button
        type="button"
        on:click={() => onSelectTab('sites_countries')}
        class="text-[11px] font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-0.5 cursor-pointer"
      >
        View All 18 Sites <ChevronRight size={12} />
      </button>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-stretch">
      <!-- Map on the Left -->
      <div class="lg:col-span-6 min-h-[220px]">
        <WorldMapWidgetV3 {onSelectCountry} {onSelectSite} />
      </div>

      <!-- Table on the Right -->
      <div class="lg:col-span-6 overflow-x-auto flex flex-col justify-center">
        <table class="w-full text-xs">
          <thead>
            <tr class="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
              <th class="pb-1.5 font-semibold">Country</th>
              <th class="pb-1.5 font-semibold text-right">Sites</th>
              <th class="pb-1.5 font-semibold text-right">Readiness</th>
              <th class="pb-1.5 font-semibold text-right">High-Risk Sites</th>
              <th class="pb-1.5 font-semibold text-right">DBL Impact</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            {#each V3_COUNTRY_SUMMARY as c}
              <tr class="hover:bg-blue-50/40 cursor-pointer" on:click={() => onSelectCountry(c.country)}>
                <td class="py-1.5 font-medium text-slate-800">{c.flag} {c.country}</td>
                <td class="py-1.5 text-right text-slate-600">{c.sites}</td>
                <td class="py-1.5 text-right font-bold {c.readiness < 70 ? 'text-rose-600' : c.readiness < 80 ? 'text-amber-600' : 'text-emerald-600'}">
                  {c.readiness}%
                </td>
                <td class="py-1.5 text-right">
                  <span class="font-semibold {c.highRiskSites > 0 ? 'text-rose-600' : 'text-slate-500'}">{c.highRiskSites}</span>
                </td>
                <td class="py-1.5 text-right font-semibold {c.forecastDays > 0 ? 'text-rose-600' : 'text-slate-500'}">
                  {c.forecastDays > 0 ? `+${c.forecastDays}d` : '0d'}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
  </div>
</div>
