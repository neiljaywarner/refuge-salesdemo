// Local preview: static public/ plus the contact endpoint on one port.
// Production is Caddy for files and server/contact.mjs for /api/contact.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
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

const port = Number(process.env.PORT || 4173);
createServer((req, res) => {
  const pathOnly = decodeURIComponent((req.url || '/').split('?')[0]);
  if (pathOnly === '/api/contact') {
    Promise.resolve(handleApi(req, res)).catch(() => {
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8', ...security });
        res.end('{"ok":false,"delivered":false,"error":"Something went wrong. Nothing was sent."}');
      }
    });
    return;
  }
  const rel = pathOnly.endsWith('/') ? `${pathOnly}index.html` : pathOnly;
  const file = normalize(join(rootPrefix, rel));
  if (!file.startsWith(rootPrefix)) {
    res.writeHead(404, security);
    res.end('Not found');
    return;
  }
  readFile(file).then((buf) => {
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream', ...security });
    res.end(buf);
  }).catch(() => {
    readFile(join(rootPrefix, '404.html')).then((buf) => {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8', ...security });
      res.end(buf);
    }).catch(() => {
      res.writeHead(404, security);
      res.end('Not found');
    });
  });
}).listen(port, '127.0.0.1', () => {
  console.log(`preview http://127.0.0.1:${port} enabled=${config.enabled} channels=${config.channels.join('+') || 'none'}`);
});
