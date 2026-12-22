// チェックリストの印の中継: アプリと D1 の間で「持っている」の印を読み書きする。
// 表は schema.sql（marks: 品の名前・持っているか・操作した時刻、meta: 変更の番号）。
// 書き込みを減らすため、古い操作は書かず、印が変わったときだけ変更の番号を 1 つ増やす。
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
const getRev = async (env) => (await env.DB.prepare("SELECT v FROM meta WHERE k = 'rev'").first('v')) || 0;

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
    if (!env.APP_KEY || req.headers.get('X-App-Key') !== env.APP_KEY) return json(req, 401, { error: 'bad key' });
    const url = new URL(req.url);
    try {
      // 読み直し: 手元の変更の番号（?rev=）が今と同じなら、印の一覧は返さない
      if (req.method === 'GET' && url.pathname === '/owned') {
        const rev = await getRev(env);
        if (url.searchParams.get('rev') === String(rev)) return json(req, 200, { rev, same: true });
        const { results } = await env.DB.prepare('SELECT name FROM marks WHERE own = 1 ORDER BY t').all();
        return json(req, 200, { rev, own: results.map((r) => r.name) });
      }
      // 操作を送る: 時刻の新しいものだけを書き、何か変わったら変更の番号を増やす
      if (req.method === 'POST' && url.pathname === '/ops') {
        const body = await req.json().catch(() => null);
        const ops = body && Array.isArray(body.ops) ? body.ops : null;
        if (!ops || ops.length > MAX_OPS) return json(req, 400, { error: 'bad ops' });
        const valid = ops.filter((o) => o && typeof o.name === 'string' && o.name.length <= 200 && Number.isFinite(o.t));
        const prev = await getRev(env);
        if (!valid.length) return json(req, 200, { prev, rev: prev });
        const stmt = env.DB.prepare(
          'INSERT INTO marks (name, own, t) VALUES (?1, ?2, ?3) ON CONFLICT(name) DO UPDATE SET own = excluded.own, t = excluded.t WHERE excluded.t >= marks.t AND (excluded.own != marks.own OR excluded.t > marks.t)');
        const res = await env.DB.batch(valid.map((o) => stmt.bind(o.name, o.own ? 1 : 0, Math.floor(o.t))));
        const changed = res.reduce((n, r) => n + (r.meta.changes || 0), 0);
        if (!changed) return json(req, 200, { prev, rev: prev });
        const rev = await env.DB.prepare("UPDATE meta SET v = v + 1 WHERE k = 'rev' RETURNING v").first('v');
        return json(req, 200, { prev: rev - 1, rev });
      }
      return json(req, 404, { error: 'not found' });
    } catch (e) {
      return json(req, 500, { error: String(e && e.message || e) });
    }
  },
};
