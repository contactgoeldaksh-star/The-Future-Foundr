import type { Article } from '../../src/types';
import {
  ensureApiKeyResponse,
  getOrGenerateRabbitHoleConnections,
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

  const article = body.article as Partial<Article> | undefined;
  if (!article || !article.id || !article.title) {
    return jsonResponse({ error: 'Valid article object is required.' }, 400);
  }

  const missingKey = ensureApiKeyResponse();
  if (missingKey) return missingKey;

  try {
    const existingCandidates = Array.isArray(body.existingCandidates)
      ? (body.existingCandidates as Array<{ id: string; title: string; category: string }>).slice(0, 20)
      : [];
    const excludeTitles = Array.isArray(body.excludeTitles)
      ? body.excludeTitles.map((t) => String(t).slice(0, 120)).slice(0, 25)
      : [];

    const result = await getOrGenerateRabbitHoleConnections(
      article,
      existingCandidates,
      excludeTitles
    );
    return jsonResponse(result);
  } catch (err) {
    const mapped = mapGeminiError(err);
    console.error('Rabbit Hole connections error:', err);
    return jsonResponse({ code: mapped.code, error: mapped.message }, mapped.status);
  }
}
