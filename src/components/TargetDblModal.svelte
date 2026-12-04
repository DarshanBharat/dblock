<script lang="ts">
  import { Calendar, Clock, RotateCcw, Sliders, X, Check, Sparkles, Minus, Plus } from '@lucide/svelte';
  import {
    targetDblModalState,
    closeTargetDblModal,
    setStudyTargetDbl,
    resetStudyTargetDbl,
    formatIsoToDisplayDate,
    diffDaysIso,
    addDaysToIso,
    formatDelayDays,
    estimateProbMeetingDbl,
    type TargetDblModalContext,
  } from '../lib/targetDbl';

  export let onOpenSimulations: () => void = () => {};

  let draftTargetIso = '';
  let lastOpenedKey = '';

  // Whenever the modal opens for a study, default the date input to the Predicted DBL date
  $: if ($targetDblModalState) {
    const openKey = `${$targetDblModalState.studyId}:${$targetDblModalState.predictedDblIso}:${$targetDblModalState.currentTargetDblIso}`;
    if (openKey !== lastOpenedKey) {
      lastOpenedKey = openKey;
      draftTargetIso = $targetDblModalState.predictedDblIso;
    }
  } else {
    lastOpenedKey = '';
  }

  $: ctx = $targetDblModalState as TargetDblModalContext | null;
  $: currentDelayDays = ctx ? diffDaysIso(ctx.predictedDblIso, ctx.currentTargetDblIso) : 0;
  $: originalDelayDays = ctx ? diffDaysIso(ctx.predictedDblIso, ctx.originalTargetDblIso) : 0;
  $: draftDelayDays = ctx && draftTargetIso ? diffDaysIso(ctx.predictedDblIso, draftTargetIso) : 0;
  $: currentProbPct = ctx
    ? estimateProbMeetingDbl(ctx.baseProbPct, ctx.baseDelayDays, currentDelayDays)
    : 0;
  $: draftProbPct = ctx
    ? estimateProbMeetingDbl(ctx.baseProbPct, ctx.baseDelayDays, draftDelayDays)
    : 0;
  $: isDefaultPredicted = Boolean(ctx && draftTargetIso === ctx.predictedDblIso);
  $: isCustomized = Boolean(ctx && ctx.currentTargetDblIso !== ctx.originalTargetDblIso);

  function handleDelayInput(e: Event) {
    if (!ctx) return;
    const raw = (e.currentTarget as HTMLInputElement).value;
    const parsed = Math.round(Number(raw));
    if (Number.isNaN(parsed)) return;
    const clamped = Math.max(-60, Math.min(60, parsed));
    draftTargetIso = addDaysToIso(ctx.predictedDblIso, -clamped);
  }

  function nudgeDate(days: number) {
    if (!draftTargetIso) return;
    draftTargetIso = addDaysToIso(draftTargetIso, days);
  }

  function handleApply() {
    if (!ctx || !draftTargetIso) return;
    setStudyTargetDbl(ctx.studyId, draftTargetIso, ctx.originalTargetDblIso);
    closeTargetDblModal();
  }

  function handleReset() {
    if (!ctx) return;
    resetStudyTargetDbl(ctx.studyId);
    closeTargetDblModal();
  }

  function handleOpenSimulations() {
    closeTargetDblModal();
    onOpenSimulations();
  }

  function handleKeydown(e: KeyboardEvent) {
    if (ctx && e.key === 'Escape') {
      closeTargetDblModal();
    }
  }
</script>

<svelte:window on:keydown={handleKeydown} />

