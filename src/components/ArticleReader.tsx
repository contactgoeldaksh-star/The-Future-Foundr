import React, { useEffect, useState } from 'react';
import { ArrowLeft, Bookmark, BookmarkCheck, ExternalLink } from 'lucide-react';
import type { Article, ExplorationTrailStep, RabbitHoleLink } from '../types';
import { CaseSimulationCard } from './CaseSimulationCard';
import { EditorialImage } from './EditorialImage';
import { ExplorationTrail } from './ExplorationTrail';
import { RabbitHoleSection } from './RabbitHoleSection';

interface ArticleReaderProps {
  article: Article;
  initialScrollY?: number;
  isBookmarked: boolean;
  onToggleBookmark: (article: Article) => void;
  onBack: () => void;
  onSelectArticle?: (article: Article) => void;
  relatedArticles?: Article[];
  // Rabbit Hole props
  explorationTrail: ExplorationTrailStep[];
  rabbitHoleLinks: RabbitHoleLink[];
  loadingRabbitHoleLinks: boolean;
  openingRabbitHoleId: string | null;
  rabbitHoleError: string | null;
  isStartingRandomRabbitHole: boolean;
  libraryArticleIds: Set<string>;
  onFollowRabbitHole: (link: RabbitHoleLink) => void;
  onJumpToTrailStep: (index: number) => void;
  onReturnPreviousTrailStep: () => void;
  onStartRandomRabbitHole: () => void;
}

