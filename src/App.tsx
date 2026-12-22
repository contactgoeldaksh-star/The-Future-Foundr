import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Bookmark, Compass, Newspaper } from 'lucide-react';
import { ArticleReader } from './components/ArticleReader';
import { BookmarksView } from './components/BookmarksView';
import { DiscoveryView } from './components/DiscoveryView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { TodayView } from './components/TodayView';
import { REFERENCE_EDITION } from './data/referenceEdition';
import {
  auth,
  fetchEditionFromFirestore,
  fetchRecentEditionsFromFirestore,
  fetchUserHistoryTopics,
  logUserHistoryTopics,
  removeBookmarkFromFirestore,
  saveBookmarkToFirestore,
  saveEditionToFirestore,
  signInWithGoogle,
  signOutUser,
  subscribeUserBookmarks,
} from './firebase';
import { CURATED_RABBIT_HOLE_MAP, buildLocalRabbitHoleLinks } from './data/rabbitHoleGraph';
import {
  buildBookmarkRecord,
  cacheEditionLocally,
  cacheRabbitHoleArticle,
  cacheRabbitHoleConnections,
  getCachedEditionLocally,
  getCachedRabbitHoleArticle,
  getCachedRabbitHoleConnections,
  getLatestCachedEditionLocally,
  getLocalBookmarks,
  getSeenDiscoveryIds,
  getTodayKey,
  markDiscoverySeen,
  saveLocalBookmarks,
} from './lib/cache';
import type {
  Article,
  BookmarkRecord,
  Edition,
  ExplorationTrailStep,
  RabbitHoleLink,
} from './types';

type ActiveTab = 'today' | 'bookmarks' | 'discover';

