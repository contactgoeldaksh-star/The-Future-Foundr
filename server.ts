import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { PERMANENT_CATEGORIES } from './src/data/categories';
import type {
  Article,
  ArticleFormat,
  ArticleRegion,
  CategorySlug,
  Edition,
  RabbitHoleConnectionType,
  RabbitHoleLink,
  SourceLink,
} from './src/types';

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), '.data', 'editions');
const RH_CONN_DIR = path.resolve(process.cwd(), '.data', 'rabbit-hole', 'connections');
const RH_ART_DIR = path.resolve(process.cwd(), '.data', 'rabbit-hole', 'articles');
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(RH_CONN_DIR, { recursive: true });
fs.mkdirSync(RH_ART_DIR, { recursive: true });

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const MODEL_NAME = 'gemini-helium';

// In-memory cache + in-flight deduplication locks
const editionCache = new Map<string, Edition>();
const inFlightEditions = new Map<string, Promise<Edition>>();
const rhConnCache = new Map<string, RabbitHoleLink[]>();
const rhArtCache = new Map<string, Article>();
const inFlightRhArticles = new Map<string, Promise<Article>>();

function safeSlugId(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 100) || `rh-${Date.now().toString(36)}`;
}

function readCachedRhConnections(articleId: string): RabbitHoleLink[] | null {
  const key = safeSlugId(articleId);
  if (rhConnCache.has(key)) return rhConnCache.get(key)!;
  const p = path.join(RH_CONN_DIR, `${key}.json`);
  if (!fs.existsSync(p)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(p, 'utf-8')) as RabbitHoleLink[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      rhConnCache.set(key, parsed);
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

function writeCachedRhConnections(articleId: string, links: RabbitHoleLink[]): void {
  const key = safeSlugId(articleId);
  rhConnCache.set(key, links);
  try {
    fs.writeFileSync(path.join(RH_CONN_DIR, `${key}.json`), JSON.stringify(links, null, 2), 'utf-8');
  } catch (err) {
    console.warn('Could not persist Rabbit Hole connections:', err);
  }
}

function readCachedRhArticle(linkId: string): Article | null {
  const key = safeSlugId(linkId);
  if (rhArtCache.has(key)) return rhArtCache.get(key)!;
  const p = path.join(RH_ART_DIR, `${key}.json`);
  if (!fs.existsSync(p)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(p, 'utf-8')) as Article;
    if (parsed && parsed.title && Array.isArray(parsed.sections)) {
      rhArtCache.set(key, parsed);
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

function writeCachedRhArticle(article: Article): void {
  const key = safeSlugId(article.id);
  rhArtCache.set(key, article);
  try {
    fs.writeFileSync(path.join(RH_ART_DIR, `${key}.json`), JSON.stringify(article, null, 2), 'utf-8');
  } catch (err) {
    console.warn('Could not persist Rabbit Hole article:', err);
  }
}

const RABBIT_HOLE_LINKS_SCHEMA = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      id: { type: 'string' },
      targetArticleId: { type: 'string' },
      title: { type: 'string' },
      categorySlug: { type: 'string' },
      teaser: { type: 'string' },
      connectionBridge: { type: 'string' },
      connectionExplanation: { type: 'string' },
      connectionType: {
        type: 'string',
        enum: ['direct', 'cross-disciplinary', 'case-study', 'contrarian', 'research'],
      },
      readingTimeMinutes: { type: 'integer' },
      region: { type: 'string', enum: ['India', 'International', 'Global'] },
    },
    required: [
      'title',
      'categorySlug',
      'teaser',
      'connectionBridge',
      'connectionExplanation',
      'connectionType',
      'readingTimeMinutes',
      'region',
    ],
  },
};

function normalizeRabbitHoleLinks(
  rawList: Array<Record<string, unknown>>,
  validExistingIds: Set<string>
): RabbitHoleLink[] {
  const validSlugs = new Set(PERMANENT_CATEGORIES.map((c) => c.slug));
  const validTypes = new Set<RabbitHoleConnectionType>([
    'direct',
    'cross-disciplinary',
    'case-study',
    'contrarian',
    'research',
  ]);
  const results: RabbitHoleLink[] = [];
  const seenTitles = new Set<string>();

  for (const raw of rawList) {
    const title = String(raw.title || '').trim().slice(0, 180);
    if (!title || seenTitles.has(title.toLowerCase())) continue;
    seenTitles.add(title.toLowerCase());

    const rawSlug = String(raw.categorySlug || '').trim() as CategorySlug;
    const categorySlug: CategorySlug = validSlugs.has(rawSlug) ? rawSlug : 'competitive-strategy';
    const meta = PERMANENT_CATEGORIES.find((c) => c.slug === categorySlug)!;

    const rawType = String(raw.connectionType || 'cross-disciplinary') as RabbitHoleConnectionType;
    const connectionType: RabbitHoleConnectionType = validTypes.has(rawType)
      ? rawType
      : 'cross-disciplinary';

    const rawRegion = String(raw.region || 'Global');
    const region: ArticleRegion =
      rawRegion === 'India' || rawRegion === 'International' || rawRegion === 'Global'
        ? rawRegion
        : 'Global';

    const candidateTarget = raw.targetArticleId ? String(raw.targetArticleId).trim() : '';
    const targetArticleId = validExistingIds.has(candidateTarget) ? candidateTarget : undefined;
    const id = targetArticleId
      ? safeSlugId(`rh-to-${targetArticleId}`)
      : safeSlugId(String(raw.id || `rh-${title.slice(0, 48)}`));

    results.push({
      id,
      ...(targetArticleId ? { targetArticleId } : {}),
      title,
      categorySlug,
      category: meta.name,
      teaser: String(raw.teaser || '').slice(0, 220),
      connectionBridge: String(raw.connectionBridge || `Idea → ${meta.shortName}`).slice(0, 64),
      connectionExplanation: String(raw.connectionExplanation || '').slice(0, 280),
      connectionType,
      readingTimeMinutes: Math.max(2, Math.min(10, Number(raw.readingTimeMinutes) || 3)),
      region,
    });
    if (results.length >= 4) break;
  }
  return results;
}

function getSafeDateKey(raw: unknown): string {
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return raw;
  }
  return new Date().toISOString().slice(0, 10);
}

