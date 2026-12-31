// Local editing portal for the site: `npm run portal`, then http://localhost:4567
// Only listens on this machine. Jekyll skips _portal/, so it is never part of the site.
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');

const ROOT = path.resolve(process.env.PORTAL_ROOT || path.join(__dirname, '..'));
const PORT = Number(process.env.PORT) || 4567;
const HOSTS = [`localhost:${PORT}`, `127.0.0.1:${PORT}`];
const FILES = { inanities: '_data/inanities.json', upTo: '_data/up_to.json' };
const IMAGE_DIR = '/assets/images/inanities/';
const AUDIO_DIR = '/assets/audio/';
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.wav': 'audio/wav',
};

const abs = (p) => path.join(ROOT, p);
const fail = (status, message) => Object.assign(new Error(message), { status });

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const env = { ...process.env, GIT_TERMINAL_PROMPT: '0' };
    execFile(cmd, args, { cwd: ROOT, env, timeout: 300000, maxBuffer: 1 << 24 }, (err, out, stderr) =>
      err ? reject(fail(500, (stderr || out || err.message).trim())) : resolve(out.trim()));
  });
}
const git = (...args) => run('git', args);

function readContent() {
  const raw = Object.values(FILES).map((f) => fs.readFileSync(abs(f), 'utf8'));
  return {
    rev: crypto.createHash('sha1').update(raw.join('\0')).digest('hex'),
    inanities: JSON.parse(raw[0]),
    upTo: JSON.parse(raw[1]),
  };
}

function clean({ inanities, upTo }) {
  const str = (v, what) => {
    if (typeof v !== 'string' || !v.trim()) throw fail(400, `${what} is empty.`);
    return v.trim();
  };
  const asset = (v, what) => {
    const s = str(v, what);
    if (!s.startsWith('/assets/') || s.includes('..') || !fs.existsSync(abs(s))) throw fail(400, `${what}: can't find ${s}`);
    return s;
  };
  const pct = (v) => Math.min(100, Math.max(0, Math.round(Number(v) || 0)));
  const pos = (b) => ({
    y: b.y === 'bottom' ? 'bottom' : 'top', yPct: pct(b.yPct),
    x: b.x === 'right' ? 'right' : 'left', xPct: pct(b.xPct),
  });
  if (!inanities.length) throw fail(400, 'Keep at least one inanity, or that page has nothing to show.');
  return {
    inanities: inanities.map((e) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date)) throw fail(400, 'An inanity is missing its date.');
      return { date: e.date, image: asset(e.image, `Image for ${e.date}`), text: str(e.text, `Text for ${e.date}`) };
    }).sort((a, b) => a.date.localeCompare(b.date)),
    upTo: {
      notes: upTo.notes.map((n) => ({ title: str(n.title, 'A note heading'), text: str(n.text, `The note "${n.title}"`), ...pos(n) })),
      scans: upTo.scans.map((s) => {
        // p3d.in only allows its /e/ links to be embedded, so turn share links into those.
        const url = str(s.url, `Link for "${s.title}"`).replace(/^https:\/\/p3d\.in\/(?!e\/)/, 'https://p3d.in/e/');
        if (!/^https:\/\//.test(url)) throw fail(400, `Link for "${s.title}" should start with https://`);
        return { title: str(s.title, 'A scan heading'), url, ...pos(s) };
      }),
      sounds: upTo.sounds.map((s) => ({ title: str(s.title, 'A sound name'), src: asset(s.src, `Audio for "${s.title}"`) })),
    },
  };
}

function save(body) {
  if (body.rev !== readContent().rev) {
    throw fail(409, 'The files changed since this page loaded. Copy anything unsaved, then reload.');
  }
  const next = clean(body);
  for (const [key, file] of Object.entries(FILES)) fs.writeFileSync(abs(file), JSON.stringify(next[key], null, 2) + '\n');
  return readContent();
}

// Only the content files and the uploads they point to; other work in the repo is left alone.
function publishable() {
  const { inanities, upTo } = readContent();
  const assets = [...inanities.map((e) => e.image), ...upTo.sounds.map((s) => s.src)].map((p) => p.slice(1));
  return [...new Set([...Object.values(FILES), ...assets])];
}

