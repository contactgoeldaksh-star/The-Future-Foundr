import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  onSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type { Article, BookmarkRecord, Edition } from './types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup Firestore reachability check
export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration — client is offline.');
    }
  }
}

void testConnection();

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await firebaseSignOut(auth);
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120) || 'item-default';
}

function sanitizeArticleForStorage(article: Article): Article {
  return {
    id: sanitizeId(article.id),
    categorySlug: article.categorySlug,
    category: article.category.slice(0, 100),
    format: article.format,
    region: article.region,
    title: article.title.slice(0, 240),
    subtitle: (article.subtitle || '').slice(0, 500),
    readingTimeMinutes: Math.max(1, Math.min(60, Number(article.readingTimeMinutes) || 3)),
    ...(article.subjectCompany ? { subjectCompany: article.subjectCompany.slice(0, 100) } : {}),
    keyConnections: (article.keyConnections || []).slice(0, 6).map((k) => k.slice(0, 48)),
    sections: (article.sections || []).slice(0, 8).map((s) => ({
      heading: s.heading.slice(0, 160),
      body: s.body.slice(0, 2400),
    })),
    ...(article.limitations ? { limitations: article.limitations.slice(0, 900) } : {}),
    finalInsight: (article.finalInsight || '').slice(0, 500),
    ...(article.kairosApplication ? { kairosApplication: article.kairosApplication.slice(0, 800) } : {}),
    ...(article.caseSimulation ? { caseSimulation: article.caseSimulation } : {}),
    sources: (article.sources || []).slice(0, 6).map((src) => ({
      title: src.title.slice(0, 160),
      url: src.url.slice(0, 500),
    })),
    ...(article.evidenceNote ? { evidenceNote: article.evidenceNote.slice(0, 360) } : {}),
    ...(article.imageUrl ? { imageUrl: article.imageUrl.slice(0, 300) } : {}),
    ...(article.imageCaption ? { imageCaption: article.imageCaption.slice(0, 240) } : {}),
    editionDate: article.editionDate.slice(0, 64),
    isSample: Boolean(article.isSample),
  };
}

// Fetch a specific daily edition from Firestore (public non-PII collection)
export async function fetchEditionFromFirestore(dateKey: string): Promise<Edition | null> {
  const safeId = sanitizeId(dateKey);
  const path = `editions/${safeId}`;
  try {
    const snap = await getDoc(doc(db, 'editions', safeId));
    if (!snap.exists()) return null;
    const data = snap.data() as Edition;
    if (!Array.isArray(data.articles) || data.articles.length < 16) return null;
    return data;
  } catch (error) {
    // Allow graceful fallback if offline
    if (error instanceof Error && /offline|unavailable|network/i.test(error.message)) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

// Fetch recent saved editions (satisfies rule resource.data.articleCount >= 16)
export async function fetchRecentEditionsFromFirestore(maxCount = 5): Promise<Edition[]> {
  const path = 'editions';
  try {
    const q = query(
      collection(db, path),
      where('articleCount', '>=', 16),
      orderBy('articleCount', 'desc'),
      limit(Math.min(maxCount, 10))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Edition).sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  } catch (error) {
    if (error instanceof Error && /offline|unavailable|network|index/i.test(error.message)) {
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// Persist a newly generated edition to Firestore (requires verified signed-in user)
export async function saveEditionToFirestore(edition: Edition, uid: string): Promise<void> {
  const safeId = sanitizeId(edition.dateKey);
  const path = `editions/${safeId}`;
  const safeArticles = edition.articles.slice(0, 24).map(sanitizeArticleForStorage);
  if (safeArticles.length < 16) return;

  const payload = {
    editionId: safeId,
    editionNumber: Math.max(1, Math.min(100000, Math.round(edition.editionNumber || 2))),
    dateKey: edition.dateKey.slice(0, 10),
    displayDate: edition.displayDate.slice(0, 64),
    headline: edition.headline.slice(0, 240),
    editorIntro: edition.editorIntro.slice(0, 2000),
    closingThought: edition.closingThought.slice(0, 1200),
    closingQuestion: (edition.closingQuestion || '').slice(0, 600),
    isSample: Boolean(edition.isSample),
    articleCount: safeArticles.length,
    createdBy: sanitizeId(uid),
    createdAt: serverTimestamp(),
    articles: safeArticles,
  };

  try {
    // Editions are immutable once created — check existence first to avoid update error
    const existing = await getDoc(doc(db, 'editions', safeId));
    if (existing.exists()) return;
    await setDoc(doc(db, 'editions', safeId), payload);
  } catch (error) {
    if (error instanceof Error && /already exists|permission/i.test(error.message)) {
      console.warn('Skipped duplicate edition write or insufficient permissions:', error.message);
      return;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// Subscribe to current user's bookmarks in real time
export function subscribeUserBookmarks(
  uid: string,
  onChange: (bookmarks: BookmarkRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/bookmarks`;
  const q = query(
    collection(db, 'users', uid, 'bookmarks'),
    where('userId', '==', uid),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as BookmarkRecord);
      items.sort((a, b) => {
        const ta = (a.savedAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
        const tb = (b.savedAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
        return tb - ta;
      });
      onChange(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError) onError(wrapped as Error);
      }
    }
  );
}

export async function saveBookmarkToFirestore(uid: string, article: Article): Promise<void> {
  const articleId = sanitizeId(article.id);
  const path = `users/${uid}/bookmarks/${articleId}`;
  const cleanArticle = sanitizeArticleForStorage(article);
  const payload = {
    articleId,
    userId: sanitizeId(uid),
    title: cleanArticle.title.slice(0, 260),
    subtitle: (cleanArticle.subtitle || '').slice(0, 600),
    category: cleanArticle.category.slice(0, 100),
    format: cleanArticle.format,
    region: cleanArticle.region,
    readingTimeMinutes: cleanArticle.readingTimeMinutes,
    editionDate: cleanArticle.editionDate.slice(0, 64),
    isSample: cleanArticle.isSample,
    articlePayload: cleanArticle,
    savedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'bookmarks', articleId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeBookmarkFromFirestore(uid: string, articleIdRaw: string): Promise<void> {
  const articleId = sanitizeId(articleIdRaw);
  const path = `users/${uid}/bookmarks/${articleId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'bookmarks', articleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserHistoryTopics(uid: string): Promise<string[]> {
  const path = `users/${uid}/history`;
  try {
    const q = query(
      collection(db, 'users', uid, 'history'),
      where('userId', '==', uid),
      limit(14)
    );
    const snap = await getDocs(q);
    const seen = new Set<string>();
    for (const d of snap.docs) {
      const data = d.data() as { topics?: unknown[] };
      if (Array.isArray(data.topics)) {
        for (const t of data.topics) {
          if (typeof t === 'string' && t.trim()) seen.add(t.trim());
        }
      }
    }
    return Array.from(seen).slice(0, 50);
  } catch {
    return [];
  }
}

export async function logUserHistoryTopics(uid: string, dateKey: string, topics: string[]): Promise<void> {
  const cleanTopics = Array.from(
    new Set(topics.map((t) => t.trim().slice(0, 80)).filter(Boolean))
  ).slice(0, 40);
  if (cleanTopics.length === 0) return;

  const entryId = sanitizeId(dateKey);
  const path = `users/${uid}/history/${entryId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'history', entryId), {
      entryId,
      userId: sanitizeId(uid),
      dateKey: dateKey.slice(0, 10),
      topics: cleanTopics,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    // Non-blocking history logging
    console.warn('Could not log topic history:', path, error);
  }
}
