import React, { useState } from 'react';
import { ChevronRight, RotateCcw } from 'lucide-react';
import type { CaseSimulation } from '../types';

interface CaseSimulationCardProps {
  simulation: CaseSimulation;
  compact?: boolean;
}

export const CaseSimulationCard: React.FC<CaseSimulationCardProps> = ({
  simulation,
  compact = false,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedOption = simulation.options.find((o) => o.id === selectedId) ?? null;

  return (
    <section
      aria-label="Optional Case Simulation"
      className={`border border-[#D5CCC0] bg-[#FCFBF8] ${compact ? 'p-6 sm:p-7' : 'p-6 sm:p-10'}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-[#E0D8CB]">
        <div className="flex items-center gap-2 text-xs text-[#7C2332] font-medium tracking-wide">
          <span>Optional Case Exercise</span>
          <span aria-hidden="true" className="text-[#C9BFAE]">·</span>
          <span className="text-[#767066] font-normal">No score, explore the trade-offs</span>
        </div>
        {selectedOption && (
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className="inline-flex items-center gap-1.5 text-xs text-[#57524A] hover:text-[#1A1816] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.6} />
            Compare another approach
          </button>
        )}
      </div>

      <h3 className={`mt-5 font-display text-[#1A1816] leading-tight ${compact ? 'text-2xl' : 'text-2xl sm:text-3xl'}`}>
        {simulation.prompt}
      </h3>
      <p className="mt-3 font-editorial text-[16px] leading-relaxed text-[#57524A] max-w-3xl">
        {simulation.context}
      </p>

      <div className="mt-6 space-y-2.5">
        {simulation.options.map((opt, idx) => {
          const isSelected = selectedId === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSelectedId(opt.id)}
              className={`w-full text-left border px-4 py-3.5 sm:px-5 sm:py-4 transition-colors cursor-pointer flex items-start justify-between gap-4 ${
                isSelected
                  ? 'border-[#7C2332] bg-[#7C2332]/[0.04]'
                  : 'border-[#E0D8CB] bg-[#F7F3EC]/50 hover:border-[#C9BFAE] hover:bg-[#F7F3EC]'
              }`}
            >
              <div className="flex items-baseline gap-3">
                <span className="text-xs tabular-nums font-medium text-[#7C2332] shrink-0">
                  {String.fromCharCode(65 + idx)}.
                </span>
                <span className="text-[15px] leading-snug text-[#1A1816] font-medium">
                  {opt.label}
                </span>
              </div>
              <ChevronRight
                className={`w-4 h-4 shrink-0 mt-0.5 transition-transform ${
                  isSelected ? 'text-[#7C2332] rotate-90' : 'text-[#767066]'
                }`}
                strokeWidth={1.6}
              />
            </button>
          );
        })}
      </div>

      {selectedOption && (
        <div className="mt-6 pt-6 border-t border-[#E0D8CB] animate-editorial-enter space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <p className="text-xs font-medium tracking-wide text-[#767066] mb-1.5">
                Immediate Trade-off
              </p>
              <p className="font-editorial text-[15.5px] leading-relaxed text-[#1A1816]">
                {selectedOption.tradeOffs}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium tracking-wide text-[#767066] mb-1.5">
                Second-Order Consequence
              </p>
              <p className="font-editorial text-[15.5px] leading-relaxed text-[#1A1816]">
                {selectedOption.secondOrderEffect}
              </p>
            </div>
          </div>

          <div className="border-t border-[#E0D8CB] pt-5">
            <p className="text-xs font-medium tracking-wide text-[#7C2332] mb-1.5">
              Editorial Verdict
            </p>
            <p className="font-editorial text-[16px] leading-relaxed text-[#1A1816] max-w-3xl">
              {simulation.editorialVerdict}
            </p>
          </div>
        </div>
      )}
    </section>
  );
};