async function status() {
  const changed = await git('status', '--porcelain', '--', ...publishable());
  const ahead = await git('log', '--format=%s', '@{u}..HEAD');
  return { changed: changed ? changed.split('\n').length : 0, ahead: ahead ? ahead.split('\n') : [] };
}

async function publish(message) {
  const files = publishable();
  if ((await status()).changed) {
    await git('add', '--', ...files);
    await git('commit', '-m', (message || '').trim() || 'Update site content', '--', ...files);
  }
  try {
    await git('push');
  } catch (e) {
    throw fail(500, `Saved and committed here, but the push to GitHub failed:\n${e.message}`);
  }
  return status();
}

function upload(kind, name, data) {
  const ext = path.extname(name).toLowerCase();
  const allowed = kind === 'image' ? ['.jpg', '.png'] : ['.mp3', '.m4a', '.wav'];
  if (!allowed.includes(ext)) throw fail(400, `Use one of: ${allowed.join(', ')}`);
  if (!data.length) throw fail(400, 'That file is empty.');
  const dir = kind === 'image' ? IMAGE_DIR : AUDIO_DIR;
  const base = path.basename(name, path.extname(name)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || kind;
  fs.mkdirSync(abs(dir), { recursive: true });
  let file = `${base}${ext}`;
  for (let n = 2; fs.existsSync(abs(dir + file)); n++) file = `${base}-${n}${ext}`;
  fs.writeFileSync(abs(dir + file), data);
  return { path: dir + file };
}

// Chrome can't open iPhone HEIC photos, so macOS converts them first.
async function heicToJpeg(data) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'portal-'));
  try {
    fs.writeFileSync(path.join(dir, 'in.heic'), data);
    await run('sips', ['-s', 'format', 'jpeg', path.join(dir, 'in.heic'), '--out', path.join(dir, 'out.jpg')]);
    return fs.readFileSync(path.join(dir, 'out.jpg'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > 95e6) { reject(fail(413, 'That file is over 95 MB, which is too big for GitHub.')); req.destroy(); } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function handle(req, res) {
  // Refuse other websites that try to reach the portal through the browser.
  if (!HOSTS.includes(req.headers.host)) throw fail(403, 'Forbidden');
  if (req.method === 'POST' && !HOSTS.map((h) => `http://${h}`).includes(req.headers.origin)) throw fail(403, 'Forbidden');

  const url = new URL(req.url, `http://${req.headers.host}`);
  const json = (v) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(v)); };
  const route = `${req.method} ${url.pathname}`;

  if (route === 'GET /api/content') return json(readContent());
  if (route === 'GET /api/status') return json(await status());
  if (route === 'POST /api/save') return json(save(JSON.parse(await readBody(req))));
  if (route === 'POST /api/publish') return json(await publish(JSON.parse(await readBody(req)).message));
  if (route === 'POST /api/upload') {
    return json(upload(url.searchParams.get('kind'), url.searchParams.get('name') || '', await readBody(req)));
  }
  if (route === 'POST /api/heic') {
    const jpeg = await heicToJpeg(await readBody(req));
    res.writeHead(200, { 'Content-Type': 'image/jpeg' });
    return res.end(jpeg);
  }

  const pathname = decodeURIComponent(url.pathname);
  const file = pathname === '/' ? path.join(__dirname, 'index.html') : path.normalize(abs(pathname));
  if (req.method !== 'GET' || (pathname !== '/' && !file.startsWith(abs('assets') + path.sep))) throw fail(404, 'Not found');
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) throw fail(404, 'Not found');
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(file).pipe(res);
}

http.createServer((req, res) => {
  handle(req, res).catch((e) => {
    if (!res.headersSent) res.writeHead(e.status || 500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(e.message);
  });
}).listen(PORT, '127.0.0.1', () => {
  const link = `http://localhost:${PORT}`;
  console.log(`Portal open at ${link}  (Ctrl+C to stop)`);
  if (!process.env.PORTAL_NO_OPEN && process.platform === 'darwin') execFile('open', [link]);
}).on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is busy. The portal may already be open at http://localhost:${PORT}` : e.message);
  process.exit(1);
});
