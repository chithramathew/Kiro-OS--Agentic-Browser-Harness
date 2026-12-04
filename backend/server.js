#!/usr/bin/env node
'use strict';

const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer, isAllowedOrigin } = require('./ws-shim.js');
const RECEIPT = require('./receipt.js');
const SWARM = require('./swarm.js');

const PORT = parseInt(process.env.PORT || '7778', 10);
const HOST = process.env.HOST || '127.0.0.1';
const EPHEMERAL = !process.env.KIRO_BRIDGE_TOKEN;
const TOKEN = process.env.KIRO_BRIDGE_TOKEN || crypto.randomBytes(32).toString('hex');
const ROOT = path.resolve(__dirname, '..');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.mjs':  'application/javascript; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg':  'image/svg+xml',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.webp': 'image/webp',
  '.ico':  'image/x-icon',
  '.md':   'text/markdown; charset=utf-8',
  '.txt':  'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
};

/* backend/receipt.js and backend/swarm.js are dual-mode (Node + browser) modules that the
 * sandboxes load via <script>; they hold no secrets, so only these two backend files are public. */
const PUBLIC_FILES = new Set(['/index.html', '/index-v1.6.html', '/README.md', '/backend/receipt.js', '/backend/swarm.js']);
const PUBLIC_DIRS = ['/assets/', '/sandboxes/', '/workers/', '/dist/'];

function timingSafeMatch(provided, expected) {
  if (typeof provided !== 'string' || !provided) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function extractToken(req, allowQuery) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  if (req.headers['x-kiro-token']) return String(req.headers['x-kiro-token']).trim();
  if (allowQuery) {
    try { return new URL('http://x' + (req.url || '')).searchParams.get('token') || ''; } catch (e) {}
  }
  return '';
}

function requireAuth(req, res) {
  if (!timingSafeMatch(extractToken(req, false), TOKEN)) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: false, error: 'authentication required' }));
    return false;
  }
  return true;
}

function isPublicAsset(rel) {
  if (rel.includes('..') || /(?:^|[/\\])\./.test(rel)) return false;
  if (PUBLIC_FILES.has(rel)) return true;
  return PUBLIC_DIRS.some((prefix) => rel.startsWith(prefix));
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

/* ---- real .kiro/ filesystem + OS + runtime probes ---- */
function runBootProbes() {
  const v = RECEIPT.verify();
  const sw = SWARM.status();
  let version = '3.0.0-dev';
  let standalone = false;
  let sandboxCount = 0;

  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    if (pkg && pkg.version) version = String(pkg.version);
  } catch (e) {}

  try {
    sandboxCount = fs.readdirSync(path.join(ROOT, 'sandboxes')).filter((f) => f.endsWith('.html')).length;
    standalone = fs.existsSync(path.join(ROOT, 'sandboxes', 'KIRO-OS-standalone.html'));
  } catch (e) {}

  let eventsWritable = false;
  try {
    const evDir = path.join(ROOT, '.kiro', 'events');
    ensureDir(evDir);
    const probe = path.join(evDir, '.probe-' + process.pid);
    fs.writeFileSync(probe, String(Date.now()));
    fs.unlinkSync(probe);
    eventsWritable = true;
  } catch (e) {}

  let runtimeWritable = false;
  try {
    const rtDir = path.join(ROOT, '.kiro', 'runtime');
    ensureDir(rtDir);
    fs.accessSync(rtDir, fs.constants.W_OK);
    runtimeWritable = true;
  } catch (e) {}

  let evidenceWritable = false;
  try {
    const ledgerFile = path.join(ROOT, '.kiro', 'evidence', 'ledger.ndjson');
    ensureDir(path.dirname(ledgerFile));
    if (!fs.existsSync(ledgerFile)) fs.writeFileSync(ledgerFile, '');
    fs.accessSync(ledgerFile, fs.constants.W_OK);
    evidenceWritable = true;
  } catch (e) {}

  let receiptsWritable = false;
  try {
    const recDir = path.join(ROOT, '.kiro', 'receipts');
    ensureDir(recDir);
    fs.accessSync(recDir, fs.constants.W_OK);
    receiptsWritable = true;
  } catch (e) {}

  let crewReady = false;
  try {
    const crewFile = path.join(ROOT, '.kiro', 'crew', 'agents.json');
    ensureDir(path.dirname(crewFile));
    if (!fs.existsSync(crewFile)) {
      fs.writeFileSync(crewFile, JSON.stringify({
        agents: [
          { id: 'researcher-01', role: 'researcher', model: 'GLM-5.2Max', status: 'idle' },
          { id: 'coder-03', role: 'coder', model: 'Qwen2.5-Coder', status: 'idle' },
          { id: 'reviewer-02', role: 'reviewer', model: 'Mistral', status: 'idle' },
          { id: 'planner-01', role: 'planner', model: 'Phi3', status: 'idle' },
        ],
      }, null, 2));
    }
    const parsed = JSON.parse(fs.readFileSync(crewFile, 'utf8'));
    crewReady = Array.isArray(parsed.agents) && parsed.agents.length > 0 && sw.agents.length > 0;
  } catch (e) {}

  let workspaceWritable = false;
  try {
    const wsDir = path.join(ROOT, '.kiro', 'workspace');
    ensureDir(wsDir);
    fs.accessSync(wsDir, fs.constants.W_OK);
    workspaceWritable = true;
  } catch (e) {}

  const services = {
    core: true,
    worker: os.cpus().length >= 1,
    events: eventsWritable,
    runtime: standalone && runtimeWritable,
    evidence: v.count >= 0 && evidenceWritable,
    receipt: v.ok && receiptsWritable,
    crew: crewReady,
    workspace: standalone && workspaceWritable,
  };

  return {
    ok: Object.values(services).every(Boolean),
    version,
    services,
    sandboxCount,
    standalone,
    receiptVerification: v,
    swarmStatus: sw,
  };
}

