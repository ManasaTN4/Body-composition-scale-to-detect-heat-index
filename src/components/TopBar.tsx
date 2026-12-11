import { Download } from 'lucide-react';

interface TopBarProps {
  onExportCsv: () => void;
}

export function TopBar({ onExportCsv }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-[1360px] mx-auto px-6 h-14 flex items-center justify-between gap-8">
        <a
          href="#simulation"
          className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          ThermoScale Edge Lab
        </a>

        <nav
          aria-label="Primary sections"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          <a
            href="#simulation"
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Simulation
          </a>
          <a
            href="#edge-logic"
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Edge Logic
          </a>
          <a
            href="#comparison"
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Patient Comparison
          </a>
          <a
            href="#humidity-plot"
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Humidity Plot
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export Lab CSV
          </button>
        </div>
      </div>
    </header>
  );
}
