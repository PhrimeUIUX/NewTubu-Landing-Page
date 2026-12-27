import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { extname } from 'node:path';
import scan from '../api/scan.mjs';
import featured from '../api/featured.mjs';

const origin = 'http://127.0.0.1:4173';
const root = new URL('../', import.meta.url);
const liveServerOrigins = new Set([
  'http://localhost:5500',
  'http://127.0.0.1:5500',
  'http://[::1]:5500'
]);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.webmanifest': 'application/manifest+json',
  '.mp4': 'video/mp4',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

async function serveVideo(request, response, file) {
  const { size } = await stat(file);
  let start = 0;
  let end = size - 1;
  const headers = { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes' };
  const range = request.headers.range;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (match) {
      start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
      if (match[1] && match[2]) end = Math.min(Number(match[2]), end);
    }
    if (!match || start > end || start >= size) {
      response.writeHead(416, { 'Content-Range': 'bytes */' + size }).end();
      return;
    }
    headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
  }
  headers['Content-Length'] = end - start + 1;
  response.writeHead(range ? 206 : 200, headers);
  if (request.method === 'HEAD') return response.end();
  const stream = createReadStream(file, { start, end });
  response.on('close', () => stream.destroy());
  stream.on('error', () => response.destroy()).pipe(response);
}

const routes = new Map([['/api/scan', scan], ['/api/featured', featured]]);

const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url, origin);
  const handler = routes.get(pathname);
  if (handler) {
    if (liveServerOrigins.has(request.headers.origin)) {
      response.setHeader('Access-Control-Allow-Origin', request.headers.origin);
      response.setHeader('Vary', 'Origin');
    }
    await handler(request, response);
    return;
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  const file = pathname === '/' ? '/index.html' : pathname;
  const mime = types[extname(file)];
  if (!mime || !/^\/(?:assets\/)?[\w-]+\.[\w]+$/.test(file)) {
    response.writeHead(404).end();
    return;
  }
  try {
    const path = new URL(file.slice(1), root);
    if (mime === 'video/mp4') return await serveVideo(request, response, path);
    const content = await readFile(path);
    response.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-store' });
    response.end(request.method === 'HEAD' ? undefined : content);
  } catch {
    response.writeHead(404).end();
  }
});

server.listen(4173, '127.0.0.1', () => console.log('NewTubu gateway ready at ' + origin));