export const ArticleReader: React.FC<ArticleReaderProps> = ({
  article,
  initialScrollY = 0,
  isBookmarked,
  onToggleBookmark,
  onBack,
  onSelectArticle,
  relatedArticles = [],
  explorationTrail,
  rabbitHoleLinks,
  loadingRabbitHoleLinks,
  openingRabbitHoleId,
  rabbitHoleError,
  isStartingRandomRabbitHole,
  libraryArticleIds,
  onFollowRabbitHole,
  onJumpToTrailStep,
  onReturnPreviousTrailStep,
  onStartRandomRabbitHole,
}) => {
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    const targetY = Math.max(0, initialScrollY || 0);
    // Wait one animation frame so article content height is laid out before restoring scroll
    const raf = window.requestAnimationFrame(() => {
      window.scrollTo({ top: targetY, behavior: 'instant' as ScrollBehavior });
    });

    const handleScroll = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      if (total <= 0) {
        setScrollProgress(0);
        return;
      }
      setScrollProgress(Math.min(100, Math.max(0, (window.scrollY / total) * 100)));
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [article.id, initialScrollY]);

  return (
    <article className="animate-editorial-enter pb-24">
      {/* Subtle reading progress hairline pinned directly below top header */}
      <div className="fixed top-[57px] left-0 right-0 z-30 h-[2px] bg-transparent pointer-events-none">
        <div
          className="h-full bg-[#7C2332] transition-[width] duration-75"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      {/* Exploration breadcrumb bar when inside a Rabbit Hole chain */}
      <ExplorationTrail
        trail={explorationTrail}
        currentArticle={article}
        onJumpToStep={onJumpToTrailStep}
        onReturnPrevious={onReturnPreviousTrailStep}
        onStartNewRabbitHole={onStartRandomRabbitHole}
        isStartingNew={isStartingRandomRabbitHole}
      />

      {/* Top return & bookmark bar */}
      <div className="max-w-[1160px] mx-auto px-5 sm:px-8 pt-6 pb-4 flex items-center justify-between gap-4 border-b border-[#E0D8CB]">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm text-[#57524A] hover:text-[#1A1816] transition-colors cursor-pointer whitespace-nowrap shrink-0 py-1"
        >
          <ArrowLeft className="w-4 h-4" strokeWidth={1.6} />
          {explorationTrail.length > 0 ? 'Exit to Feed' : 'Back'}
        </button>

        <button
          type="button"
          onClick={() => onToggleBookmark(article)}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            isBookmarked
              ? 'border-[#7C2332] bg-[#7C2332] text-[#F7F3EC] hover:bg-[#5E1A25]'
              : 'border-[#C9BFAE] bg-transparent text-[#1A1816] hover:border-[#1A1816]'
          }`}
        >
          {isBookmarked ? (
            <>
              <BookmarkCheck className="w-3.5 h-3.5" strokeWidth={1.7} />
              Saved
            </>
          ) : (
            <>
              <Bookmark className="w-3.5 h-3.5" strokeWidth={1.7} />
              Save Article
            </>
          )}
        </button>
      </div>

      {/* Header block */}
      <header className="max-w-[1160px] mx-auto px-5 sm:px-8 pt-10 pb-8">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#767066]">
            <span className="text-[#7C2332] font-medium">{article.category}</span>
            <span aria-hidden="true">·</span>
            <span>{article.format.charAt(0) + article.format.slice(1).toLowerCase()}</span>
            <span aria-hidden="true">·</span>
            <span>{article.region}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{article.readingTimeMinutes} min read</span>
          </div>

          <h1 className="mt-4 font-display text-[clamp(2rem,4vw,3.15rem)] leading-[1.12] tracking-[-0.015em] text-[#1A1816]">
            {article.title}
          </h1>

          {article.subtitle && (
            <p className="mt-5 font-editorial text-lg sm:text-xl leading-relaxed text-[#57524A]">
              {article.subtitle}
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#767066]">
            <span>{article.editionDate}</span>
            {article.subjectCompany && (
              <>
                <span aria-hidden="true">·</span>
                <span>Focus: {article.subjectCompany}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>
              {article.editionDate.startsWith('Rabbit Hole')
                ? 'Rabbit Hole Discovery'
                : article.isSample
                ? 'Curated Reference Edition'
                : 'Live Generated Edition'}
            </span>
          </div>
        </div>

        {article.imageUrl && (
          <div className="mt-8">
            <EditorialImage
              src={article.imageUrl}
              alt={article.title}
              caption={article.imageCaption}
              aspectClass="aspect-[16/9]"
              priority
            />
          </div>
        )}
      </header>

      {/* Main Asymmetric Reading Canvas (70% prose / 30% margin notes) */}
      <div className="max-w-[1160px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-8 max-w-[68ch]">
          <div className="space-y-9">
            {article.sections.map((section, index) => (
              <section key={section.heading + index}>
                <h2 className="font-display text-xl sm:text-2xl text-[#1A1816] mb-3 leading-snug">
                  {section.heading}
                </h2>
                <p
                  className={`font-editorial text-[17.5px] leading-[1.78] text-[#2A2622] ${
                    index === 0 ? 'editorial-drop-cap' : ''
                  }`}
                >
                  {section.body}
                </p>
              </section>
            ))}
          </div>

          {/* Closing Pull Quote / Takeaway */}
          {article.finalInsight && (
            <blockquote className="my-12 py-7 border-t border-b border-[#D5CCC0]">
              <p className="text-xs font-medium tracking-wide text-[#7C2332] mb-2.5">
                Editorial Takeaway
              </p>
              <p className="font-display italic text-2xl sm:text-[26px] leading-[1.35] text-[#1A1816]">
                “{article.finalInsight}”
              </p>
            </blockquote>
          )}

          {/* Limitations & Counterarguments */}
          {article.limitations && (
            <section className="mb-10 border border-[#E0D8CB] bg-[#FCFBF8] p-6">
              <h3 className="text-xs font-semibold tracking-wide text-[#57524A] mb-2">
                Limitations & Where This Lesson Breaks
              </h3>
              <p className="font-editorial text-[15.5px] leading-relaxed text-[#2A2622]">
                {article.limitations}
              </p>
            </section>
          )}

          {/* Optional Kairos Application */}
          {article.kairosApplication && (
            <section className="mb-10 border border-[#D5CCC0] bg-[#EFEAE0]/60 p-6">
              <h3 className="text-xs font-semibold tracking-wide text-[#7C2332] mb-2">
                The Kairos Connection
              </h3>
              <p className="font-editorial text-[15.5px] leading-relaxed text-[#1A1816]">
                {article.kairosApplication}
              </p>
            </section>
          )}

          {/* Optional Case Simulation */}
          {article.caseSimulation && (
            <div className="my-10">
              <CaseSimulationCard simulation={article.caseSimulation} compact />
            </div>
          )}

          {/* THE RABBIT HOLE: Contextual Cross-Disciplinary Discovery */}
          <RabbitHoleSection
            links={rabbitHoleLinks}
            loadingLinks={loadingRabbitHoleLinks}
            openingLinkId={openingRabbitHoleId}
            error={rabbitHoleError}
            onFollowLink={onFollowRabbitHole}
            onStartRandomRabbitHole={onStartRandomRabbitHole}
            isStartingRandom={isStartingRandomRabbitHole}
            sourceArticleIds={libraryArticleIds}
          />

          {/* Sources & Evidence Transparency */}
          <footer className="mt-10 pt-6 border-t border-[#E0D8CB] space-y-4">
            {article.sources.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold tracking-wide text-[#57524A] mb-2.5">
                  Sources & Further Reading
                </h3>
                <ul className="space-y-2">
                  {article.sources.map((source) => (
                    <li key={source.url}>
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-start gap-1.5 text-sm text-[#7C2332] hover:underline leading-snug"
                      >
                        <span>{source.title}</span>
                        <ExternalLink className="w-3.5 h-3.5 mt-0.5 shrink-0" strokeWidth={1.6} />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {article.evidenceNote && (
              <p className="font-editorial text-xs italic text-[#767066] leading-relaxed">
                Editorial note: {article.evidenceNote}
              </p>
            )}
          </footer>
        </div>

        {/* Margin Rail (Desktop Right Column) */}
        <aside className="lg:col-span-4 lg:sticky lg:top-[84px] space-y-8 border-t lg:border-t-0 lg:border-l border-[#E0D8CB] pt-8 lg:pt-0 lg:pl-8">
          <div>
            <p className="text-xs font-semibold tracking-wide text-[#767066] mb-3">
              Multidisciplinary Threads
            </p>
            <p className="font-editorial text-sm text-[#1A1816] leading-relaxed">
              {article.keyConnections.join(' · ')}
            </p>
          </div>

          <div className="border-t border-[#E0D8CB] pt-6">
            <p className="text-xs font-semibold tracking-wide text-[#767066] mb-3">
              Quick Facts
            </p>
            <dl className="space-y-2.5 text-xs">
              <div className="flex justify-between gap-4 border-b border-[#EFEAE0] pb-2">
                <dt className="text-[#767066]">Lens</dt>
                <dd className="text-[#1A1816] font-medium text-right">{article.region}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-[#EFEAE0] pb-2">
                <dt className="text-[#767066]">Depth</dt>
                <dd className="text-[#1A1816] font-medium text-right">
                  {article.format.charAt(0) + article.format.slice(1).toLowerCase()}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#767066]">Estimated Time</dt>
                <dd className="text-[#1A1816] font-medium tabular-nums text-right">
                  {article.readingTimeMinutes} min
                </dd>
              </div>
            </dl>
          </div>

          {relatedArticles.length > 0 && onSelectArticle && (
            <div className="border-t border-[#E0D8CB] pt-6">
              <p className="text-xs font-semibold tracking-wide text-[#767066] mb-4">
                Continue Reading in This Edition
              </p>
              <div className="space-y-4">
                {relatedArticles.slice(0, 3).map((rel) => (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => onSelectArticle(rel)}
                    className="block w-full text-left group cursor-pointer pb-4 border-b border-[#EFEAE0] last:border-b-0 last:pb-0"
                  >
                    <span className="text-[11px] text-[#7C2332] block mb-1">{rel.category}</span>
                    <span className="font-display text-[15px] leading-snug text-[#1A1816] group-hover:text-[#7C2332] transition-colors">
                      {rel.title}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </article>
  );
};
