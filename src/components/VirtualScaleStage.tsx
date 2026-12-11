import { useState, useMemo } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  StepForward,
  Terminal,
  AlertTriangle,
  ArrowRight,
  SlidersHorizontal,
} from 'lucide-react';
import {
  CATEGORY_META,
  PatientProfile,
  RoomConfig,
  SimulationTick,
  evaluateEdgeRisk,
} from '../lib/heatIndex';

interface VirtualScaleStageProps {
  activePatientId: string;
  onSelectPatient: (id: string) => void;
  patient: PatientProfile;
  onUpdatePatient: (updated: PatientProfile) => void;
  room: RoomConfig;
  onUpdateRoom: (updated: RoomConfig) => void;
  ticks: SimulationTick[];
  currentMinute: number;
  onSetMinute: (minute: number) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onStepForward: () => void;
  onReset: () => void;
  speedMultiplier: number;
  onChangeSpeed: (speed: number) => void;
  onJumpToSection: (id: string) => void;
}

const CASE_STUDY_STEPS = [
  {
    num: '01',
    title: 'Start virtual scale',
    detail: 'Simulates a warming room and gradual fluid loss (simulate.py scale).',
    target: 'simulation',
  },
  {
    num: '02',
    title: 'Compute heat index',
    detail: 'Edge combines ambient room temperature and relative humidity via NWS model.',
    target: 'simulation',
  },
  {
    num: '03',
    title: 'Assign category',
    detail: 'Thresholds in °F: Caution 80, Extreme Caution 90, Danger 103, Extreme Danger 125.',
    target: 'edge-logic',
  },
  {
    num: '04',
    title: 'Personalise risk',
    detail: 'Raise one level if weight loss ≥ 2%, body water < 50%, or BMI ≥ 30.',
    target: 'edge-logic',
  },
  {
    num: '05',
    title: 'Observe alerts',
    detail: 'Track heat index, weight loss %, and ALERT status in Terminal 2.',
    target: 'simulation',
  },
  {
    num: '06',
    title: 'Compare two people',
    detail: 'Switch between P001 and P002 to inspect divergence under identical room heat.',
    target: 'comparison',
  },
];

