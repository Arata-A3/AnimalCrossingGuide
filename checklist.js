// チェックリスト（checklist.html）: 壁紙・床・ラグ・柵・マイル交換の品・家具・曲・化石・美術品・ハニワ・写真・ポスターに「持っている」の印を付ける。
// 印は名前ごとにこの端末（localStorage）に保存する。色違いのある品は「名前（色）」ごとに印を付ける。
// 同じ名前の品（柵のレシピ・マイル交換の家具など）は、どのリストで付けても同じ印になる。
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
        furn: { label: '家具', cats: { shop: 'タヌキ商店', diy: 'DIY', cook: '料理', hhp: 'ハピパラ', other: 'イベント・そのほか' },
            kinds: { floor: '床に置く', misc: '小物', wallm: '壁掛け', ceil: '天井' } },
        music: { label: '曲', cats: { sale: '買える', secret: '売っていない' } },
        fossil: { label: '化石', cats: { fossil: '化石' } },
        art: { label: '美術品', cats: { art: 'つねきち' } },
        gyroid: { label: 'ハニワ', cats: { dig: '掘り出す', other: 'そのほか' } },
        photo: { label: '写真', cats: { villager: '住民', npc: '特別なキャラ' } },
        poster: { label: 'ポスター', cats: { villager: '住民', npc: '特別なキャラ' } },
    };
    const PAGE = 150; // 一度に出す行の数（家具は多いので、続きは「もっと見る」で出す）
    const ITEMS = {};
    Object.keys(LISTS).forEach((k) => {
        ITEMS[k] = window.ACG_CHECK[k].trim().split('\n').map((line) => {
            const [name, cat, note, kind, vars] = line.split('|');
            const vs = vars ? vars.split(';') : [];
            return { name, cat, note, kind, vars: vs, marks: vs.length ? vs.map((v) => `${name}（${v}）`) : [name] };
        }).sort((a, b) => a.name.localeCompare(b.name, 'ja'));
    });
    const ALL_NAMES = new Set(Object.values(ITEMS).flat().flatMap((it) => it.marks));
    const ownN = (it) => it.marks.filter((m) => owned.has(m)).length;
    const hasAll = (it) => ownN(it) === it.marks.length;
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

    // v2.5 まではマイル交換の家具を名前だけで印を付けていた: 色違いの印がまだ1つも無ければ、最初の色に印を移す
    function migrate() {
        const add = [];
        ITEMS.furn.forEach((it) => {
            if (it.vars.length && owned.has(it.name) && !ownN(it)) { owned.add(it.marks[0]); add.push(it.marks[0]); }
        });
        if (add.length) saveOwned();
        return add;
    }
    const migrated = migrate();

    const view = { list: 'wall', cat: 'all', kind: 'all', show: 'all', q: '' };
    try { Object.assign(view, JSON.parse(localStorage.getItem(VIEW_KEY) || '{}'), { q: '' }); } catch (_) {}
    if (!LISTS[view.list]) view.list = 'wall';
    if (view.cat !== 'all' && !LISTS[view.list].cats[view.cat]) view.cat = 'all';
    if (view.kind !== 'all' && !(LISTS[view.list].kinds || {})[view.kind]) view.kind = 'all';
    let shown = PAGE;
    const saveView = () => { try { localStorage.setItem(VIEW_KEY, JSON.stringify(Object.assign({}, view, { q: '' }))); } catch (_) {} };

    const opt = (v, cur, t) => `<option value="${v}"${v === cur ? ' selected' : ''}>${t}</option>`;
    function renderShell() {
        const L = LISTS[view.list];
        root.innerHTML = `
  <div class="months listsel" role="group" aria-label="リストを選ぶ">${Object.keys(LISTS).map((k) =>
            `<button type="button" data-list="${k}" class="${k === view.list ? 'on' : ''}" aria-pressed="${k === view.list}">${LISTS[k].label}<small>${ITEMS[k].length}種類</small></button>`).join('')}</div>
  <div class="progress"><div class="bar"><span id="c-bar"></span></div><p id="c-prog"></p></div>
  <div class="controls">
    ${L.kinds ? `<label>種類<select data-v="kind">${opt('all', view.kind, 'すべて')}${Object.entries(L.kinds).map(([k, t]) => opt(k, view.kind, t)).join('')}</select></label>` : ''}
    ${Object.keys(L.cats).length > 1 ? `<label>${view.list === 'miles' ? '種類' : view.list === 'photo' || view.list === 'poster' ? 'だれの' : '手に入れ方'}<select data-v="cat">${opt('all', view.cat, 'すべて')}${Object.entries(L.cats).map(([k, t]) => opt(k, view.cat, t)).join('')}</select></label>` : ''}
    <label>表示<select data-v="show">${opt('all', view.show, 'すべて')}${opt('no', view.show, 'まだ持っていない')}${opt('yes', view.show, '持っている')}</select></label>
    <label>名前<input type="search" data-v="q" value="${esc(view.q)}" placeholder="さがす"></label>
  </div>
  <p class="count" id="c-count"></p>
  <div class="card"><table class="checklist"><thead><tr><th class="ck">持っている</th><th>名前と手に入れ方</th></tr></thead><tbody id="c-rows"></tbody></table>
  <button type="button" class="more" id="c-more" hidden></button></div>`;
        root.querySelectorAll('[data-list]').forEach((b) => b.addEventListener('click', () => {
            view.list = b.dataset.list; view.cat = 'all'; view.kind = 'all'; view.q = ''; saveView(); renderShell();
        }));
        root.querySelectorAll('[data-v]').forEach((el) => {
            const k = el.dataset.v;
            el.addEventListener(k === 'q' ? 'input' : 'change', () => { view[k] = el.value; shown = PAGE; saveView(); renderRows(); });
        });
        root.querySelector('#c-more').addEventListener('click', () => { shown += PAGE; renderRows(true); });
        const rowsEl = root.querySelector('#c-rows');
        const setMark = (m, on) => {
            if (on === owned.has(m)) return;
            if (on) owned.add(m); else owned.delete(m);
            sync.push(m, on);
        };
        // 左の印: 色違いのある品は、全色をまとめて付ける・外す
        rowsEl.addEventListener('change', (e) => {
            const cb = e.target.closest('input[data-i]');
            if (!cb) return;
            const it = ITEMS[view.list][cb.dataset.i];
            it.marks.forEach((m) => setMark(m, cb.checked));
            saveOwned();
            updateRow(cb.closest('tr'), it);
            renderProgress();
        });
        // 色のボタン: その色だけ付ける・外す
        rowsEl.addEventListener('click', (e) => {
            const b = e.target.closest('button[data-m]');
            if (!b) return;
            const tr = b.closest('tr');
            const it = ITEMS[view.list][tr.querySelector('input').dataset.i];
            setMark(it.marks[b.dataset.m], !owned.has(it.marks[b.dataset.m]));
            saveOwned();
            updateRow(tr, it);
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
        const n = all.filter(hasAll).length;
        const label = LISTS[view.list].label;
        let t = `${label}: ${all.length}種類のうち ${n}種類を持っている（あと${all.length - n}種類）`;
        const marks = all.reduce((a, it) => a + it.marks.length, 0);
        if (marks > all.length) {
            const m = all.reduce((a, it) => a + ownN(it), 0);
            t = `${label}: ${all.length}種類のうち ${n}種類は全色そろった。色違いを含めると ${marks}のうち ${m}（あと${marks - m}）`;
            root.querySelector('#c-bar').style.width = `${(m / marks) * 100}%`;
        } else root.querySelector('#c-bar').style.width = `${(n / all.length) * 100}%`;
        root.querySelector('#c-prog').textContent = t;
    }
    const CHECK = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>';
    function updateRow(tr, it) {
        const n = ownN(it), all = n === it.marks.length;
        const cb = tr.querySelector('input');
        cb.checked = all; cb.indeterminate = n > 0 && !all;
        tr.classList.toggle('own', all);
        tr.querySelectorAll('button[data-m]').forEach((b) => b.setAttribute('aria-pressed', owned.has(it.marks[b.dataset.m])));
        const vc = tr.querySelector('.vcount');
        if (vc) vc.textContent = `${n}/${it.marks.length}色`;
    }
    function renderRows(more) {
        const L = LISTS[view.list];
        const q = view.q.trim();
        const list = ITEMS[view.list];
        const rows = [];
        list.forEach((it, i) => {
            if ((view.cat === 'all' || it.cat === view.cat) && (view.kind === 'all' || it.kind === view.kind) &&
                (view.show === 'all' || (view.show === 'yes') === hasAll(it)) &&
                (!q || it.name.includes(q) || it.vars.some((v) => v.includes(q)))) rows.push(i);
        });
        root.querySelector('#c-count').textContent = `${rows.length}種類`;
        const tbody = root.querySelector('#c-rows');
        const from = more ? tbody.children.length : 0;
        const html = rows.slice(from, shown).map((i) => {
            const it = list[i];
            const vars = it.vars.length ? `<span class="vcount"></span><div class="vars" role="group" aria-label="${esc(it.name)}の色">${it.vars.map((v, j) =>
                `<button type="button" data-m="${j}" aria-pressed="false">${CHECK}${esc(v)}</button>`).join('')}</div>` : '';
            return `<tr><td class="ck"><input type="checkbox" data-i="${i}" aria-label="${esc(it.name)}を持っている${it.vars.length ? '（全色）' : ''}"></td>` +
                `<td class="name"><label>${esc(it.name)}<span class="tag cat-${it.cat}">${L.cats[it.cat]}</span><small>${esc(it.note)}</small></label>${vars}</td></tr>`;
        }).join('');
        if (more) tbody.insertAdjacentHTML('beforeend', html);
        else tbody.innerHTML = rows.length ? html : '<tr><td colspan="2" class="empty">この条件に合うものはありません。</td></tr>';
        if (rows.length) [...tbody.children].slice(from).forEach((tr) => updateRow(tr, list[tr.querySelector('input').dataset.i]));
        const mb = root.querySelector('#c-more');
        mb.hidden = rows.length <= shown;
        mb.textContent = `もっと見る（残り${rows.length - Math.min(shown, rows.length)}種類）`;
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
                    if (!same) { owned.clear(); next.forEach((n) => owned.add(n)); migrate().forEach((n) => push(n, true)); saveOwned(); renderRows(); }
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
            migrate().forEach((n) => st.queue.push({ name: n, own: true, t: 1 }));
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
    migrated.forEach((n) => sync.push(n, true));
})();
