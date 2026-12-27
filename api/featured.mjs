// NewTubu already resolves the TMDB rankings, localized titles, logos and backdrops.
const catalogOrigin = process.env.NEWTUBU_CATALOG_ORIGIN || 'https://newtubu2.vercel.app';

export default async function featured(request, response) {
  if (request.method !== 'GET') {
    response.writeHead(405, { Allow: 'GET' }).end();
    return;
  }
  try {
    const upstream = await fetch(new URL('/api/catalog/featured', catalogOrigin), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(5000)
    });
    if (!upstream.ok) throw new Error('Featured catalog unavailable');
    const entries = await upstream.json();
    if (!Array.isArray(entries)) throw new Error('Invalid catalog');
    const titles = entries.filter(item => item?.id && item.title).slice(0, 20).map(item => ({
      id: item.id,
      title: item.title,
      originalTitle: item.originalTitle,
      details: [item.year, item.category === 'anime' ? 'Anime' : 'K-drama', item.genres?.find(genre => genre !== 'Animation')].filter(Boolean),
      synopsis: item.synopsis,
      artwork: item.backdrop || item.poster,
      logo: item.logo?.url
    }));
    response.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=60, s-maxage=600, stale-while-revalidate=3600'
    }).end(JSON.stringify(titles));
  } catch {
    response.writeHead(503, { 'Cache-Control': 'no-store' }).end();
  }
}
