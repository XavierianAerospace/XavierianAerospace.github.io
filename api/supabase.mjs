import { apiHeaders, publicConfig } from '../server/portal-config.mjs';

const memberEndpoints = new Set(['task-reports', 'organization-calendar', 'github-integration', 'public-launch-feed']);
const audioHeaders = ['x-xae-action', 'x-task-id', 'x-report-section', 'x-audio-id', 'x-audio-extension'];

export default {
  async fetch(request) {
    const headers = apiHeaders(request);
    const error = (message, status) => Response.json({ error: message }, { headers, status });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return error('Método no permitido.', 405);
    const endpoint = new URL(request.url).searchParams.get('function');
    if (endpoint !== 'member-invitations' && !memberEndpoints.has(endpoint)) {
      return error('Operación no disponible.', 404);
    }
    const config = publicConfig();
    if (!config) return error('El portal no está configurado.', 503);
    const authorization = request.headers.get('Authorization');
    if (memberEndpoints.has(endpoint) && !/^Bearer [^\s]+$/.test(authorization ?? '')) {
      return error('Inicia sesión para continuar.', 401);
    }
    const upstreamHeaders = new Headers({ apikey: config.key });
    if (authorization) upstreamHeaders.set('Authorization', authorization);
    upstreamHeaders.set('Content-Type', request.headers.get('Content-Type') ?? 'application/json');
    if (endpoint === 'task-reports') {
      for (const name of audioHeaders) {
        const value = request.headers.get(name);
        if (value) upstreamHeaders.set(name, value);
      }
    }
    try {
      const upstream = await fetch(`${config.url}/functions/v1/${endpoint}`, {
        method: 'POST', headers: upstreamHeaders, body: request.body, duplex: 'half', redirect: 'error',
      });
      headers.set('Content-Type', 'application/json');
      return new Response(upstream.body, { status: upstream.status, headers });
    } catch {
      return error('Supabase no respondió. Inténtalo de nuevo.', 502);
    }
  },
};
