import { apiHeaders, publicConfig } from '../server/portal-config.mjs';

export default {
  fetch(request) {
    const headers = apiHeaders(request);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'GET') return Response.json({ error: 'Método no permitido.' }, { status: 405, headers });
    const config = publicConfig();
    return config
      ? Response.json(config, { headers })
      : Response.json({ error: 'El portal no está configurado.' }, { status: 503, headers });
  },
};
