import { useState, useMemo } from 'react';
import {
  CATEGORY_META,
  RISK_ORDER,
  evaluateEdgeRisk,
} from '../lib/heatIndex';

export function EdgeLogicSection() {
  const [testTempC, setTestTempC] = useState(32.0);
  const [testHumidity, setTestHumidity] = useState(55);
  const [testWeightLossPct, setTestWeightLossPct] = useState(1.2);
  const [testBodyWaterPct, setTestBodyWaterPct] = useState(53.0);
  const [testBmi, setTestBmi] = useState(24.5);

  const testEval = useMemo(() => {
    const baseline = 80.0;
    const currentWeight = baseline * (1 - testWeightLossPct / 100);
    return evaluateEdgeRisk({
      tempC: testTempC,
      humidityPct: testHumidity,
      baselineWeightKg: baseline,
      currentWeightKg: currentWeight,
      bodyWaterPct: testBodyWaterPct,
      bmi: testBmi,
    });
  }, [testTempC, testHumidity, testWeightLossPct, testBodyWaterPct, testBmi]);

  const baseMeta = CATEGORY_META[testEval.baseCategory];
  const finalMeta = CATEGORY_META[testEval.finalCategory];

  return (
    <section id="edge-logic" className="py-12 border-b border-slate-200 bg-white">
      <div className="max-w-[1360px] mx-auto px-6">
        <div className="max-w-2xl mb-8">
          <div className="text-xs font-mono text-slate-500 mb-1.5">
            Steps 02–04 · Edge Decision Rules
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            NWS Heat Index Categories &amp; Personal Risk Escalation
          </h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            The edge node first maps room temperature and humidity to a base US National Weather Service category, then raises the category by one level when any personal biometric cut-off is crossed.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: NWS Threshold Reference Table (6 cols) */}
          <div className="lg:col-span-6 border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                US NWS Heat Index Category Thresholds
              </h3>
              <span className="text-xs font-mono text-slate-500">Unit: °F</span>
            </div>

            <div className="divide-y divide-slate-200">
              {RISK_ORDER.map((cat) => {
                const meta = CATEGORY_META[cat];
                const rangeLabel =
                  meta.maxF === null
                    ? `≥ ${meta.minF} °F`
                    : meta.minF === 0
                    ? `< ${meta.maxF} °F`
                    : `${meta.minF} – ${meta.maxF - 0.1} °F`;

                return (
                  <div
                    key={cat}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-mono font-semibold w-40 shrink-0 ${meta.textClass}`}
                      >
                        <span>{meta.glyph}</span>
                        <span>{meta.label}</span>
                      </span>
                      <span className="text-xs font-mono tabular-nums text-slate-700 w-24 shrink-0">
                        {rangeLabel}
                      </span>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-3 text-xs">
                      <span className="text-slate-600">{meta.guidance}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 text-xs text-slate-600">
              <span className="font-mono font-semibold text-slate-800">Alert Rule:</span>{' '}
              An alert is emitted whenever the final personalized status reaches{' '}
              <span className="font-mono font-semibold text-orange-700">
                EXTREME_CAUTION
              </span>{' '}
              or higher.
            </div>
          </div>

          {/* Right: Interactive Edge Rule Sandbox (6 cols) */}
          <div className="lg:col-span-6 border border-slate-200 rounded-lg p-5 bg-slate-50/50">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Interactive Edge Rule Calculator
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Test how personal cut-offs elevate the base NWS status by +1 level.
                </p>
              </div>
              <div className="text-right font-mono tabular-nums">
                <span className="text-xs text-slate-500 block">Calculated HI</span>
                <span className="text-base font-bold text-slate-900">
                  {testEval.heatIndexF.toFixed(1)} °F ({testEval.heatIndexC.toFixed(1)} °C)
                </span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor="calc-temp" className="text-slate-700">
                    Air Temperature
                  </label>
                  <span className="font-mono tabular-nums text-slate-900">
                    {testTempC.toFixed(1)} °C ({testEval.tempF.toFixed(1)} °F)
                  </span>
                </div>
                <input
                  id="calc-temp"
                  type="range"
                  min={25}
                  max={42}
                  step={0.5}
                  value={testTempC}
                  onChange={(e) => setTestTempC(Number(e.target.value))}
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor="calc-rh" className="text-slate-700">
                    Relative Humidity
                  </label>
                  <span className="font-mono tabular-nums text-slate-900">
                    {testHumidity} %
                  </span>
                </div>
                <input
                  id="calc-rh"
                  type="range"
                  min={15}
                  max={95}
                  step={1}
                  value={testHumidity}
                  onChange={(e) => setTestHumidity(Number(e.target.value))}
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor="calc-loss" className="text-slate-700">
                    Weight Loss (≥ 2.0% triggers)
                  </label>
                  <span
                    className={`font-mono tabular-nums ${
                      testWeightLossPct >= 2.0
                        ? 'text-red-700 font-semibold'
                        : 'text-slate-900'
                    }`}
                  >
                    {testWeightLossPct.toFixed(1)} %
                  </span>
                </div>
                <input
                  id="calc-loss"
                  type="range"
                  min={0}
                  max={5}
                  step={0.1}
                  value={testWeightLossPct}
                  onChange={(e) => setTestWeightLossPct(Number(e.target.value))}
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor="calc-water" className="text-slate-700">
                    Body Water (&lt; 50% triggers)
                  </label>
                  <span
                    className={`font-mono tabular-nums ${
                      testBodyWaterPct < 50.0
                        ? 'text-red-700 font-semibold'
                        : 'text-slate-900'
                    }`}
                  >
                    {testBodyWaterPct.toFixed(1)} %
                  </span>
                </div>
                <input
                  id="calc-water"
                  type="range"
                  min={40}
                  max={65}
                  step={0.5}
                  value={testBodyWaterPct}
                  onChange={(e) => setTestBodyWaterPct(Number(e.target.value))}
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>

              <div className="sm:col-span-2">
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor="calc-bmi" className="text-slate-700">
                    BMI (≥ 30.0 triggers)
                  </label>
                  <span
                    className={`font-mono tabular-nums ${
                      testBmi >= 30.0 ? 'text-red-700 font-semibold' : 'text-slate-900'
                    }`}
                  >
                    {testBmi.toFixed(1)} kg/m²
                  </span>
                </div>
                <input
                  id="calc-bmi"
                  type="range"
                  min={18}
                  max={40}
                  step={0.5}
                  value={testBmi}
                  onChange={(e) => setTestBmi(Number(e.target.value))}
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>
            </div>

            {/* Sandbox Result Output */}
            <div className="mt-5 pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 bg-white border border-slate-200 rounded-md">
                <div className="text-[11px] font-mono text-slate-500">
                  Base NWS Category
                </div>
                <div className={`mt-1 text-sm font-mono font-semibold ${baseMeta.textClass}`}>
                  {baseMeta.glyph} {baseMeta.label}
                </div>
              </div>
              <div className={`p-3 rounded-md border ${finalMeta.bgClass} ${finalMeta.borderClass}`}>
                <div className="text-[11px] font-mono text-slate-600">
                  Final Personalized Status
                </div>
                <div className={`mt-1 text-sm font-mono font-semibold ${finalMeta.textClass}`}>
                  {finalMeta.glyph} {finalMeta.label}
                </div>
              </div>
            </div>

            <p className="mt-3 text-xs text-slate-500">
              Teaching assumption notice: Personal cut-offs (weight loss ≥ 2%, body water &lt; 50%, BMI ≥ 30) are instructional parameters for edge logic, not clinical diagnostic limits.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
