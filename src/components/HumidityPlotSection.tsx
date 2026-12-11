import { useMemo, useState } from 'react';
import {
  CATEGORY_META,
  cToF,
  computeHeatIndexF,
  fToC,
  generate32CHumidityCurve,
} from '../lib/heatIndex';

interface HumidityPlotSectionProps {
  studentNote: string;
  onChangeStudentNote: (note: string) => void;
}

export function HumidityPlotSection({
  studentNote,
  onChangeStudentNote,
}: HumidityPlotSectionProps) {
  const [selectedRh, setSelectedRh] = useState<number>(60);
  const [unit, setUnit] = useState<'F' | 'C'>('F');
  const [showContextCurves, setShowContextCurves] = useState<boolean>(true);

  const curve32 = useMemo(() => generate32CHumidityCurve(), []);

  const context28 = useMemo(() => {
    const pts: { rh: number; hiF: number }[] = [];
    for (let rh = 10; rh <= 100; rh += 2) {
      pts.push({ rh, hiF: computeHeatIndexF(28, rh) });
    }
    return pts;
  }, []);

  const context35 = useMemo(() => {
    const pts: { rh: number; hiF: number }[] = [];
    for (let rh = 10; rh <= 100; rh += 2) {
      pts.push({ rh, hiF: computeHeatIndexF(35, rh) });
    }
    return pts;
  }, []);

  // Snap selectedRh to nearest even value in curve32
  const activePoint = useMemo(() => {
    return (
      curve32.find((p) => p.humidityPct === selectedRh) ??
      curve32.reduce((best, curr) =>
        Math.abs(curr.humidityPct - selectedRh) <
        Math.abs(best.humidityPct - selectedRh)
          ? curr
          : best,
      )
    );
  }, [curve32, selectedRh]);

  const activeBaseMeta = CATEGORY_META[activePoint.baseCategory];
  const activeEscMeta = CATEGORY_META[activePoint.escalatedCategory];

  // Key 10% interval reference table
  const tableRows = useMemo(
    () => curve32.filter((p) => p.humidityPct % 10 === 0),
    [curve32],
  );

  // SVG Chart geometry
  const chartW = 760;
  const chartH = 340;
  const padL = 56;
  const padR = 24;
  const padT = 22;
  const padB = 42;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const minF = 75;
  const maxF = 145;

  const xForRh = (rh: number) => padL + ((rh - 10) / 90) * plotW;
  const yForF = (f: number) =>
    padT + plotH - ((Math.min(maxF, Math.max(minF, f)) - minF) / (maxF - minF)) * plotH;

  const path32 = curve32
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xForRh(p.humidityPct).toFixed(1)} ${yForF(p.heatIndexF).toFixed(1)}`)
    .join(' ');

  const path28 = context28
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xForRh(p.rh).toFixed(1)} ${yForF(p.hiF).toFixed(1)}`)
    .join(' ');

  const path35 = context35
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xForRh(p.rh).toFixed(1)} ${yForF(p.hiF).toFixed(1)}`)
    .join(' ');

  const ambient32F = cToF(32); // 89.6 °F

  // Concept checklist for student's written trend explanation
  const noteLower = studentNote.toLowerCase();
  const conceptChecks = [
    {
      label: 'Evaporative cooling / sweat mechanism',
      met: /sweat|evaporat|cool|latent/.test(noteLower),
    },
    {
      label: 'High humidity / saturation limits heat loss',
      met: /saturat|vapor|moisture|gradient|humid/.test(noteLower),
    },
    {
      label: 'Non-linear / accelerating upward slope',
      met: /non-linear|nonlinear|exponent|steep|accelerat|curv|faster/.test(noteLower),
    },
    {
      label: 'Threshold crossing (~43%–44% Extreme Caution, ~69% Danger)',
      met: /caution|danger|threshold|90|103|40|50|70/.test(noteLower),
    },
  ];

  return (
    <section id="humidity-plot" className="py-12 bg-white">
      <div className="max-w-[1360px] mx-auto px-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8">
          <div className="max-w-2xl">
            <div className="text-xs font-mono text-slate-500 mb-1.5">
              Student Task · Fixed Air Temperature 32.0 °C (89.6 °F)
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Heat Index vs. Relative Humidity at 32 °C
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Explore how rising relative humidity amplifies perceived heat stress at a constant 32 °C room temperature, and examine the physical reason behind the upward curvature.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowContextCurves((v) => !v)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                showContextCurves
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {showContextCurves ? 'Hide 28°C / 35°C Reference' : 'Show 28°C / 35°C Reference'}
            </button>

            <div
              role="group"
              aria-label="Temperature display unit"
              className="flex items-center gap-1 p-1 bg-slate-100 rounded-md border border-slate-200"
            >
              {(['F', 'C'] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUnit(u)}
                  className={`px-2.5 py-1 text-xs font-mono rounded transition-colors cursor-pointer ${
                    unit === u
                      ? 'bg-white text-slate-900 font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  °{u}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive SVG Plot (8 cols) */}
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-5">
            {/* Live Crosshair Readout Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-4 mb-4 border-b border-slate-200 font-mono tabular-nums">
              <div>
                <div className="text-[11px] text-slate-500">Probe Humidity</div>
                <div className="text-lg font-bold text-slate-900">
                  {activePoint.humidityPct}% RH
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Heat Index (32°C)</div>
                <div className="text-lg font-bold text-blue-700">
                  {unit === 'F'
                    ? `${activePoint.heatIndexF.toFixed(1)} °F`
                    : `${activePoint.heatIndexC.toFixed(1)} °C`}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Local Slope</div>
                <div className="text-lg font-bold text-slate-900">
                  +{activePoint.slopeFPerPct.toFixed(2)} °F/%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Base → Personal (+1)</div>
                <div className={`text-xs font-semibold mt-1 ${activeBaseMeta.textClass}`}>
                  {activeBaseMeta.shortLabel} →{' '}
                  <span className={activeEscMeta.textClass}>
                    {activeEscMeta.shortLabel}
                  </span>
                </div>
              </div>
            </div>

            {/* Interactive Chart */}
            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="w-full h-auto cursor-crosshair select-none"
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const relX = ((e.clientX - rect.left) / rect.width) * chartW;
                  const clamped = Math.max(padL, Math.min(chartW - padR, relX));
                  const rhRaw = 10 + ((clamped - padL) / plotW) * 90;
                  const rhEven = Math.min(100, Math.max(10, Math.round(rhRaw / 2) * 2));
                  setSelectedRh(rhEven);
                }}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const relX = ((e.clientX - rect.left) / rect.width) * chartW;
                  const clamped = Math.max(padL, Math.min(chartW - padR, relX));
                  const rhRaw = 10 + ((clamped - padL) / plotW) * 90;
                  const rhEven = Math.min(100, Math.max(10, Math.round(rhRaw / 2) * 2));
                  setSelectedRh(rhEven);
                }}
              >
                {/* NWS Category Horizontal Bands */}
                {[
                  { from: 75, to: 80, color: CATEGORY_META.NORMAL.bandColor, label: 'NORMAL (< 80°F)' },
                  { from: 80, to: 90, color: CATEGORY_META.CAUTION.bandColor, label: 'CAUTION (80°F)' },
                  { from: 90, to: 103, color: CATEGORY_META.EXTREME_CAUTION.bandColor, label: 'EXTREME CAUTION (90°F)' },
                  { from: 103, to: 125, color: CATEGORY_META.DANGER.bandColor, label: 'DANGER (103°F)' },
                  { from: 125, to: 145, color: CATEGORY_META.EXTREME_DANGER.bandColor, label: 'EXTREME DANGER (125°F)' },
                ].map((band) => {
                  const yTop = yForF(band.to);
                  const yBot = yForF(band.from);
                  return (
                    <g key={band.label}>
                      <rect
                        x={padL}
                        y={yTop}
                        width={plotW}
                        height={Math.max(0, yBot - yTop)}
                        fill={band.color}
                      />
                      <line
                        x1={padL}
                        x2={padL + plotW}
                        y1={yBot}
                        y2={yBot}
                        stroke="#CBD5E1"
                        strokeWidth="0.8"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={padL + 8}
                        y={yTop + 13}
                        fontSize="9"
                        fontFamily="IBM Plex Mono, monospace"
                        fill="#64748B"
                      >
                        {band.label}
                      </text>
                    </g>
                  );
                })}

                {/* Ambient 32 °C (89.6 °F) Line */}
                <line
                  x1={padL}
                  x2={padL + plotW}
                  y1={yForF(ambient32F)}
                  y2={yForF(ambient32F)}
                  stroke="#475569"
                  strokeWidth="1"
                  strokeDasharray="5 4"
                />
                <text
                  x={padL + plotW - 6}
                  y={yForF(ambient32F) - 5}
                  textAnchor="end"
                  fontSize="9"
                  fontFamily="IBM Plex Mono, monospace"
                  fill="#334155"
                >
                  Ambient Air: 32.0 °C (89.6 °F)
                </text>

                {/* Y-axis labels */}
                {[80, 90, 103, 125, 140].map((f) => {
                  const label = unit === 'F' ? `${f}°F` : `${fToC(f).toFixed(0)}°C`;
                  return (
                    <text
                      key={f}
                      x={padL - 8}
                      y={yForF(f) + 3}
                      textAnchor="end"
                      fontSize="10"
                      fontFamily="IBM Plex Mono, monospace"
                      fill="#475569"
                    >
                      {label}
                    </text>
                  );
                })}

                {/* X-axis ticks */}
                {[10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((rh) => (
                  <g key={rh}>
                    <line
                      x1={xForRh(rh)}
                      x2={xForRh(rh)}
                      y1={padT}
                      y2={padT + plotH}
                      stroke="#E2E8F0"
                      strokeWidth="0.6"
                    />
                    <text
                      x={xForRh(rh)}
                      y={chartH - 18}
                      textAnchor="middle"
                      fontSize="10"
                      fontFamily="IBM Plex Mono, monospace"
                      fill="#475569"
                    >
                      {rh}%
                    </text>
                  </g>
                ))}
                <text
                  x={padL + plotW / 2}
                  y={chartH - 3}
                  textAnchor="middle"
                  fontSize="10"
                  fontFamily="DM Sans, sans-serif"
                  fill="#64748B"
                >
                  Relative Humidity (%)
                </text>

                {/* Optional 28°C & 35°C Context Curves */}
                {showContextCurves && (
                  <>
                    <path
                      d={path28}
                      fill="none"
                      stroke="#94A3B8"
                      strokeWidth="1.4"
                      strokeDasharray="4 3"
                    />
                    <path
                      d={path35}
                      fill="none"
                      stroke="#F59E0B"
                      strokeWidth="1.4"
                      strokeDasharray="4 3"
                    />
                  </>
                )}

                {/* Primary 32 °C Heat Index Curve */}
                <path
                  d={path32}
                  fill="none"
                  stroke="#2563EB"
                  strokeWidth="3"
                />

                {/* Interactive Crosshair & Probe Dot */}
                <line
                  x1={xForRh(activePoint.humidityPct)}
                  x2={xForRh(activePoint.humidityPct)}
                  y1={padT}
                  y2={padT + plotH}
                  stroke="#0F172A"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={xForRh(activePoint.humidityPct)}
                  cy={yForF(activePoint.heatIndexF)}
                  r="5.5"
                  fill="#2563EB"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
              </svg>
            </div>

            {/* Scrub Slider & Legend */}
            <div className="mt-3 pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-900">
                  <span className="w-4 h-0.5 bg-blue-600 inline-block" />
                  32 °C (89.6 °F)
                </span>
                {showContextCurves && (
                  <>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-4 h-0.5 border-t border-dashed border-slate-400 inline-block" />
                      28 °C reference
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-4 h-0.5 border-t border-dashed border-amber-500 inline-block" />
                      35 °C reference
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-3 min-w-[240px]">
                <label htmlFor="rh-probe" className="text-xs text-slate-600 whitespace-nowrap">
                  Scrub RH:
                </label>
                <input
                  id="rh-probe"
                  type="range"
                  min={10}
                  max={100}
                  step={2}
                  value={selectedRh}
                  onChange={(e) => setSelectedRh(Number(e.target.value))}
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Right Column: Reference Table + Trend Explanation (4 cols) */}
          <div className="lg:col-span-4 space-y-6">
            {/* Compact 32 °C Data Table */}
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  32 °C Tabulated Values
                </h3>
                <span className="text-[11px] font-mono text-slate-500">
                  10% – 100% RH
                </span>
              </div>
              <div className="max-h-64 overflow-y-auto">
                <table className="w-full text-xs text-left">
                  <thead className="sticky top-0 bg-white border-b border-slate-200 font-mono text-slate-500">
                    <tr>
                      <th className="py-2 px-3 font-medium">RH</th>
                      <th className="py-2 px-3 font-medium">HI ({unit === 'F' ? '°F' : '°C'})</th>
                      <th className="py-2 px-3 font-medium">Slope</th>
                      <th className="py-2 px-3 font-medium">Category</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {tableRows.map((row) => {
                      const meta = CATEGORY_META[row.baseCategory];
                      const isNear = Math.abs(row.humidityPct - activePoint.humidityPct) <= 4;
                      return (
                        <tr
                          key={row.humidityPct}
                          onClick={() => setSelectedRh(row.humidityPct)}
                          className={`cursor-pointer transition-colors ${
                            isNear ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-2 px-3 text-slate-900 font-medium">
                            {row.humidityPct}%
                          </td>
                          <td className="py-2 px-3 text-slate-900">
                            {unit === 'F'
                              ? row.heatIndexF.toFixed(1)
                              : row.heatIndexC.toFixed(1)}
                          </td>
                          <td className="py-2 px-3 text-slate-600">
                            +{row.slopeFPerPct.toFixed(2)}
                          </td>
                          <td className={`py-2 px-3 font-semibold ${meta.textClass}`}>
                            {meta.shortLabel}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Scientific Trend Explanation */}
            <div className="border border-slate-200 rounded-lg p-5 bg-slate-50/70">
              <h3 className="font-display text-sm font-semibold text-slate-900 mb-2">
                Why Does the 32 °C Curve Bend Upward?
              </h3>
              <ul className="space-y-2 text-xs text-slate-700 leading-relaxed">
                <li>
                  <span className="font-semibold text-slate-900">1. Evaporative Cooling Drops:</span>{' '}
                  At low humidity (10–30% RH), dry air carries a steep vapor-pressure gradient, so sweat evaporates rapidly and removes latent heat—keeping the Heat Index below air temperature (85.6–87.1 °F).
                </li>
                <li>
                  <span className="font-semibold text-slate-900">2. Vapor Saturation Bottleneck:</span>{' '}
                  Above ~43% RH, ambient moisture slows sweat evaporation. Heat Index crosses 90 °F (Extreme Caution) near 44% RH and 103 °F (Danger) near 69% RH.
                </li>
                <li>
                  <span className="font-semibold text-slate-900">3. Non-Linear Acceleration:</span>{' '}
                  Notice the slope grows from <span className="font-mono">+0.15 °F/%</span> at 20% RH to{' '}
                  <span className="font-mono">+1.01 °F/%</span> at 90% RH—each additional 10% humidity imposes a larger thermal burden.
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Student Response Workspace */}
        <div className="mt-6 border border-slate-200 rounded-lg p-5 bg-slate-50">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 mb-3">
            <div>
              <label
                htmlFor="student-trend-note"
                className="font-display text-sm font-semibold text-slate-900 block"
              >
                Student Lab Note — Explain the 32 °C Trend (Included in CSV Export)
              </label>
              <p className="text-xs text-slate-500">
                Draft your explanation below. The checklist highlights key physical concepts as you write.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onChangeStudentNote(
                  'At 32 °C (89.6 °F), the heat index increases non-linearly with relative humidity. At low humidity, rapid sweat evaporation cools the body, keeping perceived temperature slightly below air temperature. As humidity rises toward saturation, the vapor-pressure gradient shrinks and evaporative cooling slows, causing the curve to steepen sharply—crossing Extreme Caution (90 °F) around 44% RH and Danger (103 °F) around 69% RH.',
                )
              }
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Insert Sample Answer
            </button>
          </div>

          <textarea
            id="student-trend-note"
            rows={3}
            value={studentNote}
            onChange={(e) => onChangeStudentNote(e.target.value)}
            placeholder="Describe how heat index changes with humidity at 32 °C and explain the evaporative cooling physics behind the non-linear upward slope..."
            className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
          />

          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1.5 text-xs">
            {conceptChecks.map((chk) => (
              <span
                key={chk.label}
                className={chk.met ? 'text-emerald-700 font-medium' : 'text-slate-500'}
              >
                {chk.met ? '●' : '○'} {chk.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
