import { GoogleGenAI } from '@google/genai';
import { PERMANENT_CATEGORIES } from '../../../src/data/categories';
import type {
  Article,
  ArticleFormat,
  ArticleRegion,
  CategorySlug,
  Edition,
  RabbitHoleConnectionType,
  RabbitHoleLink,
  SourceLink,
} from '../../../src/types';

const MODEL_NAME = 'gemini-helium';

// Best-effort warm-container caches (durable persistence lives in Firestore + client localStorage)
const editionCache = new Map<string, Edition>();
const inFlightEditions = new Map<string, Promise<Edition>>();
const rhConnCache = new Map<string, RabbitHoleLink[]>();
const rhArtCache = new Map<string, Article>();
const inFlightRhArticles = new Map<string, Promise<Article>>();

function getGeminiApiKey(): string | undefined {
  return process.env.GEMINI_API_KEY?.trim() || undefined;
}

function getAiClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export function safeSlugId(raw: string): string {
  return (
    raw
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 100) || `rh-${Date.now().toString(36)}`
  );
}

export function getSafeDateKey(raw: unknown): string {
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return raw;
  }
  return new Date().toISOString().slice(0, 10);
}

export function readCachedEdition(dateKey: string): Edition | null {
  return editionCache.get(dateKey) ?? null;
}

export function listCachedEditions(): Edition[] {
  return Array.from(editionCache.values())
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
    .slice(0, 7);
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

export function mapGeminiError(err: unknown): { status: number; message: string; code: string } {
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
        'Gemini API access is currently unavailable. Verify GEMINI_API_KEY in your hosting environment variables.',
    };
  }
  return {
    status: 500,
    code: 'GENERATION_FAILED',
    message: msg.slice(0, 260) || 'Unable to complete the request right now.',
  };
}

export function ensureApiKeyResponse(): Response | null {
  if (!getGeminiApiKey()) {
    return jsonResponse(
      {
        code: 'API_KEY_MISSING',
        error:
          'GEMINI_API_KEY is not configured on the server. Add it in your deployment environment variables to enable live AI generation.',
      },
      503
    );
  }
  return null;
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
    readingTimeMinutes: Math.max(
      2,
      Math.min(12, Number(raw.readingTimeMinutes) || (format === 'FEATURE' ? 5 : 3))
    ),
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
            editorialVerdict: String(
              (raw.caseSimulation as { editorialVerdict?: unknown }).editorialVerdict || ''
            ),
            options: (
              (raw.caseSimulation as { options: Array<Record<string, unknown>> }).options || []
            )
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

async function generateBatch(
  ai: GoogleGenAI,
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
  ai: GoogleGenAI,
  dateKey: string,
  titles: string[]
): Promise<{
  headline: string;
  editorIntro: string;
  closingThought: string;
  closingQuestion: string;
  caseSimulation?: Article['caseSimulation'];
}> {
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

export async function generateFullEdition(
  dateKey: string,
  editionNumber: number,
  excludeTopics: string[],
  force: boolean
): Promise<{ edition: Edition; cached: boolean }> {
  if (!force) {
    const cached = readCachedEdition(dateKey);
    if (cached) return { edition: cached, cached: true };
  }

  let pending = inFlightEditions.get(dateKey);
  if (!pending) {
    pending = (async () => {
      const ai = getAiClient();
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

      const [b1, b2, b3] = await Promise.all([
        generateBatch(ai, batch1Slugs, dateKey, excludeTopics, false),
        generateBatch(ai, batch2Slugs, dateKey, excludeTopics, false),
        generateBatch(ai, batch3Slugs, dateKey, excludeTopics, true),
      ]);

      const allArticles = [...b1.articles, ...b2.articles, ...b3.articles];
      const presentSlugs = new Set(allArticles.map((a) => a.categorySlug));
      const missing = PERMANENT_CATEGORIES.filter((c) => !presentSlugs.has(c.slug));
      if (missing.length > 0) {
        throw new Error(
          `Incomplete edition generated; missing categories: ${missing.map((m) => m.name).join(', ')}`
        );
      }

      const framing = await generateEditionFraming(
        ai,
        dateKey,
        allArticles.map((a) => `${a.category}: ${a.title}`)
      );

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
        editorIntro:
          framing.editorIntro ||
          'Sixteen multidisciplinary briefings across Indian and international markets.',
        closingThought:
          framing.closingThought ||
          'Strong strategy connects psychology, unit economics, and operations into one system.',
        closingQuestion:
          framing.closingQuestion ||
          'Which assumption in your business model has gone longest without being tested?',
        isSample: false,
        articleCount: allArticles.length,
        articles: allArticles,
      };

      editionCache.set(dateKey, edition);
      return edition;
    })().finally(() => {
      inFlightEditions.delete(dateKey);
    });
    inFlightEditions.set(dateKey, pending);
  }

  const edition = await pending;
  return { edition, cached: false };
}

export async function generateRandomDiscoveryArticle(
  excludeTopics: string[],
  excludeSlugs: string[]
): Promise<Article> {
  const ai = getAiClient();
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
  article.id = `disc-${picked.slug}-${Date.now().toString(36)}`;
  return article;
}

export async function getOrGenerateRabbitHoleConnections(
  article: Partial<Article>,
  existingCandidates: Array<{ id: string; title: string; category: string }>,
  excludeTitles: string[]
): Promise<{ links: RabbitHoleLink[]; cached: boolean }> {
  const key = safeSlugId(String(article.id));
  const cached = rhConnCache.get(key);
  if (cached) return { links: cached, cached: true };

  const ai = getAiClient();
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

  rhConnCache.set(key, links);
  return { links, cached: false };
}

export async function getOrGenerateRabbitHoleArticle(
  link: Partial<RabbitHoleLink>,
  parentArticleTitle: string,
  excludeTitles: string[]
): Promise<{ article: Article; cached: boolean }> {
  const linkId = safeSlugId(String(link.id || `rh-${String(link.title || '').slice(0, 48)}`));
  const cached = rhArtCache.get(linkId);
  if (cached) return { article: cached, cached: true };

  let pending = inFlightRhArticles.get(linkId);
  if (!pending) {
    pending = (async () => {
      const ai = getAiClient();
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
${parentArticleTitle ? `Connected from previous article: "${parentArticleTitle}" via bridge "${link.connectionBridge || ''}" (${link.connectionExplanation || ''}).` : ''}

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
        rhConnCache.set(safeSlugId(article.id), links);
      }

      rhArtCache.set(linkId, article);
      return article;
    })().finally(() => {
      inFlightRhArticles.delete(linkId);
    });
    inFlightRhArticles.set(linkId, pending);
  }

  const article = await pending;
  return { article, cached: false };
}

export async function generateRandomRabbitHoleArticle(excludeTopics: string[]): Promise<Article> {
  const ai = getAiClient();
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
    rhConnCache.set(safeSlugId(article.id), links);
  }

  rhArtCache.set(safeSlugId(article.id), article);
  return article;
}
