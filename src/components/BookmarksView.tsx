import React, { useMemo, useState } from 'react';
import { BookmarkMinus, Search } from 'lucide-react';
import type { Article, BookmarkRecord } from '../types';

interface BookmarksViewProps {
  bookmarks: BookmarkRecord[];
  isAuthenticated: boolean;
  onSignIn: () => void;
  onOpenArticle: (article: Article) => void;
  onRemoveBookmark: (articleId: string) => void;
}

export const BookmarksView: React.FC<BookmarksViewProps> = ({
  bookmarks,
  isAuthenticated,
  onSignIn,
  onOpenArticle,
  onRemoveBookmark,
}) => {
  const [queryText, setQueryText] = useState('');
  const [regionFilter, setRegionFilter] = useState<'all' | 'India' | 'International'>('all');

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return bookmarks.filter((bm) => {
      if (regionFilter === 'India' && bm.region !== 'India') return false;
      if (
        regionFilter === 'International' &&
        bm.region !== 'International' &&
        bm.region !== 'Global'
      ) {
        return false;
      }
      if (!q) return true;
      return (
        bm.title.toLowerCase().includes(q) ||
        bm.subtitle.toLowerCase().includes(q) ||
        bm.category.toLowerCase().includes(q)
      );
    });
  }, [bookmarks, queryText, regionFilter]);

  return (
    <div className="max-w-[1000px] mx-auto px-5 sm:px-8 pt-10 pb-24 animate-editorial-enter">
      <header className="pb-6 border-b border-[#1A1816]">
        <p className="text-xs font-medium tracking-wide text-[#7C2332] mb-2">
          Personal Archive
        </p>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl text-[#1A1816]">
              Bookmarks
            </h1>
            <p className="mt-2 font-editorial text-[16px] text-[#57524A]">
              Saved dispatches and breakdowns available anytime, including offline.
            </p>
          </div>
          <span className="text-xs text-[#767066] tabular-nums shrink-0">
            {bookmarks.length} {bookmarks.length === 1 ? 'saved article' : 'saved articles'}
          </span>
        </div>

        {!isAuthenticated && (
          <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-[#E0D8CB] bg-[#FCFBF8] px-4 py-3 text-xs text-[#57524A]">
            <span>
              Currently saved on this device. Sign in with Google to sync bookmarks across devices.
            </span>
            <button
              type="button"
              onClick={onSignIn}
              className="font-medium text-[#7C2332] hover:underline whitespace-nowrap shrink-0 cursor-pointer text-left sm:text-right"
            >
              Sign in with Google →
            </button>
          </div>
        )}
      </header>

      {/* Search & Region Filter */}
      <div className="py-6 flex flex-col sm:flex-row sm:items-center gap-4 border-b border-[#E0D8CB]">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-[#767066] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.6}
          />
          <input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search saved headlines, categories, or topics…"
            className="w-full pl-9 pr-4 py-2.5 text-sm bg-[#FCFBF8] border border-[#E0D8CB] text-[#1A1816] placeholder:text-[#767066] focus:outline-none focus:border-[#7C2332]"
          />
        </div>

        <div className="flex items-center gap-1 border border-[#E0D8CB] bg-[#EFEAE0]/60 p-1 shrink-0">
          {(['all', 'India', 'International'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRegionFilter(r)}
              className={`px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                regionFilter === r
                  ? 'bg-[#FCFBF8] text-[#1A1816] shadow-xs'
                  : 'text-[#57524A] hover:text-[#1A1816]'
              }`}
            >
              {r === 'all' ? 'All' : r === 'International' ? 'Global' : r}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      {filtered.length > 0 ? (
        <div className="divide-y divide-[#E0D8CB]">
          {filtered.map((bm) => (
            <article
              key={bm.articleId}
              className="py-7 flex flex-col sm:flex-row sm:items-start justify-between gap-4 group"
            >
              <div
                onClick={() => onOpenArticle(bm.articlePayload)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenArticle(bm.articlePayload);
                  }
                }}
                className="flex-1 cursor-pointer"
              >
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#767066]">
                  <span className="text-[#7C2332] font-medium">{bm.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{bm.region}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{bm.readingTimeMinutes} min read</span>
                  {bm.isSample && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Reference</span>
                    </>
                  )}
                </div>

                <h2 className="mt-2 font-display text-2xl leading-snug text-[#1A1816] group-hover:text-[#7C2332] transition-colors">
                  {bm.title}
                </h2>
                {bm.subtitle && (
                  <p className="mt-2 font-editorial text-[15px] leading-relaxed text-[#57524A] max-w-2xl">
                    {bm.subtitle}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-4 shrink-0 sm:pt-1">
                <button
                  type="button"
                  onClick={() => onOpenArticle(bm.articlePayload)}
                  className="text-xs font-medium text-[#1A1816] hover:text-[#7C2332] cursor-pointer whitespace-nowrap"
                >
                  Read →
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveBookmark(bm.articleId)}
                  aria-label="Remove bookmark"
                  title="Remove bookmark"
                  className="inline-flex items-center gap-1 text-xs text-[#767066] hover:text-[#7C2332] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <BookmarkMinus className="w-4 h-4" strokeWidth={1.6} />
                  Remove
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="py-20 text-center">
          <h2 className="font-display text-2xl text-[#1A1816]">
            {bookmarks.length === 0 ? 'Your shelf is quiet for now.' : 'No matching bookmarks found.'}
          </h2>
          <p className="mt-2 font-editorial text-[15.5px] text-[#57524A] max-w-md mx-auto">
            {bookmarks.length === 0
              ? 'Save any essay, case breakdown, or discovery while reading to keep it ready here — even offline.'
              : 'Try clearing your search or region filter.'}
          </p>
        </div>
      )}
    </div>
  );
};
