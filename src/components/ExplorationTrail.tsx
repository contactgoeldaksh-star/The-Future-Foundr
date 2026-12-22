import React from 'react';
import { ArrowLeft, ChevronRight, Shuffle } from 'lucide-react';
import type { Article, ExplorationTrailStep } from '../types';

interface ExplorationTrailProps {
  trail: ExplorationTrailStep[];
  currentArticle: Article;
  onJumpToStep: (index: number) => void;
  onReturnPrevious: () => void;
  onStartNewRabbitHole: () => void;
  isStartingNew?: boolean;
}

export const ExplorationTrail: React.FC<ExplorationTrailProps> = ({
  trail,
  currentArticle,
  onJumpToStep,
  onReturnPrevious,
  onStartNewRabbitHole,
  isStartingNew = false,
}) => {
  if (trail.length === 0) return null;

  return (
    <nav
      aria-label="Rabbit Hole exploration path"
      className="border-b border-[#D5CCC0] bg-[#EFEAE0]/55"
    >
      <div className="max-w-[1160px] mx-auto px-5 sm:px-8 py-3 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onReturnPrevious}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7C2332] hover:text-[#1A1816] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.7} />
              Previous Article
            </button>
            <span aria-hidden="true" className="text-[#C9BFAE] text-xs">·</span>
            <span className="text-xs text-[#57524A] tabular-nums">
              Exploration path ({trail.length + 1} reads)
            </span>
          </div>

          <button
            type="button"
            onClick={onStartNewRabbitHole}
            disabled={isStartingNew}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1A1816] hover:text-[#7C2332] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Shuffle className="w-3.5 h-3.5" strokeWidth={1.6} />
            {isStartingNew ? 'Starting…' : 'New Rabbit Hole'}
          </button>
        </div>

        {/* Clean editorial breadcrumb trail */}
        <ol className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 text-xs">
          {trail.map((step, idx) => (
            <li key={`${step.article.id}-${idx}`} className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onJumpToStep(idx)}
                className="text-[#57524A] hover:text-[#7C2332] hover:underline transition-colors cursor-pointer max-w-[190px] truncate"
                title={`Return to: ${step.article.title}`}
              >
                {step.article.title}
              </button>
              <ChevronRight className="w-3.5 h-3.5 text-[#A89F91] shrink-0" strokeWidth={1.6} />
            </li>
          ))}
          <li className="text-[#1A1816] font-medium max-w-[220px] truncate shrink-0">
            {currentArticle.title}
          </li>
        </ol>
      </div>
    </nav>
  );
};