const server = http.createServer((req, res) => {
  const url = (req.url || '/').split('?')[0];
  const origin = req.headers.origin;
  if (origin) {
    /* Sandboxed iframes (opaque origin, sent as "null") may read the redacted, unauthenticated GET /boot-status only. */
    const nullOriginBootProbe = origin === 'null' && url === '/boot-status' && req.method === 'GET';
    if (!nullOriginBootProbe && !isAllowedOrigin(origin, req.headers.host)) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'origin not allowed' }));
      return;
    }
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Kiro-Token');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

  /* ---- minimal unauthenticated health probe ---- */
  if (url === '/health' && req.method === 'GET') {
    const authed = timingSafeMatch(extractToken(req, false), TOKEN);
    const payload = { ok: true, service: 'kiro-os', version: '3.0.0-dev', authRequired: true };
    if (authed) {
      const probe = runBootProbes();
      payload.version = probe.version;
      payload.pid = process.pid;
      payload.uptimeSec = Math.round(process.uptime() * 10) / 10;
      payload.services = {
        http: 'ready',
        websocket: 'ready',
        swarm: { ready: true, paused: probe.swarmStatus.paused, agents: probe.swarmStatus.agents.length },
        receipts: { ready: true, count: probe.receiptVerification.count, chainValid: probe.receiptVerification.ok },
        workspace: { standalone: probe.standalone, sandboxes: probe.sandboxCount },
      };
      payload.probes = probe.services;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(payload));
    return;
  }

  /* ---- dual-mode /boot-status probe ----
   * Unauthenticated: returns ONLY redacted readiness booleans (no pid/uptime/counts).
   * Authenticated (Bearer / X-Kiro-Token): adds full 7-plane diagnostics. */
  if (url === '/boot-status' && req.method === 'GET') {
    const probe = runBootProbes();
    const authed = timingSafeMatch(extractToken(req, false), TOKEN);
    const body = {
      ok: probe.ok,
      version: probe.version,
      authRequired: true,
      services: probe.services,
      detail: {
        runtimeSurfaces: probe.sandboxCount,
      },
    };
    if (authed) {
      body.pid = process.pid;
      body.uptimeSec = Math.round(process.uptime() * 10) / 10;
      body.planes = {
        experience:     { ready: probe.standalone, surfaces: probe.sandboxCount },
        orchestration:  { ready: probe.services.crew, agents: probe.swarmStatus.agents.length, paused: probe.swarmStatus.paused },
        policy:         { ready: true, irreversibleCapabilities: SWARM.IRREVERSIBLE.length },
        runtime:        { ready: probe.services.runtime, standalone: probe.standalone },
        versionControl: { ready: fs.existsSync(path.join(ROOT, 'sandboxes', 'kirogit.html')) },
        evidence:       { ready: probe.services.evidence && probe.services.receipt, count: probe.receiptVerification.count, chainValid: probe.receiptVerification.ok },
        hostBridge:     { ready: probe.services.core && probe.services.events, host: HOST, port: PORT, auth: 'mandatory' },
      };
    }
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
    return;
  }

  /* ---- protected action relay ---- */
  if (url === '/actions' && req.method === 'POST') {
    if (!requireAuth(req, res)) return;
    let buf = '';
    req.on('data', (c) => { buf += c; if (buf.length > (1 << 20)) req.destroy(); });
    req.on('end', () => {
      let body;
      try { body = JSON.parse(buf || '{}'); } catch (e) { res.writeHead(400); res.end(JSON.stringify({ ok: false, error: 'bad json' })); return; }
      handleAction(body.name, body.params || {}).then((result) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, result }));
      }).catch((err) => {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: String(err && err.message || err) }));
      });
    });
    return;
  }

  /* ---- protected receipt endpoints ---- */
  if (url === '/receipts' && req.method === 'GET') {
    if (!requireAuth(req, res)) return;
    const chain = RECEIPT.list();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, count: chain.length, receipts: chain }));
    return;
  }
  if (url === '/receipts/verify' && req.method === 'POST') {
    if (!requireAuth(req, res)) return;
    const result = RECEIPT.verify();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, result }));
    return;
  }
  if (url === '/receipts/export' && req.method === 'GET') {
    if (!requireAuth(req, res)) return;
    res.writeHead(200, {
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': 'attachment; filename="receipts.jsonl"',
    });
    res.end(RECEIPT.exportJSONL());
    return;
  }

  /* ---- strict public static allowlist ---- */
  const rawRel = url === '/' ? '/index.html' : url;
  if (!isPublicAsset(rawRel)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('forbidden');
    return;
  }
  const file = path.resolve(ROOT, '.' + rawRel);
  if (!file.startsWith(ROOT + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('forbidden');
    return;
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('not found');
      return;
    }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
});

