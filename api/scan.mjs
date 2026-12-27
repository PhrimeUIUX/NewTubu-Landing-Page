const SITE_COUNT = 20;
const TIMEOUT_MS = 6000;

async function isAvailable(site, signal) {
  const origin = `https://newtubu${site}.vercel.app`;
  const options = { signal, redirect: 'error', cache: 'no-store' };
  try {
    const health = await fetch(origin + '/health', options);
    if (!health.ok || !health.headers.get('content-type')?.includes('application/json')) {
      await health.body?.cancel();
      return false;
    }
    const report = await health.json();
    if (report.name !== 'newtubu-api' || report.ok !== true || report.mediaSigningReady !== true) return false;

    const home = await fetch(origin + '/', options);
    if (!home.ok || !home.headers.get('content-type')?.includes('text/html')) {
      await home.body?.cancel();
      return false;
    }
    const html = await home.text();
    return /<title>\s*NewTubu\s*<\/title>/i.test(html) && /<div\s+id=["']root["']/i.test(html);
  } catch {
    return false;
  }
}

export default async function scan(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  if (request.method !== 'GET') {
    response.writeHead(405, { Allow: 'GET' }).end();
    return;
  }

  const site = Number(new URL(request.url, 'https://newtubu.vercel.app').searchParams.get('site'));
  if (!Number.isInteger(site) || site < 1 || site > SITE_COUNT) {
    response.writeHead(400).end();
    return;
  }

  const cancel = new AbortController();
  response.once('close', () => cancel.abort());
  const signal = AbortSignal.any([cancel.signal, AbortSignal.timeout(TIMEOUT_MS)]);
  const available = await isAvailable(site, signal);
  if (!response.destroyed) {
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify({ site, available }));
  }
}