function readPersistedEdition(dateKey: string): Edition | null {
  if (editionCache.has(dateKey)) {
    return editionCache.get(dateKey)!;
  }
  const filePath = path.join(DATA_DIR, `${dateKey}.json`);
  if (fs.existsSync(filePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as Edition;
      if (parsed && Array.isArray(parsed.articles) && parsed.articles.length >= 16) {
        editionCache.set(dateKey, parsed);
        return parsed;
      }
    } catch {
      return null;
    }
  }
  return null;
}

function persistEdition(edition: Edition): void {
  editionCache.set(edition.dateKey, edition);
  const filePath = path.join(DATA_DIR, `${edition.dateKey}.json`);
  try {
    fs.writeFileSync(filePath, JSON.stringify(edition, null, 2), 'utf-8');
  } catch (err) {
    console.warn('Could not persist edition to local disk cache:', err);
  }
}

function formatDisplayDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return dt.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function extractCitations(interaction: unknown): SourceLink[] {
  const seen = new Set<string>();
  const links: SourceLink[] = [];
  const obj = interaction as {
    steps?: Array<{
      type?: string;
      content?: Array<{
        type?: string;
        annotations?: Array<{ type?: string; url?: string; title?: string }>;
      }>;
    }>;
  };
  for (const step of obj.steps ?? []) {
    if (step.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block.type === 'text') {
          for (const ann of block.annotations ?? []) {
            if (ann.type === 'url_citation' && ann.url && !seen.has(ann.url)) {
              if (/^https?:\/\//i.test(ann.url)) {
                seen.add(ann.url);
                links.push({
                  title: ann.title?.trim() || new URL(ann.url).hostname,
                  url: ann.url,
                });
              }
            }
          }
        }
      }
    }
  }
  return links.slice(0, 6);
}

function safeParseJson<T>(text: string): T {
  const cleaned = text
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const startObj = cleaned.indexOf('{');
    const startArr = cleaned.indexOf('[');
    let start = -1;
    let end = -1;
    if (startObj !== -1 && (startArr === -1 || startObj < startArr)) {
      start = startObj;
      end = cleaned.lastIndexOf('}');
    } else if (startArr !== -1) {
      start = startArr;
      end = cleaned.lastIndexOf(']');
    }
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1)) as T;
    }
    throw new Error('Model returned unparseable JSON output.');
  }
}