/* ---- authenticated WebSocket fan-out ---- */
const wss = new WebSocketServer({ server, path: '/ws' });
const clients = new Set();
wss.on('connection', (ws, req) => {
  const provided = extractToken(req, true);
  if (!timingSafeMatch(provided, TOKEN)) {
    ws.close(1008, 'authentication required');
    return;
  }
  clients.add(ws);
  ws.on('close', () => clients.delete(ws));
  ws.on('error', () => clients.delete(ws));
  ws.send(JSON.stringify({ type: 'hello', receipts: RECEIPT.list() }));
});

function broadcast(msg) {
  const text = JSON.stringify(msg);
  for (const ws of clients) { try { ws.send(text); } catch (e) {} }
}

SWARM.on('receipt', (r) => broadcast({ type: 'receipt', payload: r }));
SWARM.on('gatekeeper.pause', (p) => broadcast({ type: 'gatekeeper.pause', payload: p }));

async function handleAction(name, params) {
  switch (name) {
    case 'gatekeeper.decide': return SWARM.decide(params);
    case 'swarm.dispatch':    return SWARM.dispatch(params.agent, params.capability, params.params || {});
    case 'swarm.runPlan':     return SWARM.runPlan(params.steps || SWARM.DEMO_PLAN);
    case 'swarm.status':      return SWARM.status();
    case 'receipt.write':     return RECEIPT.write(params);
    case 'receipt.list':      return RECEIPT.list(params && params.filter);
    case 'receipt.verify':    return RECEIPT.verify();
    case 'receipt.export':    return RECEIPT.exportJSONL();
    default: throw new Error('unknown action: ' + name);
  }
}

server.listen(PORT, HOST, () => {
  console.log('KIRO OS unified server on http://' + HOST + ':' + PORT + ' (auth: mandatory' + (EPHEMERAL ? ', ephemeral token' : '') + ')');
});
