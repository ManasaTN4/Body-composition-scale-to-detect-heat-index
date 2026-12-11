export type RiskCategory =
  | 'NORMAL'
  | 'CAUTION'
  | 'EXTREME_CAUTION'
  | 'DANGER'
  | 'EXTREME_DANGER';

export const RISK_ORDER: RiskCategory[] = [
  'NORMAL',
  'CAUTION',
  'EXTREME_CAUTION',
  'DANGER',
  'EXTREME_DANGER',
];

export interface CategoryMeta {
  id: RiskCategory;
  label: string;
  shortLabel: string;
  glyph: string;
  minF: number;
  maxF: number | null;
  textClass: string;
  bgClass: string;
  borderClass: string;
  bandColor: string;
  strokeColor: string;
  isAlert: boolean;
  guidance: string;
}

export const CATEGORY_META: Record<RiskCategory, CategoryMeta> = {
  NORMAL: {
    id: 'NORMAL',
    label: 'NORMAL',
    shortLabel: 'Normal',
    glyph: '●',
    minF: 0,
    maxF: 80,
    textClass: 'text-emerald-700',
    bgClass: 'bg-emerald-50',
    borderClass: 'border-emerald-200',
    bandColor: 'rgba(16, 185, 129, 0.08)',
    strokeColor: '#059669',
    isAlert: false,
    guidance: 'Below NWS caution threshold (< 80 °F). Routine hydration.',
  },
  CAUTION: {
    id: 'CAUTION',
    label: 'CAUTION',
    shortLabel: 'Caution',
    glyph: '▲',
    minF: 80,
    maxF: 90,
    textClass: 'text-amber-700',
    bgClass: 'bg-amber-50',
    borderClass: 'border-amber-200',
    bandColor: 'rgba(245, 158, 11, 0.10)',
    strokeColor: '#D97706',
    isAlert: false,
    guidance: 'Fatigue possible with prolonged exposure (80–89.9 °F).',
  },
  EXTREME_CAUTION: {
    id: 'EXTREME_CAUTION',
    label: 'EXTREME_CAUTION',
    shortLabel: 'Extreme Caution',
    glyph: '▲',
    minF: 90,
    maxF: 103,
    textClass: 'text-orange-700',
    bgClass: 'bg-orange-50',
    borderClass: 'border-orange-200',
    bandColor: 'rgba(234, 88, 12, 0.11)',
    strokeColor: '#EA580C',
    isAlert: true,
    guidance: 'Heat stroke, cramps, or exhaustion possible (90–102.9 °F). Alert active.',
  },
  DANGER: {
    id: 'DANGER',
    label: 'DANGER',
    shortLabel: 'Danger',
    glyph: '◆',
    minF: 103,
    maxF: 125,
    textClass: 'text-red-700',
    bgClass: 'bg-red-50',
    borderClass: 'border-red-200',
    bandColor: 'rgba(220, 38, 38, 0.11)',
    strokeColor: '#DC2626',
    isAlert: true,
    guidance: 'Heat cramps and exhaustion likely; heat stroke possible (103–124.9 °F).',
  },
  EXTREME_DANGER: {
    id: 'EXTREME_DANGER',
    label: 'EXTREME_DANGER',
    shortLabel: 'Extreme Danger',
    glyph: '✖',
    minF: 125,
    maxF: null,
    textClass: 'text-rose-900',
    bgClass: 'bg-rose-100',
    borderClass: 'border-rose-300',
    bandColor: 'rgba(159, 18, 57, 0.13)',
    strokeColor: '#9F1239',
    isAlert: true,
    guidance: 'Heat stroke highly likely (≥ 125 °F). Immediate cooling intervention.',
  },
};

export function cToF(celsius: number): number {
  return (celsius * 9) / 5 + 32;
}

export function fToC(fahrenheit: number): number {
  return ((fahrenheit - 32) * 5) / 9;
}

/**
 * Computes US National Weather Service (NWS) Heat Index in °F
 * using Steadman's simple formula + Rothfusz full regression + NWS boundary adjustments.
 */