function normalizeArticle(
  raw: Record<string, unknown>,
  slug: CategorySlug,
  displayDate: string,
  dateKey: string,
  fallbackSources: SourceLink[] = []
): Article {
  const meta = PERMANENT_CATEGORIES.find((c) => c.slug === slug)!;
  const formatRaw = String(raw.format || 'INSIGHT').toUpperCase();
  const format: ArticleFormat =
    formatRaw === 'FEATURE' || formatRaw === 'INSIGHT' || formatRaw === 'DISCOVERY'
      ? formatRaw
      : 'INSIGHT';
  const regionRaw = String(raw.region || 'Global');
  const region: ArticleRegion =
    regionRaw === 'India' || regionRaw === 'International' || regionRaw === 'Global'
      ? regionRaw
      : 'Global';

  const sections = Array.isArray(raw.sections)
    ? raw.sections
        .map((s) => {
          const item = s as { heading?: unknown; body?: unknown };
          return {
            heading: String(item.heading || 'Key Mechanism').slice(0, 140),
            body: String(item.body || '').slice(0, 2200),
          };
        })
        .filter((s) => s.body.trim().length > 10)
    : [];

  const safeSources: SourceLink[] = [];
  if (Array.isArray(raw.sources)) {
    for (const s of raw.sources) {
      const obj = s as { title?: unknown; url?: unknown };
      if (typeof obj.url === 'string' && /^https?:\/\//i.test(obj.url)) {
        safeSources.push({
          title: String(obj.title || obj.url).slice(0, 160),
          url: obj.url,
        });
      }
    }
  }
  const mergedSources = safeSources.length > 0 ? safeSources.slice(0, 5) : fallbackSources.slice(0, 4);

  const safeId = `ed-${dateKey}-${slug}`.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);

  return {
    id: safeId,
    categorySlug: slug,
    category: meta.name,
    format,
    region,
    title: String(raw.title || `${meta.shortName} Dispatch`).slice(0, 240),
    subtitle: String(raw.subtitle || '').slice(0, 500),
    readingTimeMinutes: Math.max(2, Math.min(12, Number(raw.readingTimeMinutes) || (format === 'FEATURE' ? 5 : 3))),
    subjectCompany: raw.subjectCompany ? String(raw.subjectCompany).slice(0, 100) : undefined,
    keyConnections: Array.isArray(raw.keyConnections)
      ? raw.keyConnections.map((k) => String(k).slice(0, 40)).slice(0, 4)
      : [meta.capability],
    sections:
      sections.length > 0
        ? sections
        : [{ heading: 'Editorial Analysis', body: String(raw.finalInsight || 'Analysis unavailable.') }],
    limitations: raw.limitations ? String(raw.limitations).slice(0, 800) : undefined,
    finalInsight: String(raw.finalInsight || '').slice(0, 400),
    kairosApplication: raw.kairosApplication ? String(raw.kairosApplication).slice(0, 700) : undefined,
    caseSimulation:
      raw.caseSimulation &&
      typeof raw.caseSimulation === 'object' &&
      Array.isArray((raw.caseSimulation as { options?: unknown[] }).options)
        ? {
            prompt: String((raw.caseSimulation as { prompt?: unknown }).prompt || ''),
            context: String((raw.caseSimulation as { context?: unknown }).context || ''),
            editorialVerdict: String((raw.caseSimulation as { editorialVerdict?: unknown }).editorialVerdict || ''),
            options: ((raw.caseSimulation as { options: Array<Record<string, unknown>> }).options || [])
              .slice(0, 3)
              .map((o, idx) => ({
                id: String(o.id || `opt-${idx + 1}`),
                label: String(o.label || `Option ${idx + 1}`),
                approach: String(o.approach || ''),
                tradeOffs: String(o.tradeOffs || ''),
                secondOrderEffect: String(o.secondOrderEffect || ''),
              })),
          }
        : undefined,
    sources: mergedSources,
    evidenceNote: raw.evidenceNote
      ? String(raw.evidenceNote).slice(0, 320)
      : 'Generated via editorial analysis. Verify exact company metrics against primary filings.',
    editionDate: displayDate,
    isSample: false,
  };
}

const ARTICLE_ITEM_SCHEMA = {
  type: 'object',
  properties: {
    categorySlug: { type: 'string' },
    format: { type: 'string', enum: ['FEATURE', 'INSIGHT', 'DISCOVERY'] },
    region: { type: 'string', enum: ['India', 'International', 'Global'] },
    subjectCompany: { type: 'string' },
    title: { type: 'string' },
    subtitle: { type: 'string' },
    readingTimeMinutes: { type: 'integer' },
    keyConnections: { type: 'array', items: { type: 'string' } },
    sections: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          heading: { type: 'string' },
          body: { type: 'string' },
        },
        required: ['heading', 'body'],
      },
    },
    limitations: { type: 'string' },
    finalInsight: { type: 'string' },
    kairosApplication: { type: 'string' },
    evidenceNote: { type: 'string' },
  },
  required: [
    'categorySlug',
    'format',
    'region',
    'title',
    'subtitle',
    'readingTimeMinutes',
    'keyConnections',
    'sections',
    'finalInsight',
    'evidenceNote',
  ],
};

const SYSTEM_INSTRUCTION = `You are the senior editor of The Future Foundr — a prestigious, MBA-level daily business intelligence publication combining The Economist's rigor, a premium magazine's storytelling, and a pragmatic entrepreneur's commercial clarity.

Editorial voice:
- Curious, analytical, direct, intellectually honest.
- Explain real-world business mechanics across marketing, psychology, finance, operations, and strategy.
- NEVER write motivational fluff, textbook definitions, generic AI filler, or bullet-dump essays.
- Roughly 50:50 India vs International examples. Favor lesser-known, genuinely instructive brands and companies over clichés.
- Factual discipline: NEVER fabricate statistics, revenue figures, research citations, or URLs. If illustrating finance/pricing math, explicitly label numbers as a hypothetical example. Distinguish verified facts from editorial interpretation.
- Include "kairosApplication" ONLY on 1-2 articles where it fits naturally (Kairos is a student-focused marketing and activation business). Omit or leave empty elsewhere.`;

