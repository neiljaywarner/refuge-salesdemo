// Local preview: static public/ plus the contact endpoint on one port.
// Production is Caddy for files and server/contact.mjs for /api/contact.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHandler, readConfig } from './contact.mjs';

const root = fileURLToPath(new URL('../public/', import.meta.url));
const rootPrefix = root.endsWith(sep) ? root : root + sep;
const config = readConfig();
const handleApi = createHandler(config);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
};
const security = {
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self'; base-uri 'self'; form-action 'none'",
};

function directoryLocation(candidate) {
  const segments = candidate
    .slice(rootPrefix.length)
    .split(sep)
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment));
  return segments.length ? `/${segments.join('/')}/` : '/';
}

const port = Number(process.env.PORT || 4173);
const preview = createServer((req, res) => {
  Promise.resolve().then(async () => {
    let pathOnly;
    try {
      pathOnly = decodeURIComponent((req.url || '/').split('?')[0]);
    } catch {
      res.writeHead(400, security);
      res.end('Bad request');
      return;
    }
    if (pathOnly === '/api/contact') {
      await handleApi(req, res);
      return;
    }
    if (!pathOnly.endsWith('/')) {
      const candidate = normalize(join(rootPrefix, pathOnly));
      if (candidate.startsWith(rootPrefix)) {
        try {
          const info = await stat(candidate);
          if (info.isDirectory()) {
            res.writeHead(308, { Location: directoryLocation(candidate), ...security });
            res.end();
            return;
          }
        } catch { /* a missing path is handled by the file read below */ }
      }
    }
    const rel = pathOnly.endsWith('/') ? `${pathOnly}index.html` : pathOnly;
    const file = normalize(join(rootPrefix, rel));
    if (!file.startsWith(rootPrefix)) {
      res.writeHead(404, security);
      res.end('Not found');
      return;
    }
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream', ...security });
    res.end(body);
  }).catch(async (error) => {
    if (res.headersSent) return;
    if (error && error.code === 'ENOENT') {
      try {
        const missing = await readFile(join(rootPrefix, '404.html'));
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8', ...security });
        res.end(missing);
        return;
      } catch { /* fall through */ }
    }
    res.writeHead(error && error.code === 'ENOENT' ? 404 : 500, security);
    res.end('Not found');
  });
});
preview.listen(port, '127.0.0.1', () => {
  const bound = preview.address().port;
  console.log(`preview http://127.0.0.1:${bound} enabled=${config.enabled} channels=${config.channels.join('+') || 'none'}`);
});
