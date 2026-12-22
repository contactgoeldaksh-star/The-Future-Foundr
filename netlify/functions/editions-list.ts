import { jsonResponse, listCachedEditions } from './_shared/editorialEngine';

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }
  return jsonResponse({ editions: listCachedEditions() });
}
