// チェックリストの印の中継: アプリと D1 の間で「持っている」の印を読み書きする。
// 表 owned: name（品の名前）, own（1 = 持っている, 0 = 外した）, t（操作した時刻。新しいほうが勝つ）
const ORIGINS = ['https://arata-a3.github.io', 'http://127.0.0.1:8765', 'http://localhost:8765'];
const MAX_OPS = 500;

function cors(req) {
  const o = req.headers.get('Origin');
  return {
    'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : ORIGINS[0],
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-App-Key',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}
const json = (req, status, data) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json', ...cors(req) },
});

async function ensureTable(env) {
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS owned (name TEXT PRIMARY KEY, own INTEGER NOT NULL, t INTEGER NOT NULL)').run();
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
    if (!env.APP_KEY || req.headers.get('X-App-Key') !== env.APP_KEY) return json(req, 401, { error: 'bad key' });
    const path = new URL(req.url).pathname;
    try {
      await ensureTable(env);
      if (req.method === 'GET' && path === '/owned') {
        const { results } = await env.DB.prepare('SELECT name FROM owned WHERE own = 1').all();
        const { results: [c] } = await env.DB.prepare('SELECT COUNT(*) AS n FROM owned').all();
        return json(req, 200, { own: results.map((r) => r.name), rows: c.n });
      }
      if (req.method === 'POST' && path === '/ops') {
        const body = await req.json().catch(() => null);
        const ops = body && Array.isArray(body.ops) ? body.ops : null;
        if (!ops || ops.length > MAX_OPS) return json(req, 400, { error: 'bad ops' });
        const valid = ops.filter((o) => o && typeof o.name === 'string' && o.name.length <= 200 && Number.isFinite(o.t));
        const stmt = env.DB.prepare(
          'INSERT INTO owned (name, own, t) VALUES (?1, ?2, ?3) ON CONFLICT(name) DO UPDATE SET own = excluded.own, t = excluded.t WHERE excluded.t >= owned.t');
        if (valid.length) await env.DB.batch(valid.map((o) => stmt.bind(o.name, o.own ? 1 : 0, Math.floor(o.t))));
        return json(req, 200, { ok: valid.length });
      }
      return json(req, 404, { error: 'not found' });
    } catch (e) {
      return json(req, 500, { error: String(e && e.message || e) });
    }
  },
};