async function generateBatch(
  slugs: CategorySlug[],
  dateKey: string,
  excludeTopics: string[],
  useSearchGrounding = false
): Promise<{ articles: Article[]; citations: SourceLink[] }> {
  const displayDate = formatDisplayDate(dateKey);
  const categorySpecs = slugs
    .map((slug) => {
      const m = PERMANENT_CATEGORIES.find((c) => c.slug === slug)!;
      return `- ${slug} ("${m.name}"): ${m.description}`;
    })
    .join('\n');

  const avoidLine =
    excludeTopics.length > 0
      ? `Avoid repeating these previously covered companies/concepts: ${excludeTopics.slice(0, 40).join(', ')}.`
      : 'Avoid overused examples like Apple iPhone, Nike Just Do It, or Zomato generic ads; dig deeper into surprising companies or regional gems.';

  const prompt = `Produce today's (${displayDate}) editorial batch for these exact ${slugs.length} categories:
${categorySpecs}

Requirements:
1. Return one substantive, compelling article for EACH listed categorySlug.
2. Balance regions roughly 50:50 between India and International/Global across this batch.
3. Vary formats: include 1 FEATURE (4 distinct sections, 4–6 min read), and mix INSIGHT (3 sections, 3–4 min read) and DISCOVERY (2 crisp sections, 2–3 min read).
4. ${avoidLine}
5. For "current-developments", cover a genuine recent business development and clearly distinguish reported facts from strategic implications. Do NOT invent URLs.
6. Return ONLY a JSON array matching the requested fields. No markdown fences.`;

  if (useSearchGrounding) {
    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: `${prompt}\n\nEach JSON object must contain keys: categorySlug, format ("FEATURE"|"INSIGHT"|"DISCOVERY"), region ("India"|"International"|"Global"), subjectCompany, title, subtitle, readingTimeMinutes (number), keyConnections (array of 2-3 short strings), sections (array of {heading, body}), limitations (optional string), finalInsight (1 sharp closing sentence), kairosApplication (optional string), evidenceNote (honest note on sources/facts).`,
      system_instruction: SYSTEM_INSTRUCTION,
      tools: [{ type: 'google_search' }],
      store: false,
    });
    const text = interaction.output_text?.trim();
    if (!text) throw new Error('Gemini returned empty text for grounded batch.');
    const citations = extractCitations(interaction);
    const rawArr = safeParseJson<Array<Record<string, unknown>>>(text);
    const list = Array.isArray(rawArr) ? rawArr : [];
    const articles = slugs.map((slug) => {
      const found = list.find((item) => String(item.categorySlug || '').trim() === slug);
      if (!found) {
        throw new Error(`Generated batch missing required category: ${slug}`);
      }
      return normalizeArticle(
        found,
        slug,
        displayDate,
        dateKey,
        slug === 'current-developments' ? citations : []
      );
    });
    return { articles, citations };
  }

  const interaction = await ai.interactions.create({
    model: MODEL_NAME,
    input: prompt,
    system_instruction: SYSTEM_INSTRUCTION,
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'array',
        items: ARTICLE_ITEM_SCHEMA,
      },
    },
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) throw new Error('Gemini returned empty response for editorial batch.');
  const rawArr = safeParseJson<Array<Record<string, unknown>>>(text);
  const articles = slugs.map((slug) => {
    const found = rawArr.find((item) => String(item.categorySlug || '').trim() === slug);
    if (!found) {
      throw new Error(`Generated batch missing required category: ${slug}`);
    }
    return normalizeArticle(found, slug, displayDate, dateKey);
  });
  return { articles, citations: [] };
}

async function generateEditionFraming(
  dateKey: string,
  titles: string[]
): Promise<{ headline: string; editorIntro: string; closingThought: string; closingQuestion: string; caseSimulation?: Article['caseSimulation'] }> {
  const displayDate = formatDisplayDate(dateKey);
  const interaction = await ai.interactions.create({
    model: MODEL_NAME,
    input: `Given today's (${displayDate}) edition articles:\n${titles.map((t, i) => `${i + 1}. ${t}`).join('\n')}\n\nWrite:\n1. headline: A sharp Economist-caliber edition headline capturing the unifying commercial tension (no fluff, max 14 words).\n2. editorIntro: A concise 2-3 sentence editor's note framing why these stories belong together.\n3. closingThought: 2 sharp closing sentences.\n4. closingQuestion: 1 provocative business question for a founder to sit with.\n5. caseSimulation: An optional realistic business dilemma with 3 distinct strategic options and trade-off analysis.`,
    system_instruction: SYSTEM_INSTRUCTION,
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          headline: { type: 'string' },
          editorIntro: { type: 'string' },
          closingThought: { type: 'string' },
          closingQuestion: { type: 'string' },
          caseSimulation: {
            type: 'object',
            properties: {
              prompt: { type: 'string' },
              context: { type: 'string' },
              editorialVerdict: { type: 'string' },
              options: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    label: { type: 'string' },
                    approach: { type: 'string' },
                    tradeOffs: { type: 'string' },
                    secondOrderEffect: { type: 'string' },
                  },
                  required: ['id', 'label', 'approach', 'tradeOffs', 'secondOrderEffect'],
                },
              },
            },
            required: ['prompt', 'context', 'editorialVerdict', 'options'],
          },
        },
        required: ['headline', 'editorIntro', 'closingThought', 'closingQuestion'],
      },
    },
    store: false,
  });

  return safeParseJson(interaction.output_text?.trim() || '{}');
}

