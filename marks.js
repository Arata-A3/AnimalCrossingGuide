// 「持っている」の印の保存と同期。チェックリスト（checklist.js）と図鑑（lists.js）で同じ印を使う。
// 印は名前ごとにこの端末（localStorage）に保存し、同期をつなぐと Cloudflare Worker（worker/）へ送って端末どうしでそろえる。
window.ACGMarks = (function () {
    'use strict';
    // 保存の形: { own: [名前, ...] }（v2.2 までの { wall: [...], fence: [...] } も読める）
    const OWN_KEY = 'animalCrossingGuide.owned';
    const owned = new Set();
    function readOwned(obj) {
        const names = Array.isArray(obj) ? obj : Array.isArray(obj && obj.own) ? obj.own
            : Object.values(obj || {}).filter(Array.isArray).flat();
        return names.filter((n) => typeof n === 'string');
    }
    try { readOwned(JSON.parse(localStorage.getItem(OWN_KEY) || '{}')).forEach((n) => owned.add(n)); } catch (_) {}
    const saveOwned = () => { try { localStorage.setItem(OWN_KEY, JSON.stringify({ own: [...owned] })); } catch (_) {} };

    // 図鑑の生き物の印の名前
    const creatureMarks = (name) => [`${name}（つかまえた）`, `${name}（寄贈）`];
    // サカナ・虫の模型（レックス・ジャスティンに3匹渡すと届く家具）の印。チェックリストの家具と同じ名前なので印がそろう
    // 大きくてめずらしい虫の模型は、ゲームでは「おおいなる〜のもけい」という名前
    const MODEL_NAME = { ヨナグニサン: 'おおいなるガ', アレキサンドラトリバネアゲハ: 'おおいなるチョウ', オニヤンマ: 'おおいなるトンボ',
        ギラファノコギリクワガタ: 'おおいなるクワガタ', ゴライアスオオツノハナムグリ: 'おおいなるハナムグリ', ヘラクレスオオカブト: 'おおいなるカブト' };
    const modelMark = (name) => `${MODEL_NAME[name] || name}のもけい`;
    // 毎日やることの印の名前の頭（「毎日 2026-12-17 rock」の形。日付はゲームの1日）
    const DAILY_PREFIX = '毎日 ';
    // チェックリストのピンの印の頭（「ピン 名前」の形）と、色がわからないけれど持っている印の後ろ（「名前（色不明）」の形）
    const PIN_PREFIX = 'ピン ';
    const UNK_SUFFIX = '（色不明）';

    // ---- 同期（PC とスマホで印をそろえる） ----
    // 操作は、まずこの端末に保存してから queue に積み、少し待ってまとめて Worker へ送る。
    // 書き込みを減らすため、同じ品に操作が重なったらあとの操作だけを残し、保存先と同じ状態に戻った操作は送らない。
    // base は保存先にあるとわかっている印、rev は保存先の変更の番号（同じなら読み直しで一覧を受け取らない）。
    // Worker は時刻の新しい操作を勝たせる。
    // allNames: このアプリの印の名前の一覧（つなぐときに送る印をしぼる）、migrate: 読み直したあとに付け足す印を返す、onChange: 印が変わったときに呼ぶ
    function createSync({ allNames, migrate, onChange }) {
        const API = 'https://acg-checklist.daily-login-log-worker.workers.dev';
        const SYNC_KEY = 'animalCrossingGuide.sync';
        const SEND_DELAY = 2000;
        const st = { key: '', queue: [], base: null, rev: null };
        try { Object.assign(st, JSON.parse(localStorage.getItem(SYNC_KEY) || '{}')); } catch (_) {}
        if (!Array.isArray(st.queue)) st.queue = [];
        let base;
        if (Array.isArray(st.base)) base = new Set(st.base);
        else { // v2.4 の保存には base が無い: 今の印から、送っていない操作を戻して作る
            base = new Set(owned);
            st.queue.forEach((o) => { if (o.own) base.delete(o.name); else base.add(o.name); });
        }
        const save = () => { st.base = [...base]; try { localStorage.setItem(SYNC_KEY, JSON.stringify(st)); } catch (_) {} };
        // 同じ端末のほかの窓・タブで印を付けたら、こちらの印と送る予定もそろえる（古い中身で上書きしないように）
        addEventListener('storage', (e) => {
            try {
                if (e.key === OWN_KEY && e.newValue) {
                    owned.clear();
                    readOwned(JSON.parse(e.newValue)).forEach((n) => owned.add(n));
                    onChange();
                } else if (e.key === SYNC_KEY && e.newValue) {
                    const o = JSON.parse(e.newValue);
                    st.key = o.key || ''; st.rev = o.rev;
                    if (Array.isArray(o.base)) base = new Set(o.base);
                    const q = new Map(st.queue.map((x) => [x.name, x]));
                    (o.queue || []).forEach((x) => { const m = q.get(x.name); if (!m || m.t < x.t) q.set(x.name, x); });
                    st.queue = [...q.values()].filter((x) => x.own !== base.has(x.name));
                    badge();
                }
            } catch (_) {}
        });
        const $ = (id) => document.getElementById(id);
        let flushing = false, pulling = false, badKey = false, timer = 0;

        async function api(method, path, body, key, keepalive) {
            let res;
            try {
                res = await fetch(API + path, {
                    method, keepalive: !!keepalive,
                    headers: Object.assign({ 'X-App-Key': key || st.key }, body ? { 'Content-Type': 'application/json' } : {}),
                    body: body ? JSON.stringify(body) : undefined,
                });
            } catch (_) { const e = new Error('offline'); e.status = 0; throw e; }
            if (!res.ok) { const e = new Error('http ' + res.status); e.status = res.status; throw e; }
            return res.json();
        }
        function say(t, ng) { const m = $('sy-msg'); if (m) { m.textContent = t; m.classList.toggle('ng', !!ng); } }
        function badge() {
            const b = $('sy-badge');
            if (!b) return;
            const [t, c] = !st.key ? ['', ''] : badKey ? ['合言葉が違います', 'ng']
                : st.queue.length ? [`送っていない印 ${st.queue.length}件`, 'wait'] : ['つながっています', 'ok'];
            b.textContent = t; b.className = 'sy-badge ' + c;
        }
        function fill() {
            if (!$('sync')) return;
            $('sy-off').hidden = !!st.key;
            $('sy-on').hidden = !st.key;
            if (!st.key) $('sy-qrbox').hidden = true;
            badge();
        }

        function push(name, own) {
            if (!st.key) return;
            st.queue = st.queue.filter((o) => o.name !== name);
            if (own !== base.has(name)) st.queue.push({ name, own, t: Date.now() });
            save(); badge();
            clearTimeout(timer);
            timer = setTimeout(flush, SEND_DELAY);
        }
        async function flush(leaving) {
            clearTimeout(timer);
            if (!st.key || flushing || badKey) return;
            flushing = true;
            try {
                while (st.queue.length) {
                    const ops = st.queue.slice(0, 500);
                    try {
                        const r = await api('POST', '/ops', { ops }, null, leaving);
                        ops.forEach((o) => { if (o.own) base.add(o.name); else base.delete(o.name); });
                        // ほかの端末の変更が間に無ければ、読み直さなくてよい
                        if (st.rev === r.prev) st.rev = r.rev;
                    } catch (e) {
                        if (e.status === 401) { badKey = true; say('合言葉が違います。「同期をやめる」を押して、つなぎ直してください。', true); break; }
                        if (e.status === 0 || e.status === 409 || e.status === 429 || e.status >= 500) break; // あとで送り直す
                        // ほかの 4xx は何度送っても通らないので捨てる
                    }
                    st.queue = st.queue.filter((o) => !ops.includes(o));
                    save();
                }
            } finally { flushing = false; badge(); }
        }
        // 保存先の印で置き換える。送っていない操作が残っている間は読み直さない（送る前の変更が古い中身で上書きされるため）
        async function pull(manual) {
            if (!st.key || pulling || flushing || badKey) return;
            if (st.queue.length) { flush(); if (manual) say('送っていない印を先に送ります。少しあとでもう一度押してください。'); return; }
            pulling = true;
            try {
                const r = await api('GET', '/owned' + (st.rev != null ? `?rev=${st.rev}` : ''));
                if (st.queue.length) return; // 読んでいる間に操作があったら、次の回に読み直す
                let same = true;
                if (!r.same) {
                    const next = new Set(r.own);
                    same = next.size === owned.size && [...next].every((n) => owned.has(n));
                    if (!same) { owned.clear(); next.forEach((n) => owned.add(n)); migrate().forEach((n) => push(n, true)); saveOwned(); onChange(); }
                    base = next; st.rev = r.rev; save();
                }
                if (manual) say(same ? '読み直しました（変わったところはありません）。' : '読み直して、ほかの端末の印をそろえました。');
            } catch (e) {
                if (e.status === 401) { badKey = true; say('合言葉が違います。「同期をやめる」を押して、つなぎ直してください。', true); }
                else if (manual) say('つながりませんでした。少しあとで試してください。', true);
            } finally { pulling = false; badge(); }
        }
        // 最初につなぐとき: 保存先の印とこの端末の印を合わせる（どちらの印も消さない）
        async function connect(key) {
            const r = await api('GET', '/owned', null, key);
            const remote = new Set(r.own);
            const local = [...owned].filter((n) => allNames.has(n) && !remote.has(n));
            Object.assign(st, { key, queue: local.map((name) => ({ name, own: true, t: 1 })), rev: r.rev });
            base = remote;
            badKey = false;
            save();
            remote.forEach((n) => owned.add(n));
            migrate().forEach((n) => st.queue.push({ name: n, own: true, t: 1 }));
            saveOwned(); onChange();
            await flush();
            return { got: r.own.filter((n) => !local.includes(n)).length, sent: local.length };
        }
        function extractKey(v) {
            const m = String(v).match(/#key=([^&\s]+)/);
            return (m ? decodeURIComponent(m[1]) : String(v)).trim();
        }
        async function tryConnect(key) {
            const btn = $('sy-connect');
            if (btn) btn.disabled = true;
            say('つないでいます…');
            try {
                const r = await connect(key);
                await pull();
                say(r.sent ? `つなぎました。この端末の印 ${r.sent}件を送り、保存されていた印と合わせました。` : 'つなぎました。保存されていた印を読み込みました。');
                if ($('sync')) $('sync').open = true;
            } catch (e) {
                say(e.status === 401 ? '合言葉が違います。' : 'つながりませんでした。少しあとで試してください。', true);
            } finally { if (btn) btn.disabled = false; fill(); }
        }

        function init() {
            const box = $('sync');
            if (box) {
                $('sy-connect').addEventListener('click', () => {
                    const key = extractKey($('sy-key').value);
                    if (!key) { $('sy-key').focus(); return; }
                    tryConnect(key);
                });
                $('sy-now').addEventListener('click', () => pull(true));
                $('sy-off-btn').addEventListener('click', () => {
                    if (!confirm(st.queue.length ? 'まだ送っていない印があります。同期をやめると送られません。やめますか？'
                        : '同期をやめますか？（この端末の印は残ります。もう一度つなぐには合言葉が要ります）')) return;
                    Object.assign(st, { key: '', queue: [], rev: null }); base = new Set(); badKey = false; save(); say('同期をやめました。'); fill();
                });
                const link = () => `${location.origin}${location.pathname}#key=${encodeURIComponent(st.key)}`;
                $('sy-qr').addEventListener('click', () => {
                    const qb = $('sy-qrbox');
                    qb.hidden = !qb.hidden;
                    if (qb.hidden) return;
                    const qr = qrcode(0, 'M');
                    qr.addData(link());
                    qr.make();
                    $('sy-qrimg').innerHTML = qr.createSvgTag({ cellSize: 5, margin: 3, scalable: true });
                });
                $('sy-copy').addEventListener('click', async () => {
                    try { await navigator.clipboard.writeText(link()); say('リンクをコピーしました。ほかの端末で開くとつながります。'); }
                    catch (_) { say('コピーできませんでした。QR コードを読み取ってください。', true); }
                });
            }
            // つなぐためのリンク（#key=）で開いたとき
            const m = location.hash.match(/#key=([^&]+)/);
            if (m) {
                history.replaceState(null, '', location.pathname + location.search);
                const key = decodeURIComponent(m[1]);
                if (key !== st.key) tryConnect(key);
            }
            fill();
            if (st.key) { flush().then(() => pull()); }
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible') flush().then(() => pull());
                else if (st.queue.length) flush(true); // 閉じる・ほかのアプリへ移る前に、待たずに送る
            });
            window.addEventListener('online', () => flush());
            setInterval(() => { if (document.visibilityState === 'visible') { flush().then(() => pull()); } }, 3 * 60 * 1000);
        }
        return { push, init };
    }

    return { owned, readOwned, saveOwned, creatureMarks, modelMark, DAILY_PREFIX, PIN_PREFIX, UNK_SUFFIX, createSync };
})();
