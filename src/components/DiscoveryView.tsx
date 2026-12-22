import React from 'react';
import { ArrowRight, Bookmark, BookmarkCheck, BookOpen, Loader2, Shuffle } from 'lucide-react';
import type { Article } from '../types';

interface DiscoveryViewProps {
  article: Article | null;
  sourceLabel: string | null;
  isLoading: boolean;
  isStartingRabbitHole: boolean;
  error: string | null;
  isBookmarked: boolean;
  onDrawAnother: (mode: 'live' | 'archive') => void;
  onStartRandomRabbitHole: () => void;
  onOpenFullReader: (article: Article) => void;
  onToggleBookmark: (article: Article) => void;
}

export const DiscoveryView: React.FC<DiscoveryViewProps> = ({
  article,
  sourceLabel,
  isLoading,
  isStartingRabbitHole,
  error,
  isBookmarked,
  onDrawAnother,
  onStartRandomRabbitHole,
  onOpenFullReader,
  onToggleBookmark,
}) => {
  return (
    <div className="max-w-[920px] mx-auto px-5 sm:px-8 pt-10 pb-24 animate-editorial-enter">
      <header className="pb-7 border-b border-[#1A1816] flex flex-col sm:flex-row sm:items-end justify-between gap-5">
        <div>
          <p className="text-xs font-medium tracking-wide text-[#7C2332] mb-2">
            Random Discovery
          </p>
          <h1 className="font-display text-3xl sm:text-4xl text-[#1A1816]">
            Flip to an Unexpected Page
          </h1>
          <p className="mt-2 font-editorial text-[16px] text-[#57524A] max-w-xl">
            Pull one unscripted business story, experiment, or strategic lens — or launch a connected chain down The Rabbit Hole.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onStartRandomRabbitHole}
            disabled={isStartingRabbitHole || isLoading}
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#1A1816] text-[#1A1816] text-xs font-medium hover:border-[#7C2332] hover:text-[#7C2332] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isStartingRabbitHole ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Opening Chain…
              </>
            ) : (
              <>
                Random Rabbit Hole
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.6} />
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onDrawAnother('live')}
            disabled={isLoading || isStartingRabbitHole}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1A1816] text-[#F7F3EC] text-xs font-medium hover:bg-[#7C2332] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Turning Page…
              </>
            ) : (
              <>
                <Shuffle className="w-3.5 h-3.5" strokeWidth={1.6} />
                Another Discovery
              </>
            )}
          </button>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="mt-6 border border-[#7C2332]/40 bg-[#7C2332]/[0.05] px-4 py-3 text-xs text-[#5E1A25] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => onDrawAnother('archive')}
            className="font-medium underline cursor-pointer whitespace-nowrap shrink-0"
          >
            Draw from Saved Library
          </button>
        </div>
      )}

      {isLoading && !article ? (
        <div className="py-24 text-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#7C2332] mx-auto mb-3" />
          <p className="font-editorial text-[16px] text-[#57524A]">
            Selecting an overlooked story across the sixteen disciplines…
          </p>
        </div>
      ) : article ? (
        <article className="mt-10 border border-[#D5CCC0] bg-[#FCFBF8] p-7 sm:p-11 animate-editorial-enter">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-[#E0D8CB]">
            <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#767066]">
              <span className="text-[#7C2332] font-medium">{article.category}</span>
              <span aria-hidden="true">·</span>
              <span>{article.region}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{article.readingTimeMinutes} min read</span>
              {sourceLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{sourceLabel}</span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => onToggleBookmark(article)}
              className={`inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                isBookmarked ? 'text-[#7C2332]' : 'text-[#57524A] hover:text-[#1A1816]'
              }`}
            >
              {isBookmarked ? (
                <>
                  <BookmarkCheck className="w-4 h-4" strokeWidth={1.7} />
                  Saved
                </>
              ) : (
                <>
                  <Bookmark className="w-4 h-4" strokeWidth={1.6} />
                  Save
                </>
              )}
            </button>
          </div>

          <h2 className="mt-6 font-display text-3xl sm:text-[38px] leading-[1.15] text-[#1A1816]">
            {article.title}
          </h2>
          {article.subtitle && (
            <p className="mt-4 font-editorial text-lg leading-relaxed text-[#57524A]">
              {article.subtitle}
            </p>
          )}

          <div className="mt-8 space-y-6 max-w-[66ch]">
            {article.sections.map((section, idx) => (
              <section key={section.heading + idx}>
                <h3 className="font-display text-lg text-[#1A1816] mb-2">{section.heading}</h3>
                <p
                  className={`font-editorial text-[16.5px] leading-[1.75] text-[#2A2622] ${
                    idx === 0 ? 'editorial-drop-cap' : ''
                  }`}
                >
                  {section.body}
                </p>
              </section>
            ))}
          </div>

          {article.finalInsight && (
            <blockquote className="mt-9 pt-6 border-t border-[#E0D8CB]">
              <p className="font-display italic text-xl sm:text-2xl text-[#1A1816] leading-snug">
                “{article.finalInsight}”
              </p>
            </blockquote>
          )}

          <div className="mt-8 pt-6 border-t border-[#E0D8CB] flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => onOpenFullReader(article)}
              className="inline-flex items-center gap-2 text-xs font-medium text-[#7C2332] hover:text-[#1A1816] cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4" strokeWidth={1.6} />
              Open Full View & Rabbit Hole Connections →
            </button>

            <button
              type="button"
              onClick={() => onDrawAnother('archive')}
              className="text-xs text-[#767066] hover:text-[#1A1816] cursor-pointer whitespace-nowrap"
            >
              Try an edition archive pick
            </button>
          </div>
        </article>
      ) : null}
    </div>
  );
};