export function computeHeatIndexF(tempC: number, humidityPct: number): number {
  const T = cToF(tempC);
  const RH = Math.max(0, Math.min(100, humidityPct));

  // Steadman simple approximation
  const simpleHI = 0.5 * (T + 61.0 + (T - 68.0) * 1.2 + RH * 0.094);
  if ((simpleHI + T) / 2 < 80.0) {
    return (simpleHI + T) / 2;
  }

  // Rothfusz regression
  let hi =
    -42.379 +
    2.04901523 * T +
    10.14333127 * RH -
    0.22475541 * T * RH -
    0.00683783 * T * T -
    0.05481717 * RH * RH +
    0.00122874 * T * T * RH +
    0.00085282 * T * RH * RH -
    0.00000199 * T * T * RH * RH;

  // Low-humidity adjustment
  if (RH < 13 && T >= 80 && T <= 112) {
    const adj = ((13 - RH) / 4) * Math.sqrt((17 - Math.abs(T - 95)) / 17);
    hi -= adj;
  }

  // High-humidity adjustment
  if (RH > 85 && T >= 80 && T <= 87) {
    const adj = ((RH - 85) / 10) * ((87 - T) / 5);
    hi += adj;
  }

  return hi;
}

export function assignBaseCategory(heatIndexF: number): RiskCategory {
  if (heatIndexF >= 125) return 'EXTREME_DANGER';
  if (heatIndexF >= 103) return 'DANGER';
  if (heatIndexF >= 90) return 'EXTREME_CAUTION';
  if (heatIndexF >= 80) return 'CAUTION';
  return 'NORMAL';
}

export interface PersonalRiskTrigger {
  id: 'weight_loss' | 'body_water' | 'bmi';
  label: string;
  thresholdText: string;
  currentText: string;
  triggered: boolean;
}

export interface EdgeEvaluation {
  tempC: number;
  tempF: number;
  humidityPct: number;
  heatIndexF: number;
  heatIndexC: number;
  baseCategory: RiskCategory;
  finalCategory: RiskCategory;
  escalated: boolean;
  triggers: PersonalRiskTrigger[];
  triggeredCount: number;
  alertActive: boolean;
  weightLossPct: number;
}

export interface PatientProfile {
  id: string;
  label: string;
  baselineWeightKg: number;
  heightM: number;
  initialBodyWaterPct: number;
  fluidLossRateKgPerMin: number;
}

export const PATIENT_PRESETS: Record<string, PatientProfile> = {
  P001: {
    id: 'P001',
    label: 'P001 · Baseline Hydration & BMI',
    baselineWeightKg: 72.0,
    heightM: 1.75,
    initialBodyWaterPct: 56.5,
    fluidLossRateKgPerMin: 0.042,
  },
  P002: {
    id: 'P002',
    label: 'P002 · Low Body Water & Higher BMI',
    baselineWeightKg: 98.0,
    heightM: 1.73,
    initialBodyWaterPct: 48.2,
    fluidLossRateKgPerMin: 0.058,
  },
};

export function evaluateEdgeRisk(params: {
  tempC: number;
  humidityPct: number;
  baselineWeightKg: number;
  currentWeightKg: number;
  bodyWaterPct: number;
  bmi: number;
}): EdgeEvaluation {
  const {
    tempC,
    humidityPct,
    baselineWeightKg,
    currentWeightKg,
    bodyWaterPct,
    bmi,
  } = params;

  const tempF = cToF(tempC);
  const heatIndexF = computeHeatIndexF(tempC, humidityPct);
  const heatIndexC = fToC(heatIndexF);
  const baseCategory = assignBaseCategory(heatIndexF);

  const weightLossPct =
    baselineWeightKg > 0
      ? Math.max(0, ((baselineWeightKg - currentWeightKg) / baselineWeightKg) * 100)
      : 0;

  const triggers: PersonalRiskTrigger[] = [
    {
      id: 'weight_loss',
      label: 'Weight Loss',
      thresholdText: '≥ 2.0%',
      currentText: `${weightLossPct.toFixed(2)}%`,
      triggered: weightLossPct >= 2.0,
    },
    {
      id: 'body_water',
      label: 'Body Water',
      thresholdText: '< 50.0%',
      currentText: `${bodyWaterPct.toFixed(1)}%`,
      triggered: bodyWaterPct < 50.0,
    },
    {
      id: 'bmi',
      label: 'BMI',
      thresholdText: '≥ 30.0',
      currentText: `${bmi.toFixed(1)}`,
      triggered: bmi >= 30.0,
    },
  ];

  const triggeredCount = triggers.filter((t) => t.triggered).length;
  const escalated = triggeredCount > 0;

  const baseIdx = RISK_ORDER.indexOf(baseCategory);
  const finalIdx = escalated
    ? Math.min(RISK_ORDER.length - 1, baseIdx + 1)
    : baseIdx;
  const finalCategory = RISK_ORDER[finalIdx];

  return {
    tempC,
    tempF,
    humidityPct,
    heatIndexF,
    heatIndexC,
    baseCategory,
    finalCategory,
    escalated: escalated && finalIdx > baseIdx,
    triggers,
    triggeredCount,
    alertActive: CATEGORY_META[finalCategory].isAlert,
    weightLossPct,
  };
}

