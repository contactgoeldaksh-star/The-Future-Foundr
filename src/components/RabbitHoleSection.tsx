import React from 'react';
import { ArrowRight, Loader2, Shuffle } from 'lucide-react';
import { CONNECTION_TYPE_LABEL } from '../data/rabbitHoleGraph';
import type { RabbitHoleLink } from '../types';

interface RabbitHoleSectionProps {
  links: RabbitHoleLink[];
  loadingLinks: boolean;
  openingLinkId: string | null;
  error: string | null;
  onFollowLink: (link: RabbitHoleLink) => void;
  onStartRandomRabbitHole: () => void;
  isStartingRandom?: boolean;
  sourceArticleIds?: Set<string>;
}

export const RabbitHoleSection: React.FC<RabbitHoleSectionProps> = ({
  links,
  loadingLinks,
  openingLinkId,
  error,
  onFollowLink,
  onStartRandomRabbitHole,
  isStartingRandom = false,
  sourceArticleIds,
}) => {
  return (
    <section
      aria-label="Go Down The Rabbit Hole"
      className="my-12 border border-[#D5CCC0] bg-[#EFEAE0]/45 p-6 sm:p-9"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#D5CCC0]">
        <div>
          <h2 className="font-display text-2xl sm:text-[28px] leading-tight text-[#1A1816]">
            Go Down The Rabbit Hole
          </h2>
          <p className="mt-1.5 font-editorial italic text-[15px] text-[#57524A]">
            One interesting idea should lead to another — follow a cross-disciplinary thread.
          </p>
        </div>

        <button
          type="button"
          onClick={onStartRandomRabbitHole}
          disabled={isStartingRandom || Boolean(openingLinkId)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7C2332] hover:text-[#1A1816] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Shuffle className="w-3.5 h-3.5" strokeWidth={1.6} />
          {isStartingRandom ? 'Finding thread…' : 'Random Rabbit Hole'}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-5 border border-[#7C2332]/35 bg-[#7C2332]/[0.04] px-4 py-3 text-xs text-[#5E1A25] leading-relaxed"
        >
          {error}
        </div>
      )}

      {loadingLinks && links.length === 0 ? (
        <div className="py-10 flex items-center justify-center gap-2.5 text-sm text-[#57524A] font-editorial">
          <Loader2 className="w-4 h-4 animate-spin text-[#7C2332]" />
          Tracing cross-disciplinary connections…
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-0">
          {links.map((link) => {
            const isOpening = openingLinkId === link.id;
            const isInLibrary = Boolean(
              link.targetArticleId && sourceArticleIds?.has(link.targetArticleId)
            );
            const typeLabel = CONNECTION_TYPE_LABEL[link.connectionType] || 'Connected Idea';

            return (
              <button
                key={link.id}
                type="button"
                disabled={Boolean(openingLinkId) || isStartingRandom}
                onClick={() => onFollowLink(link)}
                className="group text-left py-6 border-b border-[#D5CCC0] last:border-b-0 md:[&:nth-last-child(2):nth-child(odd)]:border-b-0 flex flex-col justify-between gap-4 cursor-pointer disabled:opacity-60 transition-opacity"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-[#767066]">
                    <span className="font-medium text-[#7C2332]">{link.connectionBridge}</span>
                    <span aria-hidden="true">·</span>
                    <span>{typeLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{link.readingTimeMinutes} min</span>
                  </div>

                  <h3 className="mt-2 font-display text-[19px] sm:text-[20px] leading-[1.26] text-[#1A1816] group-hover:text-[#7C2332] transition-colors">
                    {link.title}
                  </h3>

                  <p className="mt-2 font-editorial text-[14.5px] leading-relaxed text-[#2A2622]">
                    {link.teaser}
                  </p>

                  {link.connectionExplanation && (
                    <p className="mt-2.5 text-xs leading-relaxed text-[#57524A]">
                      <span className="font-medium text-[#1A1816]">Connection:</span>{' '}
                      {link.connectionExplanation}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 text-xs pt-1">
                  <span className="text-[#767066]">
                    {link.category.split('&')[0].trim()} · {link.region}
                    {isInLibrary ? ' · In Library' : ''}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#1A1816] group-hover:text-[#7C2332] transition-colors whitespace-nowrap shrink-0">
                    {isOpening ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Opening…
                      </>
                    ) : (
                      <>
                        Follow
                        <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" strokeWidth={1.7} />
                      </>
                    )}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};
