const pagesOrigin = 'https://xavierianaerospace.github.io';

export function publicConfig() {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, '');
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)
      || !key || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) {
    return null;
  }
  return { url, key };
}

export function apiHeaders(request) {
  const headers = new Headers({
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'Vary': 'Origin',
  });
  if (request.headers.get('Origin') === pagesOrigin) {
    headers.set('Access-Control-Allow-Origin', pagesOrigin);
    headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-XAE-Action, X-Task-Id, X-Report-Section, X-Audio-Id, X-Audio-Extension');
    headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  }
  return headers;
}
