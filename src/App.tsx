import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  DEFAULT_ROOM_CONFIG,
  PATIENT_PRESETS,
  PatientProfile,
  RoomConfig,
  generate32CHumidityCurve,
  generateFullSimulation,
} from './lib/heatIndex';
import { TopBar } from './components/TopBar';
import { VirtualScaleStage } from './components/VirtualScaleStage';
import { EdgeLogicSection } from './components/EdgeLogicSection';
import { PatientComparisonSection } from './components/PatientComparisonSection';
import { HumidityPlotSection } from './components/HumidityPlotSection';

const STORAGE_NOTE_KEY = 'thermoscale_student_trend_note';

export default function App() {
  const [activePatientId, setActivePatientId] = useState<string>('P001');
  const [p001, setP001] = useState<PatientProfile>(PATIENT_PRESETS.P001);
  const [p002, setP002] = useState<PatientProfile>(PATIENT_PRESETS.P002);
  const [room, setRoom] = useState<RoomConfig>(DEFAULT_ROOM_CONFIG);

  const [currentMinute, setCurrentMinute] = useState<number>(14);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speedMultiplier, setSpeedMultiplier] = useState<number>(1);

  const [studentNote, setStudentNote] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_NOTE_KEY) ?? '';
    } catch {
      return '';
    }
  });

  const handleStudentNoteChange = useCallback((note: string) => {
    setStudentNote(note);
    try {
      localStorage.setItem(STORAGE_NOTE_KEY, note);
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const activePatient = activePatientId === 'P001' ? p001 : p002;
  const setActivePatient = useCallback(
    (updated: PatientProfile) => {
      if (activePatientId === 'P001') {
        setP001(updated);
      } else {
        setP002(updated);
      }
    },
    [activePatientId],
  );

  const ticks = useMemo(
    () => generateFullSimulation(activePatient, room),
    [activePatient, room],
  );

  // Playback timer
  useEffect(() => {
    if (!isPlaying) return;
    const intervalMs = Math.round(700 / speedMultiplier);
    const timer = window.setInterval(() => {
      setCurrentMinute((prev) => {
        if (prev >= room.durationMinutes) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [isPlaying, speedMultiplier, room.durationMinutes]);

  const handleTogglePlay = useCallback(() => {
    if (currentMinute >= room.durationMinutes) {
      setCurrentMinute(0);
      setIsPlaying(true);
    } else {
      setIsPlaying((p) => !p);
    }
  }, [currentMinute, room.durationMinutes]);

  const handleStepForward = useCallback(() => {
    setIsPlaying(false);
    setCurrentMinute((m) => Math.min(room.durationMinutes, m + 1));
  }, [room.durationMinutes]);

  const handleReset = useCallback(() => {
    setIsPlaying(false);
    setCurrentMinute(0);
  }, []);

  const handleJumpToSection = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleExportCsv = useCallback(() => {
    const p1Ticks = generateFullSimulation(p001, room);
    const p2Ticks = generateFullSimulation(p002, room);
    const curve32 = generate32CHumidityCurve();

    const lines: string[] = [];
    lines.push('SECTION 1: SIMULATION COMPARISON (P001 vs P002)');
    lines.push(
      'Minute,Temp_C,Temp_F,Humidity_Pct,HeatIndex_F,P001_Weight_kg,P001_Loss_Pct,P001_Water_Pct,P001_BMI,P001_Status,P002_Weight_kg,P002_Loss_Pct,P002_Water_Pct,P002_BMI,P002_Status',
    );

    for (let i = 0; i < p1Ticks.length; i++) {
      const a = p1Ticks[i];
      const b = p2Ticks[i];
      lines.push(
        [
          a.minute,
          a.tempC.toFixed(2),
          a.tempF.toFixed(2),
          a.humidityPct.toFixed(1),
          a.heatIndexF.toFixed(2),
          a.weightKg.toFixed(2),
          a.weightLossPct.toFixed(2),
          a.bodyWaterPct.toFixed(2),
          a.bmi.toFixed(2),
          a.finalCategory,
          b.weightKg.toFixed(2),
          b.weightLossPct.toFixed(2),
          b.bodyWaterPct.toFixed(2),
          b.bmi.toFixed(2),
          b.finalCategory,
        ].join(','),
      );
    }

    lines.push('');
    lines.push('SECTION 2: 32 C HEAT INDEX VS HUMIDITY CURVE');
    lines.push('Humidity_Pct,HeatIndex_F,HeatIndex_C,Slope_F_per_Pct,Base_Category,Escalated_Category');
    for (const pt of curve32) {
      lines.push(
        [
          pt.humidityPct,
          pt.heatIndexF.toFixed(2),
          pt.heatIndexC.toFixed(2),
          pt.slopeFPerPct.toFixed(3),
          pt.baseCategory,
          pt.escalatedCategory,
        ].join(','),
      );
    }

    if (studentNote.trim().length > 0) {
      lines.push('');
      lines.push('SECTION 3: STUDENT TREND EXPLANATION');
      lines.push(`"${studentNote.replace(/"/g, '""')}"`);
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `case-study-3-heat-index-${activePatientId.toLowerCase()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [p001, p002, room, studentNote, activePatientId]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar onExportCsv={handleExportCsv} />

      <main className="flex-1">
        <VirtualScaleStage
          activePatientId={activePatientId}
          onSelectPatient={setActivePatientId}
          patient={activePatient}
          onUpdatePatient={setActivePatient}
          room={room}
          onUpdateRoom={setRoom}
          ticks={ticks}
          currentMinute={currentMinute}
          onSetMinute={(m) => {
            setIsPlaying(false);
            setCurrentMinute(m);
          }}
          isPlaying={isPlaying}
          onTogglePlay={handleTogglePlay}
          onStepForward={handleStepForward}
          onReset={handleReset}
          speedMultiplier={speedMultiplier}
          onChangeSpeed={setSpeedMultiplier}
          onJumpToSection={handleJumpToSection}
        />

        <EdgeLogicSection />

        <PatientComparisonSection
          p001={p001}
          p002={p002}
          onUpdateP001={setP001}
          onUpdateP002={setP002}
          room={room}
          currentMinute={currentMinute}
          onSetMinute={(m) => {
            setIsPlaying(false);
            setCurrentMinute(m);
          }}
        />

        <HumidityPlotSection
          studentNote={studentNote}
          onChangeStudentNote={handleStudentNoteChange}
        />
      </main>

      <footer className="bg-slate-50 border-t border-slate-200 py-6">
        <div className="max-w-[1360px] mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>
            ThermoScale Edge Lab · Case Study III: Body Composition Scale &amp; NWS Heat Index
          </span>
          <span>
            Educational simulation — personal risk cut-offs are teaching assumptions, not clinical limits.
          </span>
        </div>
      </footer>
    </div>
  );
}
