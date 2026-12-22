import type { Article, BookmarkRecord, Edition } from '../types';

const EDITION_CACHE_PREFIX = 'tff_edition_';
const EDITION_LATEST_KEY = 'tff_latest_edition_key';
const GUEST_BOOKMARKS_KEY = 'tff_guest_bookmarks';
const DISCOVERY_SEEN_KEY = 'tff_discovery_seen';

export function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function cacheEditionLocally(edition: Edition): void {
  try {
    localStorage.setItem(`${EDITION_CACHE_PREFIX}${edition.dateKey}`, JSON.stringify(edition));
    localStorage.setItem(EDITION_LATEST_KEY, edition.dateKey);
  } catch {
    // Ignore storage quota issues
  }
}

export function getCachedEditionLocally(dateKey: string): Edition | null {
  try {
    const raw = localStorage.getItem(`${EDITION_CACHE_PREFIX}${dateKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Edition;
    if (parsed && Array.isArray(parsed.articles) && parsed.articles.length >= 16) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function getLatestCachedEditionLocally(): Edition | null {
  try {
    const latestKey = localStorage.getItem(EDITION_LATEST_KEY);
    if (!latestKey) return null;
    return getCachedEditionLocally(latestKey);
  } catch {
    return null;
  }
}

export function getLocalBookmarks(): BookmarkRecord[] {
  try {
    const raw = localStorage.getItem(GUEST_BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalBookmarks(bookmarks: BookmarkRecord[]): void {
  try {
    localStorage.setItem(GUEST_BOOKMARKS_KEY, JSON.stringify(bookmarks.slice(0, 100)));
  } catch {
    // Ignore storage quota issues
  }
}

export function buildBookmarkRecord(userId: string, article: Article): BookmarkRecord {
  return {
    articleId: article.id,
    userId,
    title: article.title,
    subtitle: article.subtitle,
    category: article.category,
    format: article.format,
    region: article.region,
    readingTimeMinutes: article.readingTimeMinutes,
    editionDate: article.editionDate,
    isSample: article.isSample,
    articlePayload: article,
  };
}

export function getSeenDiscoveryIds(): string[] {
  try {
    const raw = localStorage.getItem(DISCOVERY_SEEN_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(-40) : [];
  } catch {
    return [];
  }
}

export function markDiscoverySeen(id: string): void {
  try {
    const current = getSeenDiscoveryIds().filter((x) => x !== id);
    current.push(id);
    localStorage.setItem(DISCOVERY_SEEN_KEY, JSON.stringify(current.slice(-40)));
  } catch {
    // Ignore
  }
}

const RH_CONNECTIONS_PREFIX = 'tff_rh_conn_';
const RH_ARTICLES_PREFIX = 'tff_rh_art_';

export function cacheRabbitHoleConnections(
  articleId: string,
  links: import('../types').RabbitHoleLink[]
): void {
  try {
    localStorage.setItem(`${RH_CONNECTIONS_PREFIX}${articleId}`, JSON.stringify(links.slice(0, 5)));
  } catch {
    // Ignore storage quota issues
  }
}

export function getCachedRabbitHoleConnections(
  articleId: string
): import('../types').RabbitHoleLink[] | null {
  try {
    const raw = localStorage.getItem(`${RH_CONNECTIONS_PREFIX}${articleId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function cacheRabbitHoleArticle(article: Article): void {
  try {
    localStorage.setItem(`${RH_ARTICLES_PREFIX}${article.id}`, JSON.stringify(article));
  } catch {
    // Ignore storage quota issues
  }
}

export function getCachedRabbitHoleArticle(articleId: string): Article | null {
  try {
    const raw = localStorage.getItem(`${RH_ARTICLES_PREFIX}${articleId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Article;
    return parsed && parsed.title && Array.isArray(parsed.sections) ? parsed : null;
  } catch {
    return null;
  }
}

