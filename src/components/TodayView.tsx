import React, { useMemo, useState } from 'react';
import { Bookmark, BookmarkCheck, Loader2, RefreshCw, Shuffle } from 'lucide-react';
import { PERMANENT_CATEGORIES, getImageForCategory } from '../data/categories';
import type { Article, Edition } from '../types';
import { CaseSimulationCard } from './CaseSimulationCard';
import { EditorialImage } from './EditorialImage';

interface TodayViewProps {
  edition: Edition;
  bookmarkedIds: Set<string>;
  isGenerating: boolean;
  generationError: string | null;
  onGenerateLiveEdition: () => void;
  onOpenArticle: (article: Article) => void;
  onToggleBookmark: (article: Article) => void;
  onGoToDiscover: () => void;
  onStartRandomRabbitHole: () => void;
}

type FeedFilter = 'all' | 'India' | 'International' | 'FEATURE' | 'INSIGHT' | 'DISCOVERY';

export const TodayView: React.FC<TodayViewProps> = ({
  edition,
  bookmarkedIds,
  isGenerating,
  generationError,
  onGenerateLiveEdition,
  onOpenArticle,
  onToggleBookmark,
  onGoToDiscover,
  onStartRandomRabbitHole,
}) => {
  const [filter, setFilter] = useState<FeedFilter>('all');

  const leadArticle = useMemo(() => {
    return (
      edition.articles.find((a) => a.imageUrl && a.format === 'FEATURE') ||
      edition.articles.find((a) => a.format === 'FEATURE') ||
      edition.articles[0]
    );
  }, [edition.articles]);

  const secondaryFeatures = useMemo(() => {
    return edition.articles
      .filter((a) => a.id !== leadArticle?.id && (a.imageUrl || a.format === 'FEATURE'))
      .slice(0, 3);
  }, [edition.articles, leadArticle]);

  const embeddedSimulation = useMemo(() => {
    return edition.articles.find((a) => Boolean(a.caseSimulation))?.caseSimulation ?? null;
  }, [edition.articles]);

  const filteredArticles = useMemo(() => {
    const ordered = PERMANENT_CATEGORIES.map((cat) =>
      edition.articles.find((a) => a.categorySlug === cat.slug)
    ).filter((a): a is Article => Boolean(a));

    const extras = edition.articles.filter(
      (a) => !ordered.some((o) => o.id === a.id)
    );
    const fullList = [...ordered, ...extras];

    if (filter === 'all') return fullList;
    if (filter === 'India') return fullList.filter((a) => a.region === 'India');
    if (filter === 'International') {
      return fullList.filter((a) => a.region === 'International' || a.region === 'Global');
    }
    return fullList.filter((a) => a.format === filter);
  }, [edition.articles, filter]);

  const regionSplit = useMemo(() => {
    const india = edition.articles.filter((a) => a.region === 'India').length;
    const intl = edition.articles.length - india;
    return { india, intl };
  }, [edition.articles]);

  const renderSaveIcon = (article: Article) => {
    const saved = bookmarkedIds.has(article.id);
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleBookmark(article);
        }}
        aria-label={saved ? 'Remove bookmark' : 'Save article'}
        title={saved ? 'Saved to Bookmarks' : 'Save to Bookmarks'}
        className={`p-1.5 transition-colors cursor-pointer shrink-0 ${
          saved ? 'text-[#7C2332]' : 'text-[#767066] hover:text-[#1A1816]'
        }`}
      >
        {saved ? (
          <BookmarkCheck className="w-4 h-4" strokeWidth={1.7} />
        ) : (
          <Bookmark className="w-4 h-4" strokeWidth={1.6} />
        )}
      </button>
    );
  };

  return (
    <div className="max-w-[1200px] mx-auto px-5 sm:px-8 pb-24 animate-editorial-enter">
      {/* Masthead Strip */}
      <section className="pt-8 pb-6 border-b border-[#1A1816]">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#57524A]">
              <span className="font-semibold text-[#1A1816] tabular-nums">
                Edition {String(edition.editionNumber).padStart(3, '0')}
              </span>
              <span aria-hidden="true" className="text-[#C9BFAE]">·</span>
              <span>{edition.displayDate}</span>
              <span aria-hidden="true" className="text-[#C9BFAE]">·</span>
              <span className="tabular-nums">
                {edition.articles.length} categories · {regionSplit.india} India / {regionSplit.intl} Global
              </span>
              <span aria-hidden="true" className="text-[#C9BFAE]">·</span>
              <span className={edition.isSample ? 'text-[#7C2332] font-medium' : 'text-[#57524A]'}>
                {edition.isSample ? 'Curated Reference Edition' : 'Live Researched Edition'}
              </span>
            </div>
            <p className="mt-2 font-editorial italic text-[15px] text-[#57524A]">
              A curious mind is a competitive advantage.
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={onGenerateLiveEdition}
              disabled={isGenerating}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#1A1816] text-[#F7F3EC] hover:bg-[#7C2332] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Composing Edition…
                </>
              ) : (
                <>
                  <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.6} />
                  {edition.isSample ? 'Generate Live Edition' : 'Refresh Live Edition'}
                </>
              )}
            </button>
          </div>
        </div>

        {generationError && (
          <div
            role="alert"
            className="mt-4 border border-[#7C2332]/40 bg-[#7C2332]/[0.05] px-4 py-3 text-xs text-[#5E1A25] leading-relaxed"
          >
            {generationError}
          </div>
        )}
      </section>

      {/* Edition Headline + Lead Story Hero Split */}
      {leadArticle && (
        <section className="py-10 sm:py-12 border-b border-[#E0D8CB]">
          <div className="mb-7 max-w-4xl">
            <p className="text-xs font-medium tracking-wide text-[#7C2332] mb-2">
              Today’s Lead Thesis
            </p>
            <h1 className="font-display text-[clamp(2.1rem,4.4vw,3.5rem)] leading-[1.08] tracking-[-0.02em] text-[#1A1816]">
              {edition.headline}
            </h1>
          </div>

          <div
            onClick={() => onOpenArticle(leadArticle)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpenArticle(leadArticle);
              }
            }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch group cursor-pointer"
          >
            <div className="lg:col-span-7 flex flex-col">
              <EditorialImage
                src={leadArticle.imageUrl || getImageForCategory(leadArticle.categorySlug, true)?.url}
                alt={leadArticle.title}
                caption={leadArticle.imageCaption}
                aspectClass="aspect-[16/10]"
                className="w-full"
                priority
              />
            </div>

            <div className="lg:col-span-5 flex flex-col justify-between py-1">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#767066]">
                    <span className="text-[#7C2332] font-medium">{leadArticle.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{leadArticle.region}</span>
                  </div>
                  {renderSaveIcon(leadArticle)}
                </div>

                <h2 className="mt-3 font-display text-2xl sm:text-[31px] leading-[1.18] text-[#1A1816] group-hover:text-[#7C2332] transition-colors">
                  {leadArticle.title}
                </h2>

                <p className="mt-4 font-editorial text-[16.5px] leading-relaxed text-[#57524A]">
                  {leadArticle.subtitle}
                </p>

                <p className="mt-5 font-editorial text-[15px] leading-relaxed text-[#2A2622] line-clamp-4">
                  {leadArticle.sections[0]?.body}
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-[#E0D8CB] flex items-center justify-between text-xs text-[#57524A]">
                <span className="tabular-nums">Feature · {leadArticle.readingTimeMinutes} min read</span>
                <span className="font-medium text-[#1A1816] group-hover:text-[#7C2332] transition-colors">
                  Read Essay →
                </span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Editor's Introduction Band */}
      <section className="py-9 border-b border-[#E0D8CB]">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          <div className="md:col-span-3">
            <p className="text-xs font-semibold tracking-wide text-[#57524A]">
              Editor’s Note
            </p>
            <p className="mt-1 text-xs text-[#767066]">
              Read at your own pace
            </p>
          </div>
          <p className="md:col-span-9 font-editorial text-[17.5px] leading-[1.7] text-[#2A2622] max-w-[68ch]">
            {edition.editorIntro}
          </p>
        </div>
      </section>

      {/* Secondary Features (3-column asymmetric magazine shelf) */}
      {secondaryFeatures.length > 0 && (
        <section className="py-12 border-b border-[#E0D8CB]">
          <div className="flex items-baseline justify-between gap-4 mb-8">
            <h2 className="font-display text-2xl sm:text-[28px] text-[#1A1816]">
              Featured Dispatches
            </h2>
            <span className="text-xs text-[#767066]">Deep multidisciplinary reads</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
            {secondaryFeatures.map((art) => {
              const fallbackImg = getImageForCategory(art.categorySlug, false);
              return (
                <article
                  key={art.id}
                  onClick={() => onOpenArticle(art)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenArticle(art);
                    }
                  }}
                  className="group cursor-pointer flex flex-col"
                >
                  <EditorialImage
                    src={art.imageUrl || fallbackImg?.url}
                    alt={art.title}
                    aspectClass="aspect-[4/3]"
                  />

                  <div className="mt-4 flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#767066]">
                      <span className="text-[#7C2332] font-medium truncate max-w-[190px]">
                        {art.category.split('&')[0].trim()}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{art.region}</span>
                    </div>
                    {renderSaveIcon(art)}
                  </div>

                  <h3 className="mt-2 font-display text-xl leading-[1.24] text-[#1A1816] group-hover:text-[#7C2332] transition-colors">
                    {art.title}
                  </h3>

                  <p className="mt-2.5 font-editorial text-[15px] leading-relaxed text-[#57524A] line-clamp-3">
                    {art.subtitle}
                  </p>

                  <p className="mt-3 text-xs text-[#767066] tabular-nums">
                    {art.format.charAt(0) + art.format.slice(1).toLowerCase()} · {art.readingTimeMinutes} min read
                  </p>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Optional Case Simulation inside Today's Edition */}
      {embeddedSimulation && (
        <section className="py-12 border-b border-[#E0D8CB]">
          <CaseSimulationCard simulation={embeddedSimulation} />
        </section>
      )}

      {/* All 16 Permanent Categories Curriculum Feed */}
      <section id="all-categories" className="py-12 border-b border-[#E0D8CB]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl text-[#1A1816]">
              All Sixteen Disciplines
            </h2>
            <p className="mt-1.5 font-editorial text-[15px] text-[#57524A]">
              Every daily edition spans the full map of commercial thinking — explore selectively.
            </p>
          </div>

          {/* Interactive segmented filter buttons */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar border border-[#E0D8CB] bg-[#EFEAE0]/60 p-1 shrink-0">
            {(
              [
                ['all', 'All 16'],
                ['India', 'India'],
                ['International', 'Global'],
                ['FEATURE', 'Features'],
                ['INSIGHT', 'Insights'],
                ['DISCOVERY', 'Discoveries'],
              ] as Array<[FeedFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  filter === key
                    ? 'bg-[#FCFBF8] text-[#1A1816] shadow-xs'
                    : 'text-[#57524A] hover:text-[#1A1816]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Varied Editorial Broadsheet Grid: alternate crisp text cards & compact index rows */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-0 border-t border-[#E0D8CB]">
          {filteredArticles.map((art, index) => {
            const catMeta = PERMANENT_CATEGORIES.find((c) => c.slug === art.categorySlug);
            return (
              <article
                key={art.id}
                onClick={() => onOpenArticle(art)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenArticle(art);
                  }
                }}
                className="group cursor-pointer py-7 border-b border-[#E0D8CB] flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#767066]">
                      <span className="tabular-nums font-medium text-[#7C2332]">
                        {catMeta?.number ?? String(index + 1).padStart(2, '0')}.
                      </span>
                      <span className="font-medium text-[#57524A]">{art.category}</span>
                    </div>
                    {renderSaveIcon(art)}
                  </div>

                  <h3 className="mt-2.5 font-display text-[21px] sm:text-[23px] leading-[1.22] text-[#1A1816] group-hover:text-[#7C2332] transition-colors">
                    {art.title}
                  </h3>

                  <p className="mt-2.5 font-editorial text-[15px] leading-relaxed text-[#57524A] line-clamp-3">
                    {art.subtitle}
                  </p>

                  {art.kairosApplication && (
                    <p className="mt-3 text-xs text-[#7C2332] font-medium">
                      Includes a Kairos application note
                    </p>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#767066]">
                  <div className="flex items-center gap-2">
                    <span>{art.region}</span>
                    <span aria-hidden="true">·</span>
                    <span>{art.format.charAt(0) + art.format.slice(1).toLowerCase()}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{art.readingTimeMinutes} min</span>
                  </div>
                  <span className="text-[#1A1816] group-hover:text-[#7C2332] transition-colors font-medium">
                    Open →
                  </span>
                </div>
              </article>
            );
          })}
        </div>

        {filteredArticles.length === 0 && (
          <div className="py-12 text-center">
            <p className="font-editorial text-[#57524A]">
              No items match this filter in the current edition.
            </p>
            <button
              type="button"
              onClick={() => setFilter('all')}
              className="mt-3 text-xs font-medium text-[#7C2332] underline cursor-pointer"
            >
              Show all 16 categories
            </button>
          </div>
        )}
      </section>

      {/* Closing Editorial Thought & Discovery Invitation */}
      <section className="pt-14 pb-6 max-w-2xl mx-auto text-center">
        <p className="text-xs font-semibold tracking-wide text-[#7C2332] mb-4">
          Closing Thought
        </p>
        <p className="font-editorial text-[18px] sm:text-[19px] leading-[1.7] text-[#1A1816]">
          {edition.closingThought}
        </p>
        {edition.closingQuestion && (
          <p className="mt-6 font-display italic text-xl sm:text-2xl leading-snug text-[#57524A]">
            “{edition.closingQuestion}”
          </p>
        )}

        <div className="mt-10 pt-8 border-t border-[#E0D8CB] flex flex-wrap justify-center gap-4">
          <button
            type="button"
            onClick={onGoToDiscover}
            className="inline-flex items-center gap-2 px-6 py-3 border border-[#1A1816] text-sm font-medium text-[#1A1816] hover:bg-[#1A1816] hover:text-[#F7F3EC] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Shuffle className="w-4 h-4" strokeWidth={1.6} />
            Open a Random Page
          </button>
          <button
            type="button"
            onClick={onStartRandomRabbitHole}
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#1A1816] text-sm font-medium text-[#F7F3EC] hover:bg-[#7C2332] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Start a Random Rabbit Hole →
          </button>
        </div>
      </section>
    </div>
  );
};