function AppShell() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('today');
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [previousTab, setPreviousTab] = useState<ActiveTab>('today');

  // Auth state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  // Edition state
  const [edition, setEdition] = useState<Edition>(() => {
    const todayCached = getCachedEditionLocally(getTodayKey());
    if (todayCached) return todayCached;
    return getLatestCachedEditionLocally() || REFERENCE_EDITION;
  });
  const [isGeneratingEdition, setIsGeneratingEdition] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const generationLockRef = useRef(false);

  // Bookmarks state
  const [bookmarks, setBookmarks] = useState<BookmarkRecord[]>(() => getLocalBookmarks());
  const bookmarkedIds = useMemo(
    () => new Set(bookmarks.map((b) => b.articleId)),
    [bookmarks]
  );

  // Discovery state
  const [discoveryArticle, setDiscoveryArticle] = useState<Article | null>(null);
  const [discoverySourceLabel, setDiscoverySourceLabel] = useState<string | null>(null);
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [discoveryError, setDiscoveryError] = useState<string | null>(null);
  const [recentArchivePool, setRecentArchivePool] = useState<Article[]>(REFERENCE_EDITION.articles);

  // Rabbit Hole exploration state
  const [explorationTrail, setExplorationTrail] = useState<ExplorationTrailStep[]>([]);
  const [readerInitialScrollY, setReaderInitialScrollY] = useState(0);
  const [rabbitHoleLinksMap, setRabbitHoleLinksMap] = useState<Record<string, RabbitHoleLink[]>>({});
  const [loadingRabbitHoleLinks, setLoadingRabbitHoleLinks] = useState(false);
  const [openingRabbitHoleId, setOpeningRabbitHoleId] = useState<string | null>(null);
  const [rabbitHoleError, setRabbitHoleError] = useState<string | null>(null);
  const [isStartingRandomRabbitHole, setIsStartingRandomRabbitHole] = useState(false);
  const rhFetchingIdsRef = useRef<Set<string>>(new Set());

  // Subscribe to Firebase Auth readiness
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load saved live edition for today (Firestore -> Server cache -> Local cache -> Reference)
  useEffect(() => {
    let cancelled = false;
    const todayKey = getTodayKey();

    async function hydrateEdition() {
      try {
        // 1. Check server-side cached live edition first (fast, no auth required)
        const serverRes = await fetch(`/api/edition/${todayKey}`).catch(() => null);
        if (serverRes && serverRes.ok) {
          const data = (await serverRes.json()) as { edition?: Edition };
          if (data.edition && data.edition.articles?.length >= 16 && !cancelled) {
            setEdition(data.edition);
            cacheEditionLocally(data.edition);
            setRecentArchivePool((prev) => {
              const seen = new Set(prev.map((p) => p.id));
              return [...data.edition!.articles.filter((a) => !seen.has(a.id)), ...prev];
            });
            return;
          }
        }

        // 2. Check Firestore for today's saved edition
        const fsToday = await fetchEditionFromFirestore(todayKey);
        if (fsToday && !cancelled) {
          setEdition(fsToday);
          cacheEditionLocally(fsToday);
          setRecentArchivePool((prev) => {
            const seen = new Set(prev.map((p) => p.id));
            return [...fsToday.articles.filter((a) => !seen.has(a.id)), ...prev];
          });
          return;
        }

        // 3. Fall back to most recent saved Firestore edition if available
        const recent = await fetchRecentEditionsFromFirestore(3);
        if (recent.length > 0 && !cancelled) {
          const latest = recent[0];
          setEdition(latest);
          cacheEditionLocally(latest);
          const pooled = recent.flatMap((r) => r.articles);
          setRecentArchivePool((prev) => {
            const seen = new Set(prev.map((p) => p.id));
            return [...pooled.filter((a) => !seen.has(a.id)), ...prev];
          });
        }
      } catch (err) {
        console.warn('Could not hydrate live edition; displaying cached/reference edition:', err);
      }
    }

    void hydrateEdition();
    return () => {
      cancelled = true;
    };
  }, []);

  // Sync bookmarks with Firestore when signed in, else localStorage
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setBookmarks(getLocalBookmarks());
      return;
    }
    const unsub = subscribeUserBookmarks(
      user.uid,
      (cloudBookmarks) => {
        setBookmarks(cloudBookmarks);
        saveLocalBookmarks(cloudBookmarks);
      },
      (err) => {
        console.warn('Bookmark subscription warning:', err.message);
      }
    );
    return unsub;
  }, [authReady, user]);

  const handleSignIn = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in right now.';
      if (!/popup-closed-by-user|cancelled/i.test(msg)) {
        setAuthError(msg);
      }
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    try {
      await signOutUser();
    } catch (err) {
      console.warn('Sign out warning:', err);
    }
  }, []);

  const handleToggleBookmark = useCallback(
    async (article: Article) => {
      const isCurrentlySaved = bookmarkedIds.has(article.id);
      // Optimistic local update for immediate tactile feedback
      setBookmarks((prev) => {
        const next = isCurrentlySaved
          ? prev.filter((b) => b.articleId !== article.id)
          : [buildBookmarkRecord(user?.uid || 'local-guest', article), ...prev];
        saveLocalBookmarks(next);
        return next;
      });

      if (user) {
        try {
          if (isCurrentlySaved) {
            await removeBookmarkFromFirestore(user.uid, article.id);
          } else {
            await saveBookmarkToFirestore(user.uid, article);
          }
        } catch (err) {
          console.error('Failed to sync bookmark to Firestore:', err);
        }
      }
    },
    [bookmarkedIds, user]
  );

  const handleGenerateLiveEdition = useCallback(async () => {
    if (generationLockRef.current) return;
    generationLockRef.current = true;
    setIsGeneratingEdition(true);
    setGenerationError(null);

    const todayKey = getTodayKey();
    try {
      let excludeTopics: string[] = [];
      if (user) {
        excludeTopics = await fetchUserHistoryTopics(user.uid);
      } else {
        excludeTopics = edition.articles
          .map((a) => a.subjectCompany || '')
          .filter(Boolean);
      }

      const response = await fetch('/api/edition/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dateKey: todayKey,
          editionNumber: edition.isSample ? 2 : edition.editionNumber + 1,
          excludeTopics,
          force: !edition.isSample && edition.dateKey === todayKey,
        }),
      });

      const data = (await response.json()) as { edition?: Edition; error?: string };
      if (!response.ok || !data.edition) {
        throw new Error(data.error || 'Could not generate today’s live edition.');
      }

      setEdition(data.edition);
      cacheEditionLocally(data.edition);
      setRecentArchivePool((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...data.edition!.articles.filter((a) => !seen.has(a.id)), ...prev];
      });

      if (user) {
        await saveEditionToFirestore(data.edition, user.uid);
        const topics = data.edition.articles
          .map((a) => a.subjectCompany || a.title.split(':')[0])
          .filter(Boolean);
        await logUserHistoryTopics(user.uid, todayKey, topics);
      }
    } catch (err) {
      setGenerationError(
        err instanceof Error
          ? err.message
          : 'Live generation hit a snag. Keeping your most recent saved edition visible.'
      );
    } finally {
      generationLockRef.current = false;
      setIsGeneratingEdition(false);
    }
  }, [edition, user]);

  const drawFromArchive = useCallback(() => {
    const seen = new Set(getSeenDiscoveryIds());
    let pool = recentArchivePool.filter((a) => !seen.has(a.id));
    if (pool.length === 0) {
      pool = recentArchivePool;
    }
    const picked = pool[Math.floor(Math.random() * pool.length)] || REFERENCE_EDITION.articles[0];
    markDiscoverySeen(picked.id);
    setDiscoveryArticle(picked);
    setDiscoverySourceLabel(picked.isSample ? 'Reference Archive' : 'Saved Edition Archive');
    setDiscoveryError(null);
  }, [recentArchivePool]);

  const handleDrawDiscovery = useCallback(
    async (mode: 'live' | 'archive' = 'live') => {
      if (mode === 'archive' || !navigator.onLine) {
        drawFromArchive();
        return;
      }

      setIsDiscovering(true);
      setDiscoveryError(null);
      try {
        const excludeTopics = recentArchivePool
          .map((a) => a.subjectCompany || '')
          .filter(Boolean)
          .slice(0, 25);
        const res = await fetch('/api/discover', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ excludeTopics }),
        });
        const data = (await res.json()) as { article?: Article; error?: string };
        if (!res.ok || !data.article) {
          throw new Error(data.error || 'Could not draw a live discovery.');
        }
        markDiscoverySeen(data.article.id);
        setDiscoveryArticle(data.article);
        setDiscoverySourceLabel('Fresh Live Discovery');
      } catch (err) {
        setDiscoveryError(
          err instanceof Error
            ? err.message
            : 'Live discovery unavailable right now — showing an unseen archive pick.'
        );
        drawFromArchive();
      } finally {
        setIsDiscovering(false);
      }
    },
    [drawFromArchive, recentArchivePool]
  );

  // Build combined lookup map of all known articles (edition, pool, bookmarks)
  const libraryArticleMap = useMemo(() => {
    const map = new Map<string, Article>();
    for (const a of REFERENCE_EDITION.articles) map.set(a.id, a);
    for (const a of recentArchivePool) map.set(a.id, a);
    for (const a of edition.articles) map.set(a.id, a);
    for (const bm of bookmarks) {
      if (bm.articlePayload?.id) map.set(bm.articlePayload.id, bm.articlePayload);
    }
    if (discoveryArticle) map.set(discoveryArticle.id, discoveryArticle);
    return map;
  }, [bookmarks, discoveryArticle, edition.articles, recentArchivePool]);

  const libraryArticleIds = useMemo(
    () => new Set(libraryArticleMap.keys()),
    [libraryArticleMap]
  );

  // Resolve active Rabbit Hole recommendations for the currently open article
  const activeRabbitHoleLinks = useMemo(() => {
    if (!selectedArticle) return [];
    const fromState = rabbitHoleLinksMap[selectedArticle.id];
    if (fromState && fromState.length > 0) return fromState;
    if (selectedArticle.rabbitHole && selectedArticle.rabbitHole.length > 0) {
      return selectedArticle.rabbitHole;
    }
    const curated = CURATED_RABBIT_HOLE_MAP[selectedArticle.id];
    if (curated && curated.length > 0) return curated;
    const cached = getCachedRabbitHoleConnections(selectedArticle.id);
    if (cached && cached.length > 0) return cached;
    return buildLocalRabbitHoleLinks(selectedArticle, Array.from(libraryArticleMap.values()), 4);
  }, [libraryArticleMap, rabbitHoleLinksMap, selectedArticle]);

  // Fetch richer AI cross-disciplinary Rabbit Hole links once per uncurated live article
  useEffect(() => {
    if (!selectedArticle) return;
    const art = selectedArticle;
    if (
      rabbitHoleLinksMap[art.id]?.length ||
      art.rabbitHole?.length ||
      CURATED_RABBIT_HOLE_MAP[art.id]?.length ||
      getCachedRabbitHoleConnections(art.id)?.length ||
      rhFetchingIdsRef.current.has(art.id) ||
      !navigator.onLine
    ) {
      return;
    }

    rhFetchingIdsRef.current.add(art.id);
    setLoadingRabbitHoleLinks(true);
    let cancelled = false;

    const existingCandidates = Array.from(libraryArticleMap.values())
      .filter((a) => a.id !== art.id)
      .slice(0, 16)
      .map((a) => ({ id: a.id, title: a.title, category: a.category }));

    fetch('/api/rabbit-hole/connections', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        article: {
          id: art.id,
          title: art.title,
          category: art.category,
          categorySlug: art.categorySlug,
          region: art.region,
          subtitle: art.subtitle,
          finalInsight: art.finalInsight,
        },
        existingCandidates,
        excludeTitles: explorationTrail.map((s) => s.article.title),
      }),
    })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as { links?: RabbitHoleLink[] };
      })
      .then((data) => {
        if (cancelled || !data?.links?.length) return;
        cacheRabbitHoleConnections(art.id, data.links);
        setRabbitHoleLinksMap((prev) => ({ ...prev, [art.id]: data.links! }));
      })
      .catch(() => {
        // Silent fallback keeps local cross-disciplinary links visible
      })
      .finally(() => {
        rhFetchingIdsRef.current.delete(art.id);
        if (!cancelled) setLoadingRabbitHoleLinks(false);
      });

    return () => {
      cancelled = true;
    };
  }, [explorationTrail, libraryArticleMap, rabbitHoleLinksMap, selectedArticle]);

  const handleOpenTab = useCallback(
    (tab: ActiveTab) => {
      setSelectedArticle(null);
      setExplorationTrail([]);
      setReaderInitialScrollY(0);
      setRabbitHoleError(null);
      setActiveTab(tab);
      if (tab === 'discover' && !discoveryArticle) {
        drawFromArchive();
      }
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    },
    [discoveryArticle, drawFromArchive]
  );

  const handleOpenArticle = useCallback(
    (article: Article) => {
      setPreviousTab(activeTab);
      setExplorationTrail([]);
      setReaderInitialScrollY(0);
      setRabbitHoleError(null);
      setSelectedArticle(article);
    },
    [activeTab]
  );

  const handleFollowRabbitHole = useCallback(
    async (link: RabbitHoleLink) => {
      if (!selectedArticle) return;
      const currentScroll = window.scrollY;
      setRabbitHoleError(null);

      // 1. Existing article already in our library or local cache? Open instantly!
      const existing =
        (link.targetArticleId ? libraryArticleMap.get(link.targetArticleId) : undefined) ||
        getCachedRabbitHoleArticle(link.id);

      if (existing) {
        setExplorationTrail((prev) => [
          ...prev,
          { article: selectedArticle, scrollY: currentScroll, bridgeLabel: link.connectionBridge },
        ]);
        setReaderInitialScrollY(0);
        setSelectedArticle(existing);
        return;
      }

      // 2. Otherwise generate on demand via Gemini and cache permanently
      if (!navigator.onLine) {
        setRabbitHoleError(
          'You are offline. Follow any “In Library” link or reconnect to explore this new topic.'
        );
        return;
      }

      setOpeningRabbitHoleId(link.id);
      try {
        const res = await fetch('/api/rabbit-hole/article', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            link,
            parentArticleTitle: selectedArticle.title,
            excludeTitles: [
              ...explorationTrail.map((t) => t.article.title),
              selectedArticle.title,
            ],
          }),
        });
        const data = (await res.json()) as { article?: Article; error?: string };
        if (!res.ok || !data.article) {
          throw new Error(data.error || 'Could not open this Rabbit Hole discovery.');
        }

        const created = data.article;
        cacheRabbitHoleArticle(created);
        if (created.rabbitHole?.length) {
          cacheRabbitHoleConnections(created.id, created.rabbitHole);
          setRabbitHoleLinksMap((prev) => ({ ...prev, [created.id]: created.rabbitHole! }));
        }
        setRecentArchivePool((prev) =>
          prev.some((p) => p.id === created.id) ? prev : [created, ...prev]
        );
        setExplorationTrail((prev) => [
          ...prev,
          { article: selectedArticle, scrollY: currentScroll, bridgeLabel: link.connectionBridge },
        ]);
        setReaderInitialScrollY(0);
        setSelectedArticle(created);
      } catch (err) {
        setRabbitHoleError(
          err instanceof Error
            ? err.message
            : 'Unable to expand this discovery right now. Try another connected thread.'
        );
      } finally {
        setOpeningRabbitHoleId(null);
      }
    },
    [explorationTrail, libraryArticleMap, selectedArticle]
  );

  const handleJumpToTrailStep = useCallback(
    (index: number) => {
      const target = explorationTrail[index];
      if (!target) return;
      setRabbitHoleError(null);
      setExplorationTrail((prev) => prev.slice(0, index));
      setReaderInitialScrollY(target.scrollY);
      setSelectedArticle(target.article);
    },
    [explorationTrail]
  );

  const handleReturnPreviousTrailStep = useCallback(() => {
    if (explorationTrail.length === 0) return;
    handleJumpToTrailStep(explorationTrail.length - 1);
  }, [explorationTrail.length, handleJumpToTrailStep]);

  const handleStartRandomRabbitHole = useCallback(async () => {
    setRabbitHoleError(null);
    setIsStartingRandomRabbitHole(true);

    try {
      if (!navigator.onLine) {
        throw new Error('Offline mode');
      }
      const excludeTopics = [
        ...explorationTrail.map((s) => s.article.subjectCompany || s.article.title),
        ...recentArchivePool.map((a) => a.subjectCompany || '').filter(Boolean),
      ].slice(0, 25);

      const res = await fetch('/api/rabbit-hole/random', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ excludeTopics }),
      });
      const data = (await res.json()) as { article?: Article; error?: string };
      if (!res.ok || !data.article) {
        throw new Error(data.error || 'Live Rabbit Hole unavailable.');
      }

      const starter = data.article;
      cacheRabbitHoleArticle(starter);
      if (starter.rabbitHole?.length) {
        cacheRabbitHoleConnections(starter.id, starter.rabbitHole);
        setRabbitHoleLinksMap((prev) => ({ ...prev, [starter.id]: starter.rabbitHole! }));
      }
      setRecentArchivePool((prev) =>
        prev.some((p) => p.id === starter.id) ? prev : [starter, ...prev]
      );
      setPreviousTab(activeTab);
      setExplorationTrail([]);
      setReaderInitialScrollY(0);
      setSelectedArticle(starter);
    } catch {
      // Graceful fallback: start a connected chain from an unseen archive article
      const seen = new Set(getSeenDiscoveryIds());
      const pool = recentArchivePool.filter((a) => !seen.has(a.id));
      const candidates = pool.length > 0 ? pool : recentArchivePool;
      const fallback =
        candidates[Math.floor(Math.random() * candidates.length)] || REFERENCE_EDITION.articles[0];
      markDiscoverySeen(fallback.id);
      setPreviousTab(activeTab);
      setExplorationTrail([]);
      setReaderInitialScrollY(0);
      setSelectedArticle(fallback);
    } finally {
      setIsStartingRandomRabbitHole(false);
    }
  }, [activeTab, explorationTrail, recentArchivePool]);

  const relatedForReader = useMemo(() => {
    if (!selectedArticle) return [];
    return edition.articles
      .filter((a) => a.id !== selectedArticle.id)
      .slice(0, 3);
  }, [edition.articles, selectedArticle]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F3EC] text-[#1A1816]">
      {/* Strict 3-Zone Editorial Top Bar */}
      <header className="sticky top-0 z-40 h-[57px] bg-[#F7F3EC]/95 backdrop-blur-xs border-b border-[#E0D8CB]">
        <div className="max-w-[1200px] h-full mx-auto px-5 sm:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element brand wordmark */}
          <button
            type="button"
            onClick={() => handleOpenTab('today')}
            className="font-display text-xl sm:text-[22px] font-semibold tracking-[-0.015em] text-[#1A1816] hover:text-[#7C2332] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            The Future Foundr
          </button>

          {/* Zone 2: Primary navigation (desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {(
              [
                ['today', 'Today'],
                ['bookmarks', `Bookmarks${bookmarks.length > 0 ? ` (${bookmarks.length})` : ''}`],
                ['discover', 'Discover'],
              ] as Array<[ActiveTab, string]>
            ).map(([tab, label]) => {
              const active = !selectedArticle && activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => handleOpenTab(tab)}
                  className={`py-1 border-b transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-[#1A1816] border-[#7C2332]'
                      : 'text-[#57524A] border-transparent hover:text-[#1A1816]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-2 text-xs font-medium text-[#57524A] hover:text-[#1A1816] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title={`Signed in as ${user.displayName || user.email || 'Reader'} — click to sign out`}
              >
                <span className="truncate max-w-[110px]">
                  {user.displayName?.split(' ')[0] || 'Account'}
                </span>
                <span aria-hidden="true" className="text-[#C9BFAE]">·</span>
                <span className="text-[#7C2332]">Sign out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="px-4 py-1.5 text-xs font-medium border border-[#1A1816] text-[#1A1816] hover:bg-[#1A1816] hover:text-[#F7F3EC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      {authError && (
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 pt-3 w-full">
          <div className="border border-[#7C2332]/40 bg-[#7C2332]/[0.05] px-4 py-2.5 text-xs text-[#5E1A25] flex justify-between items-center gap-4">
            <span>{authError}</span>
            <button
              type="button"
              onClick={() => setAuthError(null)}
              className="underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">
        {selectedArticle ? (
          <ArticleReader
            article={selectedArticle}
            initialScrollY={readerInitialScrollY}
            isBookmarked={bookmarkedIds.has(selectedArticle.id)}
            onToggleBookmark={(a) => void handleToggleBookmark(a)}
            onBack={() => {
              setSelectedArticle(null);
              setExplorationTrail([]);
              setReaderInitialScrollY(0);
              setRabbitHoleError(null);
              setActiveTab(previousTab);
            }}
            onSelectArticle={(rel) => {
              setExplorationTrail((prev) => [
                ...prev,
                { article: selectedArticle, scrollY: window.scrollY },
              ]);
              setReaderInitialScrollY(0);
              setSelectedArticle(rel);
            }}
            relatedArticles={relatedForReader}
            explorationTrail={explorationTrail}
            rabbitHoleLinks={activeRabbitHoleLinks}
            loadingRabbitHoleLinks={loadingRabbitHoleLinks}
            openingRabbitHoleId={openingRabbitHoleId}
            rabbitHoleError={rabbitHoleError}
            isStartingRandomRabbitHole={isStartingRandomRabbitHole}
            libraryArticleIds={libraryArticleIds}
            onFollowRabbitHole={(link) => void handleFollowRabbitHole(link)}
            onJumpToTrailStep={handleJumpToTrailStep}
            onReturnPreviousTrailStep={handleReturnPreviousTrailStep}
            onStartRandomRabbitHole={() => void handleStartRandomRabbitHole()}
          />
        ) : activeTab === 'today' ? (
          <TodayView
            edition={edition}
            bookmarkedIds={bookmarkedIds}
            isGenerating={isGeneratingEdition}
            generationError={generationError}
            onGenerateLiveEdition={() => void handleGenerateLiveEdition()}
            onOpenArticle={handleOpenArticle}
            onToggleBookmark={(a) => void handleToggleBookmark(a)}
            onGoToDiscover={() => handleOpenTab('discover')}
            onStartRandomRabbitHole={() => void handleStartRandomRabbitHole()}
          />
        ) : activeTab === 'bookmarks' ? (
          <BookmarksView
            bookmarks={bookmarks}
            isAuthenticated={Boolean(user)}
            onSignIn={() => void handleSignIn()}
            onOpenArticle={handleOpenArticle}
            onRemoveBookmark={(id) => {
              const target = bookmarks.find((b) => b.articleId === id);
              if (target) void handleToggleBookmark(target.articlePayload);
            }}
          />
        ) : (
          <DiscoveryView
            article={discoveryArticle}
            sourceLabel={discoverySourceLabel}
            isLoading={isDiscovering}
            isStartingRabbitHole={isStartingRandomRabbitHole}
            error={discoveryError}
            isBookmarked={discoveryArticle ? bookmarkedIds.has(discoveryArticle.id) : false}
            onDrawAnother={(mode) => void handleDrawDiscovery(mode)}
            onStartRandomRabbitHole={() => void handleStartRandomRabbitHole()}
            onOpenFullReader={handleOpenArticle}
            onToggleBookmark={(a) => void handleToggleBookmark(a)}
          />
        )}
      </main>

      {/* Quiet Editorial Footer with PWA Install Control */}
      <footer className="border-t border-[#E0D8CB] bg-[#F7F3EC] pb-20 md:pb-8 pt-8">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#767066]">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="font-display text-sm text-[#1A1816] font-medium">
              The Future Foundr
            </span>
            <span aria-hidden="true">·</span>
            <span>A curious mind is a competitive advantage.</span>
          </div>

          <div className="flex items-center gap-5">
            <PWAInstallButton variant="subtle" />
            <span className="tabular-nums">16 permanent disciplines</span>
          </div>
        </div>
      </footer>

      {/* Mobile Thumb Navigation Bar (52px — well within 15% mobile sticky cap with 57px header) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-[52px] bg-[#FCFBF8]/95 backdrop-blur-xs border-t border-[#E0D8CB] grid grid-cols-3"
      >
        {(
          [
            ['today', 'Today', Newspaper],
            ['bookmarks', 'Bookmarks', Bookmark],
            ['discover', 'Discover', Compass],
          ] as const
        ).map(([tab, label, Icon]) => {
          const active = !selectedArticle && activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => handleOpenTab(tab)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer transition-colors ${
                active ? 'text-[#7C2332]' : 'text-[#57524A]'
              }`}
            >
              <Icon className="w-4 h-4" strokeWidth={active ? 2 : 1.6} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
