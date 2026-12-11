import { useMemo } from 'react';
import {
  CATEGORY_META,
  PatientProfile,
  RISK_ORDER,
  RoomConfig,
  SimulationTick,
  generateFullSimulation,
} from '../lib/heatIndex';

interface PatientComparisonSectionProps {
  p001: PatientProfile;
  p002: PatientProfile;
  onUpdateP001: (p: PatientProfile) => void;
  onUpdateP002: (p: PatientProfile) => void;
  room: RoomConfig;
  currentMinute: number;
  onSetMinute: (m: number) => void;
}

function summarizeRun(ticks: SimulationTick[]) {
  const firstCaution = ticks.find((t) => RISK_ORDER.indexOf(t.finalCategory) >= 1);
  const firstAlert = ticks.find((t) => t.alertActive);
  const firstDanger = ticks.find((t) => RISK_ORDER.indexOf(t.finalCategory) >= 3);
  const firstExtremeDanger = ticks.find((t) => t.finalCategory === 'EXTREME_DANGER');
  const firstEscalation = ticks.find((t) => t.escalated);
  const last = ticks[ticks.length - 1];

  return {
    firstCaution,
    firstAlert,
    firstDanger,
    firstExtremeDanger,
    firstEscalation,
    last,
  };
}

export function PatientComparisonSection({
  p001,
  p002,
  onUpdateP001,
  onUpdateP002,
  room,
  currentMinute,
  onSetMinute,
}: PatientComparisonSectionProps) {
  const ticks1 = useMemo(() => generateFullSimulation(p001, room), [p001, room]);
  const ticks2 = useMemo(() => generateFullSimulation(p002, room), [p002, room]);

  const sum1 = useMemo(() => summarizeRun(ticks1), [ticks1]);
  const sum2 = useMemo(() => summarizeRun(ticks2), [ticks2]);

  const snap1 = ticks1[currentMinute] ?? ticks1[0];
  const snap2 = ticks2[currentMinute] ?? ticks2[0];

  const meta1 = CATEGORY_META[snap1.finalCategory];
  const meta2 = CATEGORY_META[snap2.finalCategory];

  const applyP002Preset = (preset: 'low-water' | 'high-bmi' | 'rapid-loss') => {
    if (preset === 'low-water') {
      onUpdateP002({
        ...p002,
        baselineWeightKg: 74.0,
        heightM: 1.74,
        initialBodyWaterPct: 47.5,
        fluidLossRateKgPerMin: 0.045,
      });
    } else if (preset === 'high-bmi') {
      onUpdateP002({
        ...p002,
        baselineWeightKg: 98.0,
        heightM: 1.72,
        initialBodyWaterPct: 52.0,
        fluidLossRateKgPerMin: 0.048,
      });
    } else {
      onUpdateP002({
        ...p002,
        baselineWeightKg: 75.0,
        heightM: 1.75,
        initialBodyWaterPct: 53.5,
        fluidLossRateKgPerMin: 0.085,
      });
    }
  };

  // Step-level comparison chart dimensions
  const chartW = 760;
  const chartH = 220;
  const padL = 128;
  const padR = 24;
  const padT = 18;
  const padB = 30;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const maxMin = Math.max(1, room.durationMinutes);

  const xForMin = (m: number) => padL + (m / maxMin) * plotW;
  const yForLevel = (lvl: number) =>
    padT + plotH - (lvl / (RISK_ORDER.length - 1)) * plotH;

  const buildStepPath = (ticks: SimulationTick[], offsetPx: number) =>
    ticks
      .map((t, i) => {
        const x = xForMin(t.minute);
        const y = yForLevel(RISK_ORDER.indexOf(t.finalCategory)) + offsetPx;
        if (i === 0) return `M ${x.toFixed(1)} ${y.toFixed(1)}`;
        const prevY =
          yForLevel(RISK_ORDER.indexOf(ticks[i - 1].finalCategory)) + offsetPx;
        return `L ${x.toFixed(1)} ${prevY.toFixed(1)} L ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');

  const pathP1 = buildStepPath(ticks1, -2.5);
  const pathP2 = buildStepPath(ticks2, 2.5);

  const bmi1 = p001.baselineWeightKg / (p001.heightM * p001.heightM);
  const bmi2 = p002.baselineWeightKg / (p002.heightM * p002.heightM);

  return (
    <section id="comparison" className="py-12 border-b border-slate-200 bg-slate-50">
      <div className="max-w-[1360px] mx-auto px-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8">
          <div className="max-w-2xl">
            <div className="text-xs font-mono text-slate-500 mb-1.5">
              Step 06 · python simulate.py scale --patient P002
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Side-by-Side Comparison: P001 vs P002
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Both subjects experience the exact same warming room trajectory. Adjust body water or BMI for P002 to observe how personal risk cut-offs shift alert onset earlier.
            </p>
          </div>

          {/* Preset Experiment Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono text-slate-500 mr-1">P002 Presets:</span>
            <button
              type="button"
              onClick={() => applyP002Preset('low-water')}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-700 hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Low Body Water (47.5%)
            </button>
            <button
              type="button"
              onClick={() => applyP002Preset('high-bmi')}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-700 hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              High BMI (33.1)
            </button>
            <button
              type="button"
              onClick={() => applyP002Preset('rapid-loss')}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-700 hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Rapid Fluid Loss (85 g/m)
            </button>
          </div>
        </div>

        {/* Side-by-Side Profile Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* P001 Card */}
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Patient P001 (Reference)
                </h3>
                <div className="text-xs font-mono text-slate-500 tabular-nums">
                  Initial BMI: {bmi1.toFixed(1)} · Initial Water: {p001.initialBodyWaterPct.toFixed(1)}%
                </div>
              </div>
              <div className={`px-3 py-1.5 rounded border text-xs font-mono font-semibold ${meta1.bgClass} ${meta1.borderClass} ${meta1.textClass}`}>
                {meta1.glyph} {meta1.label}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor="p1-weight" className="text-slate-700">Weight</label>
                  <span className="font-mono tabular-nums text-slate-900">{p001.baselineWeightKg.toFixed(1)} kg</span>
                </div>
                <input
                  id="p1-weight"
                  type="range"
                  min={50}
                  max={130}
                  step={0.5}
                  value={p001.baselineWeightKg}
                  onChange={(e) =>
                    onUpdateP001({ ...p001, baselineWeightKg: Number(e.target.value) })
                  }
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor="p1-water" className="text-slate-700">Body Water</label>
                  <span className="font-mono tabular-nums text-slate-900">{p001.initialBodyWaterPct.toFixed(1)}%</span>
                </div>
                <input
                  id="p1-water"
                  type="range"
                  min={42}
                  max={64}
                  step={0.5}
                  value={p001.initialBodyWaterPct}
                  onChange={(e) =>
                    onUpdateP001({ ...p001, initialBodyWaterPct: Number(e.target.value) })
                  }
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor="p1-rate" className="text-slate-700">Fluid Loss</label>
                  <span className="font-mono tabular-nums text-slate-900">{(p001.fluidLossRateKgPerMin * 1000).toFixed(0)} g/m</span>
                </div>
                <input
                  id="p1-rate"
                  type="range"
                  min={0.01}
                  max={0.10}
                  step={0.005}
                  value={p001.fluidLossRateKgPerMin}
                  onChange={(e) =>
                    onUpdateP001({ ...p001, fluidLossRateKgPerMin: Number(e.target.value) })
                  }
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-200 grid grid-cols-3 gap-3 text-xs font-mono tabular-nums">
              <div>
                <span className="text-slate-500 block">At t={currentMinute}m Weight</span>
                <span className="font-semibold text-slate-900">{snap1.weightKg.toFixed(2)} kg (-{snap1.weightLossPct.toFixed(2)}%)</span>
              </div>
              <div>
                <span className="text-slate-500 block">Body Water</span>
                <span className="font-semibold text-slate-900">{snap1.bodyWaterPct.toFixed(1)}%</span>
              </div>
              <div>
                <span className="text-slate-500 block">Personal Boost</span>
                <span className="font-semibold text-slate-900">{snap1.escalated ? '+1 Level' : 'None (+0)'}</span>
              </div>
            </div>
          </div>

          {/* P002 Card */}
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Patient P002 (Comparison)
                </h3>
                <div className="text-xs font-mono text-slate-500 tabular-nums">
                  Initial BMI: {bmi2.toFixed(1)} · Initial Water: {p002.initialBodyWaterPct.toFixed(1)}%
                </div>
              </div>
              <div className={`px-3 py-1.5 rounded border text-xs font-mono font-semibold ${meta2.bgClass} ${meta2.borderClass} ${meta2.textClass}`}>
                {meta2.glyph} {meta2.label}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor="p2-weight" className="text-slate-700">Weight</label>
                  <span className="font-mono tabular-nums text-slate-900">{p002.baselineWeightKg.toFixed(1)} kg</span>
                </div>
                <input
                  id="p2-weight"
                  type="range"
                  min={50}
                  max={130}
                  step={0.5}
                  value={p002.baselineWeightKg}
                  onChange={(e) =>
                    onUpdateP002({ ...p002, baselineWeightKg: Number(e.target.value) })
                  }
                  className="w-full accent-orange-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor="p2-water" className="text-slate-700">Body Water</label>
                  <span className="font-mono tabular-nums text-slate-900">{p002.initialBodyWaterPct.toFixed(1)}%</span>
                </div>
                <input
                  id="p2-water"
                  type="range"
                  min={42}
                  max={64}
                  step={0.5}
                  value={p002.initialBodyWaterPct}
                  onChange={(e) =>
                    onUpdateP002({ ...p002, initialBodyWaterPct: Number(e.target.value) })
                  }
                  className="w-full accent-orange-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor="p2-rate" className="text-slate-700">Fluid Loss</label>
                  <span className="font-mono tabular-nums text-slate-900">{(p002.fluidLossRateKgPerMin * 1000).toFixed(0)} g/m</span>
                </div>
                <input
                  id="p2-rate"
                  type="range"
                  min={0.01}
                  max={0.10}
                  step={0.005}
                  value={p002.fluidLossRateKgPerMin}
                  onChange={(e) =>
                    onUpdateP002({ ...p002, fluidLossRateKgPerMin: Number(e.target.value) })
                  }
                  className="w-full accent-orange-600 cursor-pointer"
                />
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-200 grid grid-cols-3 gap-3 text-xs font-mono tabular-nums">
              <div>
                <span className="text-slate-500 block">At t={currentMinute}m Weight</span>
                <span className="font-semibold text-slate-900">{snap2.weightKg.toFixed(2)} kg (-{snap2.weightLossPct.toFixed(2)}%)</span>
              </div>
              <div>
                <span className="text-slate-500 block">Body Water</span>
                <span className="font-semibold text-slate-900">{snap2.bodyWaterPct.toFixed(1)}%</span>
              </div>
              <div>
                <span className="text-slate-500 block">Personal Boost</span>
                <span className="font-semibold text-slate-900">{snap2.escalated ? '+1 Level' : 'None (+0)'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Comparison Step Chart & Milestone Table */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Step Chart (7 cols) */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Risk Category Escalation Timeline
                </h3>
                <p className="text-xs text-slate-500">
                  Click the chart to inspect any minute simultaneously for both patients.
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <span className="inline-flex items-center gap-1.5 text-slate-700">
                  <span className="w-4 h-0.5 bg-blue-600 inline-block" />
                  P001
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-700">
                  <span className="w-4 h-0.5 bg-orange-600 inline-block" />
                  P002
                </span>
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="w-full h-auto cursor-crosshair select-none"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const relX = ((e.clientX - rect.left) / rect.width) * chartW;
                  const clamped = Math.max(padL, Math.min(chartW - padR, relX));
                  const m = Math.round(((clamped - padL) / plotW) * maxMin);
                  onSetMinute(m);
                }}
              >
                {RISK_ORDER.map((cat, idx) => {
                  const y = yForLevel(idx);
                  return (
                    <g key={cat}>
                      <line
                        x1={padL}
                        x2={padL + plotW}
                        y1={y}
                        y2={y}
                        stroke="#E2E8F0"
                        strokeWidth="1"
                      />
                      <text
                        x={padL - 10}
                        y={y + 4}
                        textAnchor="end"
                        fontSize="10"
                        fontFamily="IBM Plex Mono, monospace"
                        fill="#475569"
                      >
                        {cat}
                      </text>
                    </g>
                  );
                })}

                {[0, 10, 20, 30, 40].map((m) => {
                  if (m > room.durationMinutes) return null;
                  return (
                    <text
                      key={m}
                      x={xForMin(m)}
                      y={chartH - 8}
                      textAnchor="middle"
                      fontSize="10"
                      fontFamily="IBM Plex Mono, monospace"
                      fill="#475569"
                    >
                      {m}m
                    </text>
                  );
                })}

                <path
                  d={pathP1}
                  fill="none"
                  stroke="#2563EB"
                  strokeWidth="2.5"
                />
                <path
                  d={pathP2}
                  fill="none"
                  stroke="#EA580C"
                  strokeWidth="2.5"
                />

                <line
                  x1={xForMin(currentMinute)}
                  x2={xForMin(currentMinute)}
                  y1={padT}
                  y2={padT + plotH}
                  stroke="#0F172A"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                />
              </svg>
            </div>
          </div>

          {/* Milestone Comparison Table (5 cols) */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Escalation Milestone Summary
              </h3>
            </div>
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-mono">
                  <th className="py-2.5 px-4 font-medium">Milestone</th>
                  <th className="py-2.5 px-4 font-medium text-blue-700">P001</th>
                  <th className="py-2.5 px-4 font-medium text-orange-700">P002</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                <tr>
                  <td className="py-2.5 px-4 font-sans text-slate-700">First Caution</td>
                  <td className="py-2.5 px-4 text-slate-900">
                    {sum1.firstCaution ? `t=${sum1.firstCaution.minute}m` : '—'}
                  </td>
                  <td className="py-2.5 px-4 text-slate-900">
                    {sum2.firstCaution ? `t=${sum2.firstCaution.minute}m` : '—'}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-sans text-slate-700">
                    First Alert (≥ Extreme Caution)
                  </td>
                  <td className="py-2.5 px-4 text-slate-900 font-semibold">
                    {sum1.firstAlert ? `t=${sum1.firstAlert.minute}m` : '—'}
                  </td>
                  <td className="py-2.5 px-4 text-orange-700 font-semibold">
                    {sum2.firstAlert ? `t=${sum2.firstAlert.minute}m` : '—'}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-sans text-slate-700">
                    Personal +1 Rule Active
                  </td>
                  <td className="py-2.5 px-4 text-slate-900">
                    {sum1.firstEscalation ? `t=${sum1.firstEscalation.minute}m` : 'Never'}
                  </td>
                  <td className="py-2.5 px-4 text-slate-900">
                    {sum2.firstEscalation ? `t=${sum2.firstEscalation.minute}m` : 'Never'}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-sans text-slate-700">First Danger</td>
                  <td className="py-2.5 px-4 text-slate-900">
                    {sum1.firstDanger ? `t=${sum1.firstDanger.minute}m` : '—'}
                  </td>
                  <td className="py-2.5 px-4 text-slate-900">
                    {sum2.firstDanger ? `t=${sum2.firstDanger.minute}m` : '—'}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-sans text-slate-700">
                    First Extreme Danger
                  </td>
                  <td className="py-2.5 px-4 text-slate-900">
                    {sum1.firstExtremeDanger ? `t=${sum1.firstExtremeDanger.minute}m` : '—'}
                  </td>
                  <td className="py-2.5 px-4 text-slate-900">
                    {sum2.firstExtremeDanger ? `t=${sum2.firstExtremeDanger.minute}m` : '—'}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-sans text-slate-700">
                    Final Status (t={room.durationMinutes}m)
                  </td>
                  <td className="py-2.5 px-4 font-semibold text-slate-900">
                    {sum1.last.finalCategory}
                  </td>
                  <td className="py-2.5 px-4 font-semibold text-slate-900">
                    {sum2.last.finalCategory}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
