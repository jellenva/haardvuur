// Zet de projectbestanden als één commit op GitHub, zonder git: via de GitHub-API.
// Bedoeld voor een toestel zonder git (de Mac van de eigenaar). Wie git heeft, gebruikt gewoon git.
// Gebruik: GH_TOKEN=$(gh auth token) node scripts/push-zonder-git.mjs "commitbericht"
//
// Let op: dit stuurt de VOLLEDIGE projectmap als nieuwe toestand van main. Bestanden die hier ontbreken,
// verdwijnen dus ook op GitHub. Daarom weigert het script als er op GitHub commits bij gekomen zijn sinds de
// vorige push vanaf dit toestel (bijvoorbeeld van iemand anders): haal die eerst binnen.
// Vorige push: .tools/last-push.txt. FORCE=1 negeert de controle (enkel als je zeker weet wat je doet).
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const OWNER = 'jellenva', REPO = 'haardvuur', BRANCH = 'main';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const LAST = join(ROOT, '.tools', 'last-push.txt');
const SKIP = new Set(['.tools', 'node_modules', '.wrangler', '.git', '.DS_Store', '.claude']);
// PUSH_EXCLUDE="public/3d,public/lib/three": half afgewerkt werk tijdelijk niet meesturen
const EXCLUDE = (process.env.PUSH_EXCLUDE || '').split(',').map((s) => s.trim()).filter(Boolean);
const token = process.env.GH_TOKEN;
const message = process.argv[2];
if (!token || !message) { console.error('GH_TOKEN en een commitbericht zijn nodig'); process.exit(1); }

async function api(method, path, body) {
  const res = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'haardvuur-push' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir).sort()) {
    if (SKIP.has(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out); else out.push(full);
  }
  return out;
}

const ref = await api('GET', `/git/ref/heads/${BRANCH}`);
const last = existsSync(LAST) ? readFileSync(LAST, 'utf8').trim() : '';
if (process.env.FORCE !== '1' && last !== ref.object.sha) {
  console.error(last
    ? `Gestopt: op GitHub staan nieuwere commits dan je vorige push (${last.slice(0, 7)} → nu ${ref.object.sha.slice(0, 7)}).\n` +
      'Waarschijnlijk werkt iemand anders mee. Haal eerst hun wijzigingen binnen, anders overschrijf je hun werk.'
    : `Gestopt: dit toestel heeft nog niet eerder gepusht (geen ${relative(ROOT, LAST)}).\n` +
      'Zorg dat je map de laatste versie van GitHub bevat en start dan met FORCE=1.');
  process.exit(2);
}
const parent = await api('GET', `/git/commits/${ref.object.sha}`);
const tree = [];
for (const file of walk(ROOT)) {
  const rel = relative(ROOT, file).split(sep).join('/');
  if (EXCLUDE.some((e) => rel === e || rel.startsWith(e + '/'))) continue;
  const blob = await api('POST', '/git/blobs', { content: readFileSync(file).toString('base64'), encoding: 'base64' });
  tree.push({ path: rel, mode: '100644', type: 'blob', sha: blob.sha });
}
const newTree = await api('POST', '/git/trees', { tree });
if (newTree.sha === parent.tree.sha) { console.log('Geen wijzigingen.'); process.exit(0); }
const commit = await api('POST', '/git/commits', { message, tree: newTree.sha, parents: [ref.object.sha] });
await api('PATCH', `/git/refs/heads/${BRANCH}`, { sha: commit.sha });
mkdirSync(join(ROOT, '.tools'), { recursive: true });
writeFileSync(LAST, commit.sha + '\n');
console.log(`${tree.length} bestanden → commit ${commit.sha.slice(0, 7)} op ${OWNER}/${REPO}@${BRANCH}`);
