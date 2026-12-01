/**
 * Cloudflare Worker wrapper for POST /api/reflect.
 * Deploy: see README ("AI endpoint"). Secrets: ANTHROPIC_API_KEY. Vars: ALLOWED_ORIGINS, REFLECT_MODEL.
 */
import { handleReflect, type ReflectEnv } from './reflect';

interface WorkerEnv extends ReflectEnv {
  /** Comma-separated origins allowed to call this endpoint, e.g. https://example.github.io */
  ALLOWED_ORIGINS?: string;
}

function corsHeaders(origin: string | null, env: WorkerEnv): Record<string, string> {
  const allowed = (env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!origin || !allowed.includes(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const origin = request.headers.get('Origin');
    const cors = corsHeaders(origin, env);
    const url = new URL(request.url);

    if (url.pathname !== '/api/reflect') return new Response('Not found', { status: 404 });
    if (request.method === 'OPTIONS') return new Response(null, { status: cors['Access-Control-Allow-Origin'] ? 204 : 403, headers: cors });
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: cors });
    if (!cors['Access-Control-Allow-Origin']) return new Response('Forbidden', { status: 403 });

    let body: unknown;
    try {
      const text = await request.text();
      if (text.length > 16_000) return Response.json({ error: 'Too large' }, { status: 413, headers: cors });
      body = JSON.parse(text);
    } catch {
      return Response.json({ error: 'Invalid JSON' }, { status: 400, headers: cors });
    }

    const result = await handleReflect(body, env);
    return Response.json(result.body, { status: result.status, headers: { ...cors, 'Cache-Control': 'no-store' } });
  },
};
