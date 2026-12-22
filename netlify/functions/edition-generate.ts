import {
  ensureApiKeyResponse,
  generateFullEdition,
  getSafeDateKey,
  jsonResponse,
  mapGeminiError,
} from './_shared/editorialEngine';

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const missingKey = ensureApiKeyResponse();
  if (missingKey) return missingKey;

  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  try {
    const dateKey = getSafeDateKey(body.dateKey);
    const force = Boolean(body.force);
    const editionNumber = Number(body.editionNumber) || 2;
    const excludeTopics = Array.isArray(body.excludeTopics)
      ? body.excludeTopics.map((x) => String(x).slice(0, 80)).slice(0, 50)
      : [];

    const result = await generateFullEdition(dateKey, editionNumber, excludeTopics, force);
    return jsonResponse(result);
  } catch (err) {
    const mapped = mapGeminiError(err);
    console.error('Edition generation error:', err);
    return jsonResponse({ code: mapped.code, error: mapped.message }, mapped.status);
  }
}
