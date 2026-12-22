import { getSafeDateKey, jsonResponse, readCachedEdition } from './_shared/editorialEngine';

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const url = new URL(req.url);
  const queryDate = url.searchParams.get('dateKey');
  const pathMatch = url.pathname.match(/\/(?:api\/edition|edition-get)\/([^/?#]+)/);
  const rawDate = queryDate || (pathMatch ? decodeURIComponent(pathMatch[1]) : undefined);
  const dateKey = getSafeDateKey(rawDate);

  const saved = readCachedEdition(dateKey);
  if (!saved) {
    return jsonResponse({ error: 'Edition not found in serverless warm cache' }, 404);
  }
  return jsonResponse({ edition: saved });
}