function mapGeminiError(err: unknown): { status: number; message: string; code: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (/429|RESOURCE_EXHAUSTED|quota|rate limit/i.test(msg)) {
    return {
      status: 429,
      code: 'QUOTA_EXCEEDED',
      message:
        'Gemini usage quota reached for now. Showing your most recent saved edition — please try generating again later.',
    };
  }
  if (/403|API_KEY_INVALID|PERMISSION_DENIED|api key/i.test(msg)) {
    return {
      status: 503,
      code: 'API_KEY_ERROR',
      message:
        'Gemini API access is currently unavailable. Please verify your API key in Settings > Secrets.',
    };
  }
  return {
    status: 500,
    code: 'GENERATION_FAILED',
    message: msg.slice(0, 260) || 'Unable to generate today’s live edition right now.',
  };
}

async function runEditionGeneration(
  dateKey: string,
  editionNumber: number,
  excludeTopics: string[]
): Promise<Edition> {
  const batch1Slugs: CategorySlug[] = [
    'brand-strategy',
    'consumer-psychology',
    'd2c-startups',
    'marketing-campaigns',
    'pricing-revenue',
    'sales-funnels',
  ];
  const batch2Slugs: CategorySlug[] = [
    'business-failures',
    'finance-entrepreneurs',
    'operations-supply-chain',
    'economics-real-world',
    'competitive-strategy',
  ];
  const batch3Slugs: CategorySlug[] = [
    'technology-ai',
    'negotiation-leadership',
    'research-experiments',
    'current-developments',
    'consulting-problem-solving',
  ];

  // Run all 3 category batches in parallel to cover all 16 categories swiftly
  const [b1, b2, b3] = await Promise.all([
    generateBatch(batch1Slugs, dateKey, excludeTopics, false),
    generateBatch(batch2Slugs, dateKey, excludeTopics, false),
    generateBatch(batch3Slugs, dateKey, excludeTopics, true),
  ]);

  const allArticles = [...b1.articles, ...b2.articles, ...b3.articles];

  // Verify all 16 permanent categories are present
  const presentSlugs = new Set(allArticles.map((a) => a.categorySlug));
  const missing = PERMANENT_CATEGORIES.filter((c) => !presentSlugs.has(c.slug));
  if (missing.length > 0) {
    throw new Error(`Incomplete edition generated; missing categories: ${missing.map((m) => m.name).join(', ')}`);
  }

  const framing = await generateEditionFraming(
    dateKey,
    allArticles.map((a) => `${a.category}: ${a.title}`)
  );

  // Attach the optional interactive case simulation to the sales/strategy article
  if (framing.caseSimulation && framing.caseSimulation.options?.length >= 2) {
    const target =
      allArticles.find((a) => a.categorySlug === 'sales-funnels') ||
      allArticles.find((a) => a.categorySlug === 'competitive-strategy') ||
      allArticles[0];
    if (target) {
      target.caseSimulation = framing.caseSimulation;
    }
  }

  const edition: Edition = {
    editionId: dateKey,
    editionNumber: Math.max(2, editionNumber || 2),
    dateKey,
    displayDate: formatDisplayDate(dateKey),
    headline: framing.headline || 'Notes on Advantage, Friction, and Commercial Judgment',
    editorIntro: framing.editorIntro || 'Sixteen multidisciplinary briefings across Indian and international markets.',
    closingThought: framing.closingThought || 'Strong strategy connects psychology, unit economics, and operations into one system.',
    closingQuestion: framing.closingQuestion || 'Which assumption in your business model has gone longest without being tested?',
    isSample: false,
    articleCount: allArticles.length,
    articles: allArticles,
  };

  persistEdition(edition);
  return edition;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Check if a live edition exists for a given date
  app.get('/api/edition/:dateKey', (req: Request, res: Response) => {
    const dateKey = getSafeDateKey(req.params.dateKey);
    const saved = readPersistedEdition(dateKey);
    if (!saved) {
      res.status(404).json({ error: 'Edition not found' });
      return;
    }
    res.json({ edition: saved });
  });

  // List available live cached editions
  app.get('/api/editions', (_req: Request, res: Response) => {
    try {
      const files = fs.readdirSync(DATA_DIR).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().reverse();
      const editions: Edition[] = [];
      for (const file of files.slice(0, 7)) {
        const key = file.replace('.json', '');
        const ed = readPersistedEdition(key);
        if (ed) editions.push(ed);
      }
      res.json({ editions });
    } catch {
      res.json({ editions: [] });
    }
  });

  // Generate today's live 16-category edition (deduplicated & cached)
  app.post('/api/edition/generate', async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          code: 'API_KEY_MISSING',
          error: 'Gemini API key is not configured on the server. Add it in Settings > Secrets to generate live editions.',
        });
        return;
      }

      const dateKey = getSafeDateKey(req.body?.dateKey);
      const force = Boolean(req.body?.force);
      const editionNumber = Number(req.body?.editionNumber) || 2;
      const excludeTopics = Array.isArray(req.body?.excludeTopics)
        ? req.body.excludeTopics.map((x: unknown) => String(x).slice(0, 80)).slice(0, 50)
        : [];

      if (!force) {
        const existing = readPersistedEdition(dateKey);
        if (existing) {
          res.json({ edition: existing, cached: true });
          return;
        }
      }

      let pending = inFlightEditions.get(dateKey);
      if (!pending) {
        pending = runEditionGeneration(dateKey, editionNumber, excludeTopics).finally(() => {
          inFlightEditions.delete(dateKey);
        });
        inFlightEditions.set(dateKey, pending);
      }

      const edition = await pending;
      res.json({ edition, cached: false });
    } catch (err) {
      const mapped = mapGeminiError(err);
      console.error('Edition generation error:', err);
      res.status(mapped.status).json({ code: mapped.code, error: mapped.message });
    }
  });

  // Generate a single Random Discovery item from any of the 16 categories
  app.post('/api/discover', async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          code: 'API_KEY_MISSING',
          error: 'Live discovery requires a configured Gemini API key.',
        });
        return;
      }

      const excludeTopics = Array.isArray(req.body?.excludeTopics)
        ? req.body.excludeTopics.map((x: unknown) => String(x).slice(0, 80)).slice(0, 50)
        : [];
      const excludeSlugs = Array.isArray(req.body?.excludeSlugs)
        ? req.body.excludeSlugs.map((x: unknown) => String(x))
        : [];

      let candidateCategories = PERMANENT_CATEGORIES.filter((c) => !excludeSlugs.includes(c.slug));
      if (candidateCategories.length === 0) candidateCategories = PERMANENT_CATEGORIES;
      const picked = candidateCategories[Math.floor(Math.random() * candidateCategories.length)];
      const regionPick: ArticleRegion = Math.random() < 0.5 ? 'India' : 'International';
      const dateKey = new Date().toISOString().slice(0, 10);
      const displayDate = formatDisplayDate(dateKey);

      const prompt = `Generate ONE fascinating, surprising, MBA-level magazine learning item for the category "${picked.name}" (${picked.description}).
Focus on a ${regionPick} business, regional brand, unusual economic model, or documented behavioural experiment that is NOT commonly over-discussed.
Avoid these topics/brands already seen: ${excludeTopics.join(', ') || 'none'}.
Do NOT invent statistics, fake citations, or fake URLs. Clearly mark any illustrative math as hypothetical.`;

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction: SYSTEM_INSTRUCTION,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: ARTICLE_ITEM_SCHEMA,
        },
        store: false,
      });

      const raw = safeParseJson<Record<string, unknown>>(interaction.output_text?.trim() || '{}');
      const article = normalizeArticle(raw, picked.slug, displayDate, dateKey);
      // Guarantee unique ID per discovery pull
      article.id = `disc-${picked.slug}-${Date.now().toString(36)}`;
      res.json({ article });
    } catch (err) {
      const mapped = mapGeminiError(err);
      console.error('Random discovery error:', err);
      res.status(mapped.status).json({ code: mapped.code, error: mapped.message });
    }
  });

  // --- THE RABBIT HOLE: Contextual Cross-Disciplinary Discovery Engine ---

  // 1. Fetch or generate 4 intellectually diverse Rabbit Hole recommendations for an article
  app.post('/api/rabbit-hole/connections', async (req: Request, res: Response) => {
    try {
      const article = req.body?.article as Partial<Article> | undefined;
      if (!article || !article.id || !article.title) {
        res.status(400).json({ error: 'Valid article object is required.' });
        return;
      }

      const cached = readCachedRhConnections(article.id);
      if (cached) {
        res.json({ links: cached, cached: true });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          code: 'API_KEY_MISSING',
          error: 'Gemini API key is not configured for live Rabbit Hole connections.',
        });
        return;
      }

      const existingCandidates = Array.isArray(req.body?.existingCandidates)
        ? (req.body.existingCandidates as Array<{ id: string; title: string; category: string }>).slice(0, 20)
        : [];
      const excludeTitles = Array.isArray(req.body?.excludeTitles)
        ? req.body.excludeTitles.map((t: unknown) => String(t).slice(0, 120)).slice(0, 25)
        : [];

      const validExistingIds = new Set(existingCandidates.map((c) => String(c.id)));
      const candidateListText =
        existingCandidates.length > 0
          ? existingCandidates.map((c) => `- id="${c.id}" | ${c.category}: "${c.title}"`).join('\n')
          : 'None provided.';

      const validSlugsList = PERMANENT_CATEGORIES.map((c) => c.slug).join(', ');
      const prompt = `You are curating "Go Down The Rabbit Hole" links at the end of this article from The Future Foundr:
Title: "${article.title}"
Category: ${article.category || article.categorySlug}
Region: ${article.region || 'Global'}
Core Summary: "${article.subtitle || ''} ${article.finalInsight || ''}"

Existing articles you may optionally link to (copy exact id into targetArticleId if strongly connected):
${candidateListText}

Already seen / exclude: ${excludeTitles.join('; ') || 'none'}

Recommend EXACTLY 4 intellectually surprising, genuinely connected next reads across DIFFERENT disciplines.
Rules:
1. Do NOT recommend 4 variations of the same topic or claim false causal links.
2. Aim for a rich mixture of connectionType values: "cross-disciplinary", "case-study", "contrarian", and "research" (or "direct" for one strong anchor).
3. Include 1–2 links to existing articles above (using exact targetArticleId) ONLY when truly meaningful, and 2–3 fresh concepts/real-world case studies outside the list (omit targetArticleId for fresh ones).
4. Roughly balance India and International/Global examples.
5. Valid categorySlug values: ${validSlugsList}.
6. connectionBridge must be a crisp 2-word bridge like "Psychology → Pricing" or "Operations → Strategy".
7. connectionExplanation must concisely explain HOW this idea connects intellectually without fabricating causality.`;

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction: SYSTEM_INSTRUCTION,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: RABBIT_HOLE_LINKS_SCHEMA,
        },
        store: false,
      });

      const raw = safeParseJson<Array<Record<string, unknown>>>(interaction.output_text?.trim() || '[]');
      const links = normalizeRabbitHoleLinks(Array.isArray(raw) ? raw : [], validExistingIds);
      if (links.length === 0) {
        throw new Error('Could not build valid Rabbit Hole recommendations.');
      }

      writeCachedRhConnections(article.id, links);
      res.json({ links, cached: false });
    } catch (err) {
      const mapped = mapGeminiError(err);
      console.error('Rabbit Hole connections error:', err);
      res.status(mapped.status).json({ code: mapped.code, error: mapped.message });
    }
  });

  // 2. Open or generate on-demand a full Rabbit Hole discovery article (with its own follow-on links)
  app.post('/api/rabbit-hole/article', async (req: Request, res: Response) => {
    try {
      const link = req.body?.link as Partial<RabbitHoleLink> | undefined;
      if (!link || !link.title) {
        res.status(400).json({ error: 'Valid Rabbit Hole link is required.' });
        return;
      }

      const linkId = safeSlugId(String(link.id || `rh-${link.title.slice(0, 48)}`));
      const cached = readCachedRhArticle(linkId);
      if (cached) {
        res.json({ article: cached, cached: true });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          code: 'API_KEY_MISSING',
          error: 'Gemini API key is required to generate this discovery on demand.',
        });
        return;
      }

      let pending = inFlightRhArticles.get(linkId);
      if (!pending) {
        pending = (async () => {
          const parentTitle = String(req.body?.parentArticleTitle || '').slice(0, 200);
          const excludeTitles = Array.isArray(req.body?.excludeTitles)
            ? req.body.excludeTitles.map((t: unknown) => String(t).slice(0, 120)).slice(0, 30)
            : [];
          const validSlugs = new Set(PERMANENT_CATEGORIES.map((c) => c.slug));
          const categorySlug: CategorySlug = validSlugs.has(link.categorySlug as CategorySlug)
            ? (link.categorySlug as CategorySlug)
            : 'consumer-psychology';
          const dateKey = new Date().toISOString().slice(0, 10);
          const displayDate = formatDisplayDate(dateKey);

          const prompt = `Write a compelling, Economist-caliber Rabbit Hole editorial article for The Future Foundr:
Title: "${link.title}"
Category: ${categorySlug}
Region lens: ${link.region || 'Global'}
Premise / Teaser: "${link.teaser || ''}"
${parentTitle ? `Connected from previous article: "${parentTitle}" via bridge "${link.connectionBridge || ''}" (${link.connectionExplanation || ''}).` : ''}

Avoid repeating these topics already in the reader's trail: ${excludeTitles.join('; ') || 'none'}.

Return JSON containing:
- The full article (3–4 substantive sections, real-world mechanics, limitations/nuance, sharp finalInsight, honest evidenceNote; NEVER fabricate statistics or fake URLs; mark any illustrative math as hypothetical).
- topics (3 short strings), concepts (3 short strings), industries (2 short strings), companies (1–2 real names if applicable).
- rabbitHole: 4 diverse follow-on connections across DIFFERENT categories so the reader can keep exploring (valid categorySlug: ${Array.from(validSlugs).join(', ')}).`;

          const interaction = await ai.interactions.create({
            model: MODEL_NAME,
            input: prompt,
            system_instruction: SYSTEM_INSTRUCTION,
            generation_config: { thinking_level: 'low' },
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  ...ARTICLE_ITEM_SCHEMA.properties,
                  topics: { type: 'array', items: { type: 'string' } },
                  concepts: { type: 'array', items: { type: 'string' } },
                  industries: { type: 'array', items: { type: 'string' } },
                  companies: { type: 'array', items: { type: 'string' } },
                  rabbitHole: RABBIT_HOLE_LINKS_SCHEMA,
                },
                required: [...ARTICLE_ITEM_SCHEMA.required, 'rabbitHole'],
              },
            },
            store: false,
          });

          const raw = safeParseJson<Record<string, unknown>>(interaction.output_text?.trim() || '{}');
          const article = normalizeArticle(raw, categorySlug, displayDate, dateKey);
          article.id = linkId;
          article.editionDate = `Rabbit Hole · ${displayDate}`;
          article.topics = Array.isArray(raw.topics) ? raw.topics.map(String).slice(0, 5) : undefined;
          article.concepts = Array.isArray(raw.concepts) ? raw.concepts.map(String).slice(0, 5) : undefined;
          article.industries = Array.isArray(raw.industries) ? raw.industries.map(String).slice(0, 4) : undefined;
          article.companies = Array.isArray(raw.companies) ? raw.companies.map(String).slice(0, 4) : undefined;

          if (Array.isArray(raw.rabbitHole)) {
            const links = normalizeRabbitHoleLinks(
              raw.rabbitHole as Array<Record<string, unknown>>,
              new Set()
            );
            article.rabbitHole = links;
            writeCachedRhConnections(article.id, links);
          }

          writeCachedRhArticle(article);
          return article;
        })().finally(() => {
          inFlightRhArticles.delete(linkId);
        });
        inFlightRhArticles.set(linkId, pending);
      }

      const article = await pending;
      res.json({ article, cached: false });
    } catch (err) {
      const mapped = mapGeminiError(err);
      console.error('Rabbit Hole article generation error:', err);
      res.status(mapped.status).json({ code: mapped.code, error: mapped.message });
    }
  });

  // 3. Random Rabbit Hole starter: picks an unexpected subject & returns starter article + 4 cross-disciplinary leads
  app.post('/api/rabbit-hole/random', async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          code: 'API_KEY_MISSING',
          error: 'Live Random Rabbit Hole requires a configured Gemini API key.',
        });
        return;
      }

      const excludeTopics = Array.isArray(req.body?.excludeTopics)
        ? req.body.excludeTopics.map((x: unknown) => String(x).slice(0, 80)).slice(0, 40)
        : [];
      const picked = PERMANENT_CATEGORIES[Math.floor(Math.random() * PERMANENT_CATEGORIES.length)];
      const regionPick: ArticleRegion = Math.random() < 0.5 ? 'India' : 'International';
      const dateKey = new Date().toISOString().slice(0, 10);
      const displayDate = formatDisplayDate(dateKey);
      const validSlugs = PERMANENT_CATEGORIES.map((c) => c.slug);

      const prompt = `Start a brand-new "Random Rabbit Hole" exploration for an intellectually curious business reader.
Pick ONE genuinely surprising, lesser-known ${regionPick} business story, behavioural experiment, pricing paradox, or operational quirk inside "${picked.name}".
Avoid repeating: ${excludeTopics.join(', ') || 'none'}.
Do NOT invent statistics or URLs; clearly mark any illustrative numbers as hypothetical.
Include 4 wildly interesting, non-repetitive follow-on links in rabbitHole across DIFFERENT disciplines (valid categorySlug: ${validSlugs.join(', ')}) so one idea leads organically to the next.`;

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction: SYSTEM_INSTRUCTION,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              ...ARTICLE_ITEM_SCHEMA.properties,
              topics: { type: 'array', items: { type: 'string' } },
              concepts: { type: 'array', items: { type: 'string' } },
              industries: { type: 'array', items: { type: 'string' } },
              companies: { type: 'array', items: { type: 'string' } },
              rabbitHole: RABBIT_HOLE_LINKS_SCHEMA,
            },
            required: [...ARTICLE_ITEM_SCHEMA.required, 'rabbitHole'],
          },
        },
        store: false,
      });

      const raw = safeParseJson<Record<string, unknown>>(interaction.output_text?.trim() || '{}');
      const article = normalizeArticle(raw, picked.slug, displayDate, dateKey);
      article.id = `rh-start-${picked.slug}-${Date.now().toString(36)}`;
      article.editionDate = `Rabbit Hole · ${displayDate}`;
      article.topics = Array.isArray(raw.topics) ? raw.topics.map(String).slice(0, 5) : undefined;
      article.concepts = Array.isArray(raw.concepts) ? raw.concepts.map(String).slice(0, 5) : undefined;
      article.industries = Array.isArray(raw.industries) ? raw.industries.map(String).slice(0, 4) : undefined;
      article.companies = Array.isArray(raw.companies) ? raw.companies.map(String).slice(0, 4) : undefined;

      if (Array.isArray(raw.rabbitHole)) {
        const links = normalizeRabbitHoleLinks(
          raw.rabbitHole as Array<Record<string, unknown>>,
          new Set()
        );
        article.rabbitHole = links;
        writeCachedRhConnections(article.id, links);
      }

      writeCachedRhArticle(article);
      res.json({ article });
    } catch (err) {
      const mapped = mapGeminiError(err);
      console.error('Random Rabbit Hole error:', err);
      res.status(mapped.status).json({ code: mapped.code, error: mapped.message });
    }
  });

  // Vite middleware in dev vs static dist in production
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });

    // Vite 8 still injects /@vite/client with a ws://...:24678 connection in
    // middlewareMode even when hmr/ws are false. Serve a clean WebSocket-free
    // shim preserving CSS injection and HMR context APIs.
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.type('application/javascript');
      res.send(`
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if (typeof document !== 'undefined') {
  document.querySelectorAll('style[data-vite-dev-id]').forEach((el) => {
    sheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
}
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id="' + CSS.escape(id) + '"]').forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style && style.parentNode) {
    style.parentNode.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay extends (typeof HTMLElement !== 'undefined' ? HTMLElement : Object) {}
`);
    });

    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`The Future Foundr running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
