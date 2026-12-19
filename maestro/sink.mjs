// Local stand-in for a webhook inbox and the Resend email API.
// Writes captured bodies under maestro/results. Does not write the Authorization header.
import { createServer } from 'node:http';
import { appendFile, mkdir, rename, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), 'results');
await mkdir(dir, { recursive: true });
const logPath = join(dir, 'captured.jsonl');

function listen(kind) {
  const server = createServer((req, res) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      const record = {
        kind,
        path: req.url || '',
        authPresent: Boolean(req.headers.authorization),
        body: Buffer.concat(chunks).toString('utf8'),
      };
      appendFile(logPath, `${JSON.stringify(record)}\n`).then(() => {
        const fail = record.path.includes('/fail');
        res.writeHead(fail ? 500 : 200, { 'Content-Type': 'application/json' });
        res.end(fail ? '{"message":"nope"}' : '{"id":"ok"}');
      }).catch(() => {
        res.writeHead(500);
        res.end('sink error');
      });
    });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

const webhook = await listen('webhook');
const resend = await listen('resend');
const ports = { webhook: webhook.address().port, resend: resend.address().port };
const portsPath = join(dir, 'ports.json');
const portsTemp = join(dir, `ports.${randomUUID()}.tmp`);
await writeFile(portsTemp, JSON.stringify(ports));
await rename(portsTemp, portsPath);
console.log(`sink webhook=${ports.webhook} resend=${ports.resend}`);