{#if ctx}
  <div
    class="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5 bg-slate-950/60 backdrop-blur-xs"
    role="dialog"
    aria-modal="true"
    aria-labelledby="target-dbl-modal-title"
    tabindex="-1"
    on:click={(e) => { if (e.target === e.currentTarget) closeTargetDblModal(); }}
    on:keydown={handleKeydown}
  >
    <div class="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
      <!-- Header -->
      <div class="px-5 py-4 bg-slate-900 text-white flex items-start justify-between gap-3">
        <div>
          <div class="flex items-center gap-2">
            <Calendar size={16} class="text-blue-400" />
            <h2 id="target-dbl-modal-title" class="text-sm sm:text-base font-bold tracking-tight">
              Target DBL &amp; Delay Control
            </h2>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/10 text-blue-200 border border-white/15 font-mono">
              {ctx.studyId}
            </span>
          </div>
          <p class="text-[11px] text-slate-300 mt-1 line-clamp-1">{ctx.studyTitle}</p>
        </div>
        <button
          type="button"
          on:click={closeTargetDblModal}
          class="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          aria-label="Close Target DBL Control"
        >
          <X size={16} />
        </button>
      </div>

      <!-- Body -->
      <div class="p-5 space-y-4">
        <!-- Baseline Reference Strip -->
        <div class="grid grid-cols-3 gap-2 text-xs">
          <div class="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2">
            <div class="text-[10px] text-slate-400 font-medium">Current Target</div>
            <div class="font-bold text-slate-800 mt-0.5">{formatIsoToDisplayDate(ctx.currentTargetDblIso)}</div>
            <div class="text-[10px] font-semibold mt-0.5 {currentDelayDays > 0 ? 'text-rose-600' : 'text-emerald-600'}">
              {formatDelayDays(currentDelayDays)}
            </div>
          </div>
          <div class="rounded-lg border border-blue-200 bg-blue-50/60 px-2.5 py-2">
            <div class="text-[10px] text-blue-600 font-semibold">Forecasted DBL Date (P80)</div>
            <div class="font-bold text-blue-900 mt-0.5">{formatIsoToDisplayDate(ctx.predictedDblIso)}</div>
            <div class="text-[10px] text-blue-600/80 mt-0.5">Default selection</div>
          </div>
          <div class="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2">
            <div class="text-[10px] text-slate-400 font-medium">Original Target</div>
            <div class="font-bold text-slate-800 mt-0.5">{formatIsoToDisplayDate(ctx.originalTargetDblIso)}</div>
            <div class="text-[10px] font-semibold mt-0.5 {originalDelayDays > 0 ? 'text-rose-600' : 'text-emerald-600'}">
              {formatDelayDays(originalDelayDays)}
            </div>
          </div>
        </div>

        <!-- Date & Delay Controls -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <div class="flex items-center justify-between mb-1">
              <label for="target-dbl-date-input" class="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Target DBL Date
              </label>
              {#if isDefaultPredicted}
                <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[9px] font-bold">
                  <Sparkles size={9} /> Forecasted Default
                </span>
              {/if}
            </div>
            <div class="flex items-center gap-1">
              <button
                type="button"
                on:click={() => nudgeDate(-1)}
                class="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
                title="Earlier by 1 day"
                aria-label="Earlier by 1 day"
              >
                <Minus size={13} />
              </button>
              <input
                id="target-dbl-date-input"
                type="date"
                bind:value={draftTargetIso}
                class="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-hidden focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
              <button
                type="button"
                on:click={() => nudgeDate(1)}
                class="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
                title="Later by 1 day"
                aria-label="Later by 1 day"
              >
                <Plus size={13} />
              </button>
            </div>
          </div>

          <div>
            <label for="target-dbl-delay-input" class="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Days of Delay vs Forecasted
            </label>
            <div class="flex items-center rounded-lg border border-slate-300 bg-white focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100 px-2.5 py-1.5">
              <Clock size={13} class="text-slate-400 mr-1.5 shrink-0" />
              <input
                id="target-dbl-delay-input"
                type="number"
                min="-60"
                max="60"
                value={draftDelayDays}
                on:input={handleDelayInput}
                class="w-full text-xs font-mono font-bold text-slate-900 bg-transparent focus:outline-hidden"
              />
              <span class="text-[11px] text-slate-400 ml-1 shrink-0">days</span>
            </div>
          </div>
        </div>

        <!-- Quick Presets -->
        <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span class="text-slate-400 font-semibold mr-0.5">Quick set:</span>
          <button
            type="button"
            on:click={() => (draftTargetIso = ctx.predictedDblIso)}
            class="px-2 py-1 rounded-lg border font-semibold cursor-pointer transition-colors {isDefaultPredicted ? 'border-blue-300 bg-blue-50 text-blue-700' : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'}"
          >
            Forecasted DBL ({formatIsoToDisplayDate(ctx.predictedDblIso)})
          </button>
          <button
            type="button"
            on:click={() => (draftTargetIso = ctx.originalTargetDblIso)}
            class="px-2 py-1 rounded-lg border font-semibold cursor-pointer transition-colors {draftTargetIso === ctx.originalTargetDblIso ? 'border-blue-300 bg-blue-50 text-blue-700' : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'}"
          >
            Original ({formatIsoToDisplayDate(ctx.originalTargetDblIso)})
          </button>
          <button
            type="button"
            on:click={() => (draftTargetIso = addDaysToIso(ctx.predictedDblIso, 3))}
            class="px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-700 cursor-pointer"
          >
            +3d Buffer
          </button>
        </div>

        <!-- Live Simulation Preview -->
        <div class="rounded-xl border p-3.5 space-y-2 {draftDelayDays > 0 ? 'border-rose-200 bg-rose-50/40' : 'border-emerald-200 bg-emerald-50/40'}">
          <div class="flex items-center justify-between">
            <span class="text-[11px] font-bold uppercase tracking-wider text-slate-600">Simulated DBL Impact</span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold {draftDelayDays > 0 ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}">
              {formatDelayDays(draftDelayDays, true)}
            </span>
          </div>

          <div class="flex items-baseline justify-between text-xs">
            <span class="text-slate-600">Selected Target DBL</span>
            <span class="font-bold text-slate-900">{formatIsoToDisplayDate(draftTargetIso)}</span>
          </div>

          <div class="space-y-1">
            <div class="flex items-center justify-between text-xs">
              <span class="text-slate-600">Est. Probability of Meeting DBL</span>
              <span class="font-bold {draftProbPct >= 70 ? 'text-emerald-700' : draftProbPct >= 45 ? 'text-amber-700' : 'text-rose-600'}">
                {currentProbPct}% → {draftProbPct}%
              </span>
            </div>
            <div class="h-1.5 w-full rounded-full bg-white/80 overflow-hidden border border-slate-200/60">
              <div
                class="h-full rounded-full transition-all {draftProbPct >= 70 ? 'bg-emerald-500' : draftProbPct >= 45 ? 'bg-amber-500' : 'bg-rose-500'}"
                style="width: {draftProbPct}%"
              ></div>
            </div>
          </div>
        </div>
      </div>

      <!-- Footer -->
      <div class="px-5 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <button
            type="button"
            on:click={handleOpenSimulations}
            class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[11px] font-semibold text-blue-700 cursor-pointer"
          >
            <Sliders size={12} /> Full Simulations
          </button>
          {#if isCustomized}
            <button
              type="button"
              on:click={handleReset}
              class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-semibold text-slate-600 cursor-pointer"
            >
              <RotateCcw size={11} /> Reset
            </button>
          {/if}
        </div>
        <div class="flex items-center gap-2">
          <button
            type="button"
            on:click={closeTargetDblModal}
            class="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            on:click={handleApply}
            class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white shadow-xs cursor-pointer"
          >
            <Check size={13} /> Apply Target DBL
          </button>
        </div>
      </div>
    </div>
  </div>
{/if}