export interface SimulationTick {
  minute: number;
  tempC: number;
  tempF: number;
  humidityPct: number;
  weightKg: number;
  weightLossPct: number;
  bodyWaterPct: number;
  bmi: number;
  heatIndexF: number;
  heatIndexC: number;
  baseCategory: RiskCategory;
  finalCategory: RiskCategory;
  escalated: boolean;
  alertActive: boolean;
  triggeredRuleIds: string[];
}

export interface RoomConfig {
  startTempC: number;
  tempSlopeCPerMin: number;
  startHumidityPct: number;
  humiditySlopePctPerMin: number;
  durationMinutes: number;
}

export const DEFAULT_ROOM_CONFIG: RoomConfig = {
  startTempC: 27.5,
  tempSlopeCPerMin: 0.30,
  startHumidityPct: 48,
  humiditySlopePctPerMin: 1.15,
  durationMinutes: 40,
};

export function simulatePatientTick(
  minute: number,
  patient: PatientProfile,
  room: RoomConfig,
): SimulationTick {
  const tempC = Math.min(44, room.startTempC + room.tempSlopeCPerMin * minute);
  const humidityPct = Math.min(
    95,
    Math.max(15, room.startHumidityPct + room.humiditySlopePctPerMin * minute),
  );

  // Fluid loss reduces body weight and slightly lowers total body water percentage
  const fluidLostKg = Math.min(
    patient.baselineWeightKg * 0.06,
    patient.fluidLossRateKgPerMin * minute,
  );
  const currentWeightKg = Math.max(35, patient.baselineWeightKg - fluidLostKg);

  const initialWaterKg =
    patient.baselineWeightKg * (patient.initialBodyWaterPct / 100);
  const remainingWaterKg = Math.max(10, initialWaterKg - fluidLostKg);
  const bodyWaterPct = (remainingWaterKg / currentWeightKg) * 100;

  const bmi = currentWeightKg / (patient.heightM * patient.heightM);

  const evaluation = evaluateEdgeRisk({
    tempC,
    humidityPct,
    baselineWeightKg: patient.baselineWeightKg,
    currentWeightKg,
    bodyWaterPct,
    bmi,
  });

  return {
    minute,
    tempC,
    tempF: evaluation.tempF,
    humidityPct,
    weightKg: currentWeightKg,
    weightLossPct: evaluation.weightLossPct,
    bodyWaterPct,
    bmi,
    heatIndexF: evaluation.heatIndexF,
    heatIndexC: evaluation.heatIndexC,
    baseCategory: evaluation.baseCategory,
    finalCategory: evaluation.finalCategory,
    escalated: evaluation.escalated,
    alertActive: evaluation.alertActive,
    triggeredRuleIds: evaluation.triggers
      .filter((t) => t.triggered)
      .map((t) => t.id),
  };
}

export function generateFullSimulation(
  patient: PatientProfile,
  room: RoomConfig,
): SimulationTick[] {
  const ticks: SimulationTick[] = [];
  for (let m = 0; m <= room.durationMinutes; m++) {
    ticks.push(simulatePatientTick(m, patient, room));
  }
  return ticks;
}

export interface HumidityPoint {
  humidityPct: number;
  heatIndexF: number;
  heatIndexC: number;
  slopeFPerPct: number;
  baseCategory: RiskCategory;
  escalatedCategory: RiskCategory;
}

export function generate32CHumidityCurve(): HumidityPoint[] {
  const points: HumidityPoint[] = [];
  const tempC = 32.0;

  for (let rh = 10; rh <= 100; rh += 2) {
    const hiF = computeHeatIndexF(tempC, rh);
    const hiPrev = computeHeatIndexF(tempC, Math.max(10, rh - 2));
    const hiNext = computeHeatIndexF(tempC, Math.min(100, rh + 2));
    const span = rh === 10 || rh === 100 ? 2 : 4;
    const slopeFPerPct = (hiNext - hiPrev) / span;
    const baseCategory = assignBaseCategory(hiF);
    const baseIdx = RISK_ORDER.indexOf(baseCategory);
    const escalatedCategory =
      RISK_ORDER[Math.min(RISK_ORDER.length - 1, baseIdx + 1)];

    points.push({
      humidityPct: rh,
      heatIndexF: hiF,
      heatIndexC: fToC(hiF),
      slopeFPerPct,
      baseCategory,
      escalatedCategory,
    });
  }

  return points;
}
