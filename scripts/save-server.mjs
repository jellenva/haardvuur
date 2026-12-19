// Klein lokaal servertje voor de fotostudio (public/dev/studio.html): ontvangt WebP-afbeeldingen en schrijft ze naar public/img/items/.
// Gebruik: node scripts/save-server.mjs (luistert op 127.0.0.1:8799).
import { createServer } from 'node:http';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const OUT = fileURLToPath(new URL('../public/img/items/', import.meta.url));
mkdirSync(OUT, { recursive: true });
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Private-Network': 'true' };

createServer((req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); res.end(); return; }
  const url = new URL(req.url, 'http://x');
  const name = url.searchParams.get('name') || '';
  if (req.method !== 'POST' || url.pathname !== '/save' || !/^[a-z]+(-s)?\.webp$/.test(name)) { res.writeHead(400, cors); res.end(); return; }
  let body = '';
  req.on('data', (c) => { body += c; if (body.length > 5e6) req.destroy(); });
  req.on('end', () => {
    const m = body.match(/^data:image\/webp;base64,(.+)$/);
    if (!m) { res.writeHead(415, cors); res.end('geen webp'); return; }
    writeFileSync(join(OUT, name), Buffer.from(m[1], 'base64'));
    res.writeHead(200, cors); res.end('ok');
    console.log('opgeslagen', name);
  });
}).listen(8799, '127.0.0.1', () => console.log('save-server op 127.0.0.1:8799'));
