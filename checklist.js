// チェックリスト（checklist.html）: 壁紙・床・ラグ・柵・マイル交換の品に「持っている」の印を付ける。
// 印は名前ごとにこの端末（localStorage）に保存する。同じ名前の品（柵のレシピなど）は、どのリストで付けても同じ印になる。
// 印は文字列で書き出し・読み込みでき、ほかの端末へ移せる。
// 同期をつなぐと、印の操作を Cloudflare Worker（worker/）へ送り、つないだ端末どうしで同じ印にする。
(function () {
    'use strict';
    const root = document.getElementById('check-view');
    if (!root || !window.ACG_CHECK) return;
    const INTERIOR = { shop: 'タヌキ商店', saharah: 'ローラン', diy: 'DIY', other: 'イベント・そのほか' };
    const LISTS = {
        wall: { label: '壁紙', cats: INTERIOR },
        floor: { label: '床', cats: INTERIOR },
        rug: { label: 'ラグ', cats: { saharah: 'ローラン', diy: 'DIY', other: 'イベント・そのほか' } },
        fence: { label: '柵', cats: { miles: 'マイル交換', other: 'イベント・そのほか' } },
        miles: { label: 'マイル交換', cats: { furn: '家具・内装', recipe: 'DIYレシピ', book: '本・ライセンス・アプリ', wear: '服・持ち物' } },
    };
    const ITEMS = {};
    Object.keys(LISTS).forEach((k) => {
        ITEMS[k] = window.ACG_CHECK[k].trim().split('\n').map((line) => {
            const [name, cat, note] = line.split('|');
            return { name, cat, note };
        }).sort((a, b) => a.name.localeCompare(b.name, 'ja'));
    });
    const ALL_NAMES = new Set(Object.values(ITEMS).flat().map((it) => it.name));
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    // 保存の形: { own: [名前, ...] }（v2.2 までの { wall: [...], fence: [...] } も読める）
    const OWN_KEY = 'animalCrossingGuide.owned';
    const VIEW_KEY = 'animalCrossingGuide.checkView';
    const owned = new Set();
    function readOwned(obj) {
        const names = Array.isArray(obj) ? obj : Array.isArray(obj && obj.own) ? obj.own
            : Object.values(obj || {}).filter(Array.isArray).flat();
        return names.filter((n) => typeof n === 'string');
    }
    try { readOwned(JSON.parse(localStorage.getItem(OWN_KEY) || '{}')).forEach((n) => owned.add(n)); } catch (_) {}
    const saveOwned = () => { try { localStorage.setItem(OWN_KEY, JSON.stringify({ own: [...owned] })); } catch (_) {} };

    const view = { list: 'wall', cat: 'all', show: 'all', q: '' };
    try { Object.assign(view, JSON.parse(localStorage.getItem(VIEW_KEY) || '{}'), { q: '' }); } catch (_) {}
    if (!LISTS[view.list]) view.list = 'wall';
    if (view.cat !== 'all' && !LISTS[view.list].cats[view.cat]) view.cat = 'all';
    const saveView = () => { try { localStorage.setItem(VIEW_KEY, JSON.stringify(Object.assign({}, view, { q: '' }))); } catch (_) {} };

    const opt = (v, cur, t) => `<option value="${v}"${v === cur ? ' selected' : ''}>${t}</option>`;
    function renderShell() {
        const L = LISTS[view.list];
        root.innerHTML = `
  <div class="months listsel" role="group" aria-label="リストを選ぶ">${Object.keys(LISTS).map((k) =>
            `<button type="button" data-list="${k}" class="${k === view.list ? 'on' : ''}" aria-pressed="${k === view.list}">${LISTS[k].label}<small>${ITEMS[k].length}種類</small></button>`).join('')}</div>
  <div class="progress"><div class="bar"><span id="c-bar"></span></div><p id="c-prog"></p></div>
  <div class="controls">
    <label>${view.list === 'miles' ? '種類' : '手に入れ方'}<select data-v="cat">${opt('all', view.cat, 'すべて')}${Object.entries(L.cats).map(([k, t]) => opt(k, view.cat, t)).join('')}</select></label>
    <label>表示<select data-v="show">${opt('all', view.show, 'すべて')}${opt('no', view.show, 'まだ持っていない')}${opt('yes', view.show, '持っている')}</select></label>
    <label>名前<input type="search" data-v="q" value="${esc(view.q)}" placeholder="さがす"></label>
  </div>
  <p class="count" id="c-count"></p>
  <div class="card"><table class="checklist"><thead><tr><th class="ck">持っている</th><th>名前と手に入れ方</th></tr></thead><tbody id="c-rows"></tbody></table></div>`;
        root.querySelectorAll('[data-list]').forEach((b) => b.addEventListener('click', () => {
            view.list = b.dataset.list; view.cat = 'all'; view.q = ''; saveView(); renderShell();
        }));
        root.querySelectorAll('[data-v]').forEach((el) => {
            const k = el.dataset.v;
            el.addEventListener(k === 'q' ? 'input' : 'change', () => { view[k] = el.value; saveView(); renderRows(); });
        });
        const rowsEl = root.querySelector('#c-rows');
        rowsEl.addEventListener('change', (e) => {
            const cb = e.target.closest('input[data-name]');
            if (!cb) return;
            if (cb.checked) owned.add(cb.dataset.name); else owned.delete(cb.dataset.name);
            saveOwned();
            sync.push(cb.dataset.name, cb.checked);
            cb.closest('tr').classList.toggle('own', cb.checked);
            renderProgress();
        });
        // 名前を押しても印を付けられるようにする
        rowsEl.addEventListener('click', (e) => {
            const lb = e.target.closest('label');
            if (!lb) return;
            e.preventDefault();
            const cb = lb.closest('tr').querySelector('input');
            cb.checked = !cb.checked;
            cb.dispatchEvent(new Event('change', { bubbles: true }));
        });
        renderRows();
    }
    function renderProgress() {
        const all = ITEMS[view.list];
        const n = all.filter((it) => owned.has(it.name)).length;
        root.querySelector('#c-prog').textContent = `${LISTS[view.list].label}: ${all.length}種類のうち ${n}種類を持っている（あと${all.length - n}種類）`;
        root.querySelector('#c-bar').style.width = `${(n / all.length) * 100}%`;
    }
    function renderRows() {
        const L = LISTS[view.list];
        const q = view.q.trim();
        const rows = ITEMS[view.list].filter((it) => (view.cat === 'all' || it.cat === view.cat) &&
            (view.show === 'all' || (view.show === 'yes') === owned.has(it.name)) && (!q || it.name.includes(q)));
        root.querySelector('#c-count').textContent = `${rows.length}種類`;
        root.querySelector('#c-rows').innerHTML = rows.length ? rows.map((it) => {
            const has = owned.has(it.name);
            return `<tr${has ? ' class="own"' : ''}><td class="ck"><input type="checkbox" data-name="${esc(it.name)}"${has ? ' checked' : ''} aria-label="${esc(it.name)}を持っている"></td>` +
                `<td class="name"><label>${esc(it.name)}<span class="tag cat-${it.cat}">${L.cats[it.cat]}</span><small>${esc(it.note)}</small></label></td></tr>`;
        }).join('') : '<tr><td colspan="2" class="empty">この条件に合うものはありません。</td></tr>';
        renderProgress();
    }


    // ---- 同期（PC とスマホで印をそろえる） ----
    // 操作は、まずこの端末に保存してから queue に積み、少し待ってまとめて Worker へ送る。
    // 書き込みを減らすため、同じ品に操作が重なったらあとの操作だけを残し、保存先と同じ状態に戻った操作は送らない。
    // base は保存先にあるとわかっている印、rev は保存先の変更の番号（同じなら読み直しで一覧を受け取らない）。
    // Worker は時刻の新しい操作を勝たせる。
    const sync = (function () {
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
                    if (!same) { owned.clear(); next.forEach((n) => owned.add(n)); saveOwned(); renderRows(); }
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
            const local = [...owned].filter((n) => ALL_NAMES.has(n) && !remote.has(n));
            Object.assign(st, { key, queue: local.map((name) => ({ name, own: true, t: 1 })), rev: r.rev });
            base = remote;
            badKey = false;
            save();
            remote.forEach((n) => owned.add(n));
            saveOwned(); renderRows();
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
    })();

    // ---- 印の書き出し・読み込み ----
    const box = document.getElementById('backup');
    if (box) {
        const ta = box.querySelector('textarea');
        const msg = box.querySelector('.bk-msg');
        const say = (t) => { msg.textContent = t; };
        box.querySelector('[data-bk="export"]').addEventListener('click', async () => {
            ta.value = JSON.stringify({ own: [...owned].filter((n) => ALL_NAMES.has(n)).sort() });
            ta.select();
            try { await navigator.clipboard.writeText(ta.value); say(`${owned.size}件の印を書き出して、コピーしました。ほかの端末のこの欄に貼って「読み込む」を押してください。`); }
            catch (_) { say(`${owned.size}件の印を書き出しました。上の文字を全部コピーして、ほかの端末のこの欄に貼って「読み込む」を押してください。`); }
        });
        box.querySelector('[data-bk="import"]').addEventListener('click', () => {
            let names;
            try { names = readOwned(JSON.parse(ta.value.trim())).filter((n) => ALL_NAMES.has(n)); }
            catch (_) { say('読み込めませんでした。書き出した文字を、そのまま全部貼ってください。'); return; }
            if (!names.length) { say('印が1つも入っていませんでした。'); return; }
            const add = names.filter((n) => !owned.has(n)).length;
            if (!confirm(`${names.length}件の印を読み込みます（新しく付くのは${add}件）。今の印は消さずに足します。よろしいですか？`)) return;
            names.filter((n) => !owned.has(n)).forEach((n) => { owned.add(n); sync.push(n, true); });
            saveOwned();
            renderRows();
            say(`読み込みました。新しく${add}件の印を付けました。`);
        });
    }

    renderShell();
    sync.init();
})();
