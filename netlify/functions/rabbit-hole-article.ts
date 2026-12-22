import type { RabbitHoleLink } from '../../src/types';
import {
  ensureApiKeyResponse,
  getOrGenerateRabbitHoleArticle,
  jsonResponse,
  mapGeminiError,
} from './_shared/editorialEngine';

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const link = body.link as Partial<RabbitHoleLink> | undefined;
  if (!link || !link.title) {
    return jsonResponse({ error: 'Valid Rabbit Hole link is required.' }, 400);
  }

  const missingKey = ensureApiKeyResponse();
  if (missingKey) return missingKey;

  try {
    const parentArticleTitle = String(body.parentArticleTitle || '').slice(0, 200);
    const excludeTitles = Array.isArray(body.excludeTitles)
      ? body.excludeTitles.map((t) => String(t).slice(0, 120)).slice(0, 30)
      : [];

    const result = await getOrGenerateRabbitHoleArticle(link, parentArticleTitle, excludeTitles);
    return jsonResponse(result);
  } catch (err) {
    const mapped = mapGeminiError(err);
    console.error('Rabbit Hole article generation error:', err);
    return jsonResponse({ code: mapped.code, error: mapped.message }, mapped.status);
  }
}