export function VirtualScaleStage({
  activePatientId,
  onSelectPatient,
  patient,
  onUpdatePatient,
  room,
  onUpdateRoom,
  ticks,
  currentMinute,
  onSetMinute,
  isPlaying,
  onTogglePlay,
  onStepForward,
  onReset,
  speedMultiplier,
  onChangeSpeed,
  onJumpToSection,
}: VirtualScaleStageProps) {
  const [activeStepIdx, setActiveStepIdx] = useState<number>(0);
  const [terminalTab, setTerminalTab] = useState<'both' | 't1' | 't2'>('both');
  const [hoverMinute, setHoverMinute] = useState<number | null>(null);

  const currentTick = ticks[currentMinute] ?? ticks[0];
  const evaluation = useMemo(
    () =>
      evaluateEdgeRisk({
        tempC: currentTick.tempC,
        humidityPct: currentTick.humidityPct,
        baselineWeightKg: patient.baselineWeightKg,
        currentWeightKg: currentTick.weightKg,
        bodyWaterPct: currentTick.bodyWaterPct,
        bmi: currentTick.bmi,
      }),
    [currentTick, patient.baselineWeightKg],
  );

  const finalMeta = CATEGORY_META[evaluation.finalCategory];
  const baseMeta = CATEGORY_META[evaluation.baseCategory];

  // Chart coordinates for Time-Series Trajectory SVG
  const chartW = 720;
  const chartH = 260;
  const padL = 48;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const minY = 70;
  const maxY = 140;
  const maxMin = Math.max(1, room.durationMinutes);

  const xForMin = (m: number) => padL + (m / maxMin) * plotW;
  const yForF = (f: number) =>
    padT + plotH - ((Math.min(maxY, Math.max(minY, f)) - minY) / (maxY - minY)) * plotH;

  const hiPath = ticks
    .map((t, idx) => `${idx === 0 ? 'M' : 'L'} ${xForMin(t.minute).toFixed(1)} ${yForF(t.heatIndexF).toFixed(1)}`)
    .join(' ');

  const tempPath = ticks
    .map((t, idx) => `${idx === 0 ? 'M' : 'L'} ${xForMin(t.minute).toFixed(1)} ${yForF(t.tempF).toFixed(1)}`)
    .join(' ');

  const visibleTicks = ticks.slice(0, currentMinute + 1);
  const activeHiPath = visibleTicks
    .map((t, idx) => `${idx === 0 ? 'M' : 'L'} ${xForMin(t.minute).toFixed(1)} ${yForF(t.heatIndexF).toFixed(1)}`)
    .join(' ');

  const inspectedTick =
    hoverMinute !== null && ticks[hoverMinute] ? ticks[hoverMinute] : currentTick;

  // Terminal logs up to currentMinute (last 8 entries)
  const logSlice = visibleTicks.slice(-8);

  const bmiInitial = patient.baselineWeightKg / (patient.heightM * patient.heightM);

  return (
    <section id="simulation" className="pt-8 pb-12 border-b border-slate-200">
      <div className="max-w-[1360px] mx-auto px-6">
        {/* Hero / Header Lead */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-slate-200">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-mono text-slate-500 mb-2">
              <span>Case Study III</span>
              <span aria-hidden="true">·</span>
              <span>Edge Telemetry &amp; Heat Stress Risk</span>
              <span aria-hidden="true">·</span>
              <span>NWS Heat Index + Personal Cut-offs</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
              Body Composition Scale &amp; Edge Heat Index Lab
            </h1>
            <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed">
              Simulate a warming room with gradual fluid loss, inspect real-time US National Weather Service heat index escalation, and compare personal risk thresholds across subjects.
            </p>
          </div>

          {/* Patient Quick-Switch & Primary Status Readout */}
          <div className="flex flex-wrap items-center gap-4">
            <div
              role="group"
              aria-label="Select patient profile"
              className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200"
            >
              {(['P001', 'P002'] as const).map((pid) => (
                <button
                  key={pid}
                  type="button"
                  onClick={() => onSelectPatient(pid)}
                  className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activePatientId === pid
                      ? 'bg-white text-slate-900 border border-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Patient {pid}
                </button>
              ))}
            </div>

            <div
              className={`px-4 py-2 rounded-lg border ${finalMeta.bgClass} ${finalMeta.borderClass} flex items-center gap-3`}
            >
              <div>
                <div className="text-[11px] font-mono text-slate-500">
                  Edge Status ({activePatientId})
                </div>
                <div className={`text-sm font-mono font-semibold ${finalMeta.textClass}`}>
                  {finalMeta.glyph} {finalMeta.label}
                </div>
              </div>
              {evaluation.alertActive && (
                <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-red-700 pl-3 border-l border-slate-300/70">
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                  ALERT
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Interactive Case Study Step Ribbon (Steps 1-6) */}
        <div className="py-4 border-b border-slate-200">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {CASE_STUDY_STEPS.map((step, idx) => {
              const isSelected = activeStepIdx === idx;
              return (
                <button
                  key={step.num}
                  type="button"
                  onClick={() => {
                    setActiveStepIdx(idx);
                    if (step.target !== 'simulation') {
                      onJumpToSection(step.target);
                    }
                  }}
                  className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-white border-blue-500'
                      : 'bg-slate-50/70 border-slate-200 hover:bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-mono mb-1">
                    <span className={isSelected ? 'text-blue-600 font-semibold' : 'text-slate-400'}>
                      {step.num}
                    </span>
                    {step.target !== 'simulation' && (
                      <ArrowRight className="w-3 h-3 text-slate-400" aria-hidden="true" />
                    )}
                  </div>
                  <div className="text-xs font-semibold text-slate-900 leading-snug">
                    {step.title}
                  </div>
                </button>
              );
            })}
          </div>
          <p className="mt-2.5 text-xs text-slate-600">
            <span className="font-mono font-semibold text-slate-800 mr-1.5">
              Step {CASE_STUDY_STEPS[activeStepIdx].num}:
            </span>
            {CASE_STUDY_STEPS[activeStepIdx].detail}
          </p>
        </div>

        {/* Main Asymmetric Split Console: 65% Visual Stage + 35% Control & Terminal Deck */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left / Main Stage (7 cols on 12-col grid ~58-62%) */}
          <div className="lg:col-span-7 space-y-6">
            {/* Virtual Scale & Chamber Readout Panel */}
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Virtual Body Composition Scale &amp; Room Chamber
                  </h2>
                  <div className="text-xs font-mono text-slate-500 mt-0.5 tabular-nums">
                    Elapsed Time: T+{String(currentTick.minute).padStart(2, '0')}:00 min
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    Subject: {activePatientId}
                  </div>
                </div>

                {/* Live Heat Index Hero Metric */}
                <div className="text-right">
                  <div className="text-[11px] font-mono text-slate-500">
                    Computed NWS Heat Index
                  </div>
                  <div className="flex items-baseline justify-end gap-2">
                    <span className="text-2xl sm:text-3xl font-mono font-bold tabular-nums text-slate-900">
                      {currentTick.heatIndexF.toFixed(1)} °F
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-500">
                      ({currentTick.heatIndexC.toFixed(1)} °C)
                    </span>
                  </div>
                </div>
              </div>

              {/* Instrument Graphic + Primary Telemetry Grid */}
              <div className="mt-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                {/* Interactive Scale SVG Schematic (5 cols) */}
                <div className="md:col-span-5 bg-slate-50 border border-slate-200 rounded-md p-4 flex flex-col items-center justify-center">
                  <svg
                    viewBox="0 0 260 220"
                    className="w-full max-w-[240px] h-auto"
                    role="img"
                    aria-label={`Virtual scale reading ${currentTick.weightKg.toFixed(2)} kilograms, body water ${currentTick.bodyWaterPct.toFixed(1)} percent, room ${currentTick.tempC.toFixed(1)} degrees Celsius`}
                  >
                    {/* Chamber backdrop tint proportional to temp */}
                    <rect
                      x="10"
                      y="8"
                      width="240"
                      height="204"
                      rx="10"
                      fill="#FFFFFF"
                      stroke="#CBD5E1"
                      strokeWidth="1.5"
                    />

                    {/* Ambient Room Temp & Humidity Header inside chamber */}
                    <text
                      x="24"
                      y="30"
                      fontSize="10"
                      fontFamily="IBM Plex Mono, monospace"
                      fill="#64748B"
                    >
                      CHAMBER AIR
                    </text>
                    <text
                      x="24"
                      y="48"
                      fontSize="14"
                      fontWeight="600"
                      fontFamily="IBM Plex Mono, monospace"
                      fill="#0F172A"
                    >
                      {currentTick.tempC.toFixed(1)}°C / {currentTick.humidityPct.toFixed(0)}% RH
                    </text>

                    {/* Thermal bar */}
                    <rect x="24" y="58" width="212" height="6" rx="3" fill="#E2E8F0" />
                    <rect
                      x="24"
                      y="58"
                      width={Math.min(212, Math.max(12, ((currentTick.heatIndexF - 70) / 70) * 212))}
                      height="6"
                      rx="3"
                      fill={finalMeta.strokeColor}
                    />

                    {/* Stylized Human Standing Silhouette */}
                    <circle cx="130" cy="86" r="10" fill="#334155" />
                    <path
                      d="M114 102 C114 97 146 97 146 102 L143 136 L136 136 L136 164 L124 164 L124 136 L117 136 Z"
                      fill="#334155"
                    />
                    {/* Hydration level fill inside torso */}
                    <clipPath id="torsoClip">
                      <path d="M114 102 C114 97 146 97 146 102 L143 136 L136 136 L136 164 L124 164 L124 136 L117 136 Z" />
                    </clipPath>
                    <rect
                      x="110"
                      y={164 - (Math.min(70, Math.max(35, currentTick.bodyWaterPct)) / 70) * 66}
                      width="40"
                      height="70"
                      fill="#0EA5E9"
                      fillOpacity="0.45"
                      clipPath="url(#torsoClip)"
                    />

                    {/* Smart Scale Platform */}
                    <rect
                      x="54"
                      y="165"
                      width="152"
                      height="32"
                      rx="5"
                      fill="#0F172A"
                    />
                    <rect
                      x="82"
                      y="172"
                      width="96"
                      height="18"
                      rx="2"
                      fill="#1E293B"
                    />
                    <text
                      x="130"
                      y="185"
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="600"
                      fontFamily="IBM Plex Mono, monospace"
                      fill="#38BDF8"
                    >
                      {currentTick.weightKg.toFixed(2)} kg
                    </text>
                  </svg>
                  <div className="mt-2 text-[11px] font-mono text-slate-500 text-center">
                    Fluid Lost: {(patient.baselineWeightKg - currentTick.weightKg).toFixed(2)} kg
                  </div>
                </div>

                {/* 5 Sensor Input Metrics (7 cols) */}
                <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                    <div className="text-[11px] font-mono text-slate-500">Weight</div>
                    <div className="mt-1 text-lg font-mono font-semibold tabular-nums text-slate-900">
                      {currentTick.weightKg.toFixed(2)}
                      <span className="text-xs font-normal text-slate-500 ml-1">kg</span>
                    </div>
                    <div
                      className={`mt-0.5 text-[11px] font-mono tabular-nums ${
                        currentTick.weightLossPct >= 2.0
                          ? 'text-red-700 font-semibold'
                          : 'text-slate-500'
                      }`}
                    >
                      Loss: -{currentTick.weightLossPct.toFixed(2)}%
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                    <div className="text-[11px] font-mono text-slate-500">Body Water</div>
                    <div className="mt-1 text-lg font-mono font-semibold tabular-nums text-slate-900">
                      {currentTick.bodyWaterPct.toFixed(1)}
                      <span className="text-xs font-normal text-slate-500 ml-1">%</span>
                    </div>
                    <div
                      className={`mt-0.5 text-[11px] font-mono ${
                        currentTick.bodyWaterPct < 50.0
                          ? 'text-red-700 font-semibold'
                          : 'text-slate-500'
                      }`}
                    >
                      {currentTick.bodyWaterPct < 50.0 ? '▲ Below 50%' : 'Nominal (≥50%)'}
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                    <div className="text-[11px] font-mono text-slate-500">BMI</div>
                    <div className="mt-1 text-lg font-mono font-semibold tabular-nums text-slate-900">
                      {currentTick.bmi.toFixed(1)}
                      <span className="text-xs font-normal text-slate-500 ml-1">kg/m²</span>
                    </div>
                    <div
                      className={`mt-0.5 text-[11px] font-mono ${
                        currentTick.bmi >= 30.0
                          ? 'text-red-700 font-semibold'
                          : 'text-slate-500'
                      }`}
                    >
                      {currentTick.bmi >= 30.0 ? '▲ ≥ 30.0' : 'Below 30.0'}
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                    <div className="text-[11px] font-mono text-slate-500">Room Temp</div>
                    <div className="mt-1 text-lg font-mono font-semibold tabular-nums text-slate-900">
                      {currentTick.tempC.toFixed(1)}
                      <span className="text-xs font-normal text-slate-500 ml-1">°C</span>
                    </div>
                    <div className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-500">
                      {currentTick.tempF.toFixed(1)} °F
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                    <div className="text-[11px] font-mono text-slate-500">Humidity</div>
                    <div className="mt-1 text-lg font-mono font-semibold tabular-nums text-slate-900">
                      {currentTick.humidityPct.toFixed(0)}
                      <span className="text-xs font-normal text-slate-500 ml-1">%</span>
                    </div>
                    <div className="mt-0.5 text-[11px] font-mono text-slate-500">
                      Relative RH
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                    <div className="text-[11px] font-mono text-slate-500">Alert Gate</div>
                    <div
                      className={`mt-1 text-sm font-mono font-semibold ${
                        evaluation.alertActive ? 'text-red-700' : 'text-emerald-700'
                      }`}
                    >
                      {evaluation.alertActive ? '▲ TRIGGERED' : '● STANDBY'}
                    </div>
                    <div className="mt-0.5 text-[11px] font-mono text-slate-500">
                      ≥ Extreme Caution
                    </div>
                  </div>
                </div>
              </div>

              {/* Edge Decision Pipeline Strip */}
              <div className="mt-5 pt-4 border-t border-slate-200">
                <div className="text-xs font-medium text-slate-700 mb-2.5">
                  Edge Risk Pipeline Evaluation
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
                    <div className="font-mono text-[11px] text-slate-500">
                      1. Base NWS Category
                    </div>
                    <div className={`mt-1 font-mono font-semibold ${baseMeta.textClass}`}>
                      {baseMeta.glyph} {baseMeta.label}
                    </div>
                    <div className="mt-0.5 text-slate-600 font-mono tabular-nums">
                      HI = {evaluation.heatIndexF.toFixed(1)} °F
                    </div>
                  </div>

                  <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
                    <div className="font-mono text-[11px] text-slate-500">
                      2. Personal Risk Rule
                    </div>
                    <div
                      className={`mt-1 font-mono font-semibold ${
                        evaluation.triggeredCount > 0 ? 'text-amber-700' : 'text-slate-700'
                      }`}
                    >
                      {evaluation.triggeredCount > 0
                        ? `▲ +1 Level (${evaluation.triggeredCount} rule${evaluation.triggeredCount > 1 ? 's' : ''} met)`
                        : '● +0 Level (None met)'}
                    </div>
                    <div className="mt-0.5 text-slate-600 truncate">
                      {evaluation.triggers
                        .filter((t) => t.triggered)
                        .map((t) => t.label)
                        .join(', ') || 'All biometrics nominal'}
                    </div>
                  </div>

                  <div className={`p-3 rounded-md border ${finalMeta.bgClass} ${finalMeta.borderClass}`}>
                    <div className="font-mono text-[11px] text-slate-600">
                      3. Final Edge Status
                    </div>
                    <div className={`mt-1 font-mono font-semibold ${finalMeta.textClass}`}>
                      {finalMeta.glyph} {finalMeta.label}
                    </div>
                    <div className="mt-0.5 text-slate-700">
                      {evaluation.escalated
                        ? `Escalated from ${baseMeta.shortLabel}`
                        : 'Matches base NWS level'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Live Trajectory Chart */}
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-900">
                    Simulation Trajectory — Heat Index vs Air Temperature
                  </h3>
                  <p className="text-xs text-slate-500">
                    Hover or click anywhere along the timeline to inspect readings and jump playback.
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs font-mono text-slate-600 tabular-nums">
                  <span>t = {inspectedTick.minute}m</span>
                  <span className="text-blue-700 font-semibold">
                    HI: {inspectedTick.heatIndexF.toFixed(1)} °F
                  </span>
                  <span>Air: {inspectedTick.tempF.toFixed(1)} °F</span>
                  <span>Loss: {inspectedTick.weightLossPct.toFixed(2)}%</span>
                </div>
              </div>

              <div className="w-full overflow-x-auto">
                <svg
                  viewBox={`0 0 ${chartW} ${chartH}`}
                  className="w-full h-auto cursor-crosshair select-none"
                  onMouseMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const relX = ((e.clientX - rect.left) / rect.width) * chartW;
                    const clamped = Math.max(padL, Math.min(chartW - padR, relX));
                    const m = Math.round(((clamped - padL) / plotW) * maxMin);
                    setHoverMinute(m);
                  }}
                  onMouseLeave={() => setHoverMinute(null)}
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const relX = ((e.clientX - rect.left) / rect.width) * chartW;
                    const clamped = Math.max(padL, Math.min(chartW - padR, relX));
                    const m = Math.round(((clamped - padL) / plotW) * maxMin);
                    onSetMinute(m);
                  }}
                >
                  {/* NWS Threshold Bands */}
                  {[
                    { from: 70, to: 80, color: CATEGORY_META.NORMAL.bandColor, label: 'NORMAL' },
                    { from: 80, to: 90, color: CATEGORY_META.CAUTION.bandColor, label: 'CAUTION (80°F)' },
                    { from: 90, to: 103, color: CATEGORY_META.EXTREME_CAUTION.bandColor, label: 'EXTREME CAUTION (90°F)' },
                    { from: 103, to: 125, color: CATEGORY_META.DANGER.bandColor, label: 'DANGER (103°F)' },
                    { from: 125, to: 140, color: CATEGORY_META.EXTREME_DANGER.bandColor, label: 'EXTREME DANGER (125°F)' },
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
                          x={padL + 6}
                          y={yTop + 12}
                          fontSize="9"
                          fontFamily="IBM Plex Mono, monospace"
                          fill="#64748B"
                        >
                          {band.label}
                        </text>
                      </g>
                    );
                  })}

                  {/* Y-axis ticks */}
                  {[70, 80, 90, 103, 125, 140].map((val) => (
                    <text
                      key={val}
                      x={padL - 8}
                      y={yForF(val) + 3}
                      textAnchor="end"
                      fontSize="10"
                      fontFamily="IBM Plex Mono, monospace"
                      fill="#475569"
                    >
                      {val}°
                    </text>
                  ))}

                  {/* X-axis ticks */}
                  {[0, 10, 20, 30, 40].map((m) => {
                    if (m > room.durationMinutes) return null;
                    return (
                      <text
                        key={m}
                        x={xForMin(m)}
                        y={chartH - 10}
                        textAnchor="middle"
                        fontSize="10"
                        fontFamily="IBM Plex Mono, monospace"
                        fill="#475569"
                      >
                        {m}m
                      </text>
                    );
                  })}

                  {/* Full projected Heat Index path (faint dashed) */}
                  <path
                    d={hiPath}
                    fill="none"
                    stroke="#94A3B8"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                  />

                  {/* Air Temperature curve */}
                  <path
                    d={tempPath}
                    fill="none"
                    stroke="#64748B"
                    strokeWidth="1.5"
                  />

                  {/* Active elapsed Heat Index curve */}
                  <path
                    d={activeHiPath}
                    fill="none"
                    stroke="#2563EB"
                    strokeWidth="2.5"
                  />

                  {/* Current Playhead */}
                  <line
                    x1={xForMin(currentTick.minute)}
                    x2={xForMin(currentTick.minute)}
                    y1={padT}
                    y2={padT + plotH}
                    stroke="#0F172A"
                    strokeWidth="1.2"
                  />
                  <circle
                    cx={xForMin(currentTick.minute)}
                    cy={yForF(currentTick.heatIndexF)}
                    r="4.5"
                    fill="#2563EB"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />

                  {/* Hover probe line */}
                  {hoverMinute !== null && (
                    <line
                      x1={xForMin(hoverMinute)}
                      x2={xForMin(hoverMinute)}
                      y1={padT}
                      y2={padT + plotH}
                      stroke="#2563EB"
                      strokeWidth="1"
                      strokeDasharray="2 2"
                    />
                  )}
                </svg>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-5 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-4 h-0.5 bg-blue-600 inline-block" />
                  Heat Index (°F, elapsed)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-4 h-0.5 border-t border-dashed border-slate-400 inline-block" />
                  Projected Heat Index
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-4 h-0.5 bg-slate-500 inline-block" />
                  Room Air Temp (°F)
                </span>
              </div>
            </div>
          </div>

          {/* Right Deck: Controls & Dual-Terminal Output (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            {/* Playback & Parameter Control Deck */}
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-slate-600" aria-hidden="true" />
                  <h2 className="font-display text-sm font-semibold text-slate-900">
                    Virtual Scale &amp; Room Controls
                  </h2>
                </div>
                <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-md border border-slate-200">
                  {[1, 2, 5].map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => onChangeSpeed(spd)}
                      className={`px-2 py-1 text-[11px] font-mono rounded transition-colors cursor-pointer ${
                        speedMultiplier === spd
                          ? 'bg-white text-slate-900 font-semibold'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>

              {/* Playback Actions */}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onTogglePlay}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                      Pause Simulation
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      {currentMinute >= room.durationMinutes ? 'Replay' : 'Start Simulation'}
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onStepForward}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded-md hover:bg-slate-200/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <StepForward className="w-3.5 h-3.5" aria-hidden="true" />
                  Step +1m
                </button>

                <button
                  type="button"
                  onClick={onReset}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Reset
                </button>
              </div>

              {/* Timeline Scrubber */}
              <div className="mt-4">
                <div className="flex items-center justify-between text-xs mb-1">
                  <label htmlFor="sim-minute" className="font-medium text-slate-700">
                    Simulation Minute
                  </label>
                  <span className="font-mono tabular-nums text-slate-900">
                    {currentMinute} / {room.durationMinutes} min
                  </span>
                </div>
                <input
                  id="sim-minute"
                  type="range"
                  min={0}
                  max={room.durationMinutes}
                  step={1}
                  value={currentMinute}
                  onChange={(e) => onSetMinute(Number(e.target.value))}
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>

              {/* Biometric & Environmental Sliders */}
              <div className="mt-5 pt-4 border-t border-slate-200 space-y-3.5">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <label htmlFor="start-temp" className="text-slate-700">
                      Starting Room Temp
                    </label>
                    <span className="font-mono tabular-nums text-slate-900">
                      {room.startTempC.toFixed(1)} °C ({(room.startTempC * 1.8 + 32).toFixed(1)} °F)
                    </span>
                  </div>
                  <input
                    id="start-temp"
                    type="range"
                    min={24}
                    max={35}
                    step={0.5}
                    value={room.startTempC}
                    onChange={(e) =>
                      onUpdateRoom({ ...room, startTempC: Number(e.target.value) })
                    }
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <label htmlFor="start-rh" className="text-slate-700">
                      Starting Room Humidity
                    </label>
                    <span className="font-mono tabular-nums text-slate-900">
                      {room.startHumidityPct.toFixed(0)} % RH
                    </span>
                  </div>
                  <input
                    id="start-rh"
                    type="range"
                    min={25}
                    max={75}
                    step={1}
                    value={room.startHumidityPct}
                    onChange={(e) =>
                      onUpdateRoom({ ...room, startHumidityPct: Number(e.target.value) })
                    }
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <label htmlFor="baseline-weight" className="text-slate-700">
                      {activePatientId} Baseline Weight (Initial BMI {bmiInitial.toFixed(1)})
                    </label>
                    <span className="font-mono tabular-nums text-slate-900">
                      {patient.baselineWeightKg.toFixed(1)} kg
                    </span>
                  </div>
                  <input
                    id="baseline-weight"
                    type="range"
                    min={50}
                    max={130}
                    step={0.5}
                    value={patient.baselineWeightKg}
                    onChange={(e) =>
                      onUpdatePatient({
                        ...patient,
                        baselineWeightKg: Number(e.target.value),
                      })
                    }
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <label htmlFor="initial-water" className="text-slate-700">
                      {activePatientId} Initial Body Water
                    </label>
                    <span className="font-mono tabular-nums text-slate-900">
                      {patient.initialBodyWaterPct.toFixed(1)} %
                    </span>
                  </div>
                  <input
                    id="initial-water"
                    type="range"
                    min={42}
                    max={64}
                    step={0.5}
                    value={patient.initialBodyWaterPct}
                    onChange={(e) =>
                      onUpdatePatient({
                        ...patient,
                        initialBodyWaterPct: Number(e.target.value),
                      })
                    }
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <label htmlFor="fluid-loss-rate" className="text-slate-700">
                      {activePatientId} Sweat / Fluid Loss Rate
                    </label>
                    <span className="font-mono tabular-nums text-slate-900">
                      {(patient.fluidLossRateKgPerMin * 1000).toFixed(0)} g/min
                    </span>
                  </div>
                  <input
                    id="fluid-loss-rate"
                    type="range"
                    min={0.01}
                    max={0.10}
                    step={0.005}
                    value={patient.fluidLossRateKgPerMin}
                    onChange={(e) =>
                      onUpdatePatient({
                        ...patient,
                        fluidLossRateKgPerMin: Number(e.target.value),
                      })
                    }
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Simulated Terminal 1 & Terminal 2 Output */}
            <div className="bg-slate-900 text-slate-100 border border-slate-800 rounded-lg overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
                  <Terminal className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  <span>Edge CLI Monitor</span>
                </div>
                <div className="flex items-center gap-1">
                  {(
                    [
                      { id: 'both', label: 'Split' },
                      { id: 't1', label: 'Terminal 1' },
                      { id: 't2', label: 'Terminal 2' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setTerminalTab(tab.id)}
                      className={`px-2 py-1 text-[11px] font-mono rounded transition-colors cursor-pointer ${
                        terminalTab === tab.id
                          ? 'bg-slate-800 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 space-y-4 font-mono text-[11px] leading-relaxed">
                {(terminalTab === 'both' || terminalTab === 't1') && (
                  <div>
                    <div className="text-slate-400 mb-1.5">
                      $ python simulate.py scale{' '}
                      {activePatientId === 'P002' ? '--patient P002' : ''}
                    </div>
                    <div className="space-y-0.5 text-slate-300 max-h-32 overflow-y-auto tabular-nums">
                      {logSlice.map((entry) => (
                        <div key={`t1-${entry.minute}`}>
                          <span className="text-slate-500">
                            [t={String(entry.minute).padStart(2, '0')}m]
                          </span>{' '}
                          id={activePatientId} w={entry.weightKg.toFixed(2)}kg water=
                          {entry.bodyWaterPct.toFixed(1)}% bmi={entry.bmi.toFixed(1)} T=
                          {entry.tempC.toFixed(1)}°C RH={entry.humidityPct.toFixed(0)}%
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {(terminalTab === 'both' || terminalTab === 't2') && (
                  <div className={terminalTab === 'both' ? 'pt-3 border-t border-slate-800' : ''}>
                    <div className="text-slate-400 mb-1.5">
                      Terminal 2 — Edge Alert Processor (HI, Weight Loss, Status)
                    </div>
                    <div className="space-y-0.5 max-h-40 overflow-y-auto tabular-nums">
                      {logSlice.map((entry) => {
                        const statusColor =
                          entry.finalCategory === 'EXTREME_DANGER'
                            ? 'text-rose-400'
                            : entry.finalCategory === 'DANGER'
                            ? 'text-red-400'
                            : entry.finalCategory === 'EXTREME_CAUTION'
                            ? 'text-orange-400'
                            : entry.finalCategory === 'CAUTION'
                            ? 'text-amber-300'
                            : 'text-emerald-400';

                        return (
                          <div key={`t2-${entry.minute}`}>
                            <span className="text-slate-500">
                              [t={String(entry.minute).padStart(2, '0')}m]
                            </span>{' '}
                            HI={entry.heatIndexF.toFixed(1)}°F loss=
                            {entry.weightLossPct.toFixed(2)}% status=
                            <span className={`font-semibold ${statusColor}`}>
                              {entry.finalCategory}
                            </span>
                            {entry.escalated && (
                              <span className="text-amber-300"> (+1 personal)</span>
                            )}
                            {entry.alertActive && (
                              <span className="text-rose-400 font-semibold"> [ALERT]</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
