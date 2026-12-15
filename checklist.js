// チェックリスト（checklist.html）: 壁紙・床・ラグ・柵・マイル交換の品・家具・服・曲・化石・美術品・ハニワ・写真・ポスターに「持っている」の印を付ける。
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
        wear: { label: '服', cats: { able: 'エイブルシスターズ', kicks: 'シャンク', shop: 'タヌキ商店', diy: 'DIY', other: 'イベント・そのほか' },
            kinds: { tops: 'トップス', bottoms: 'ボトムス', dress: 'ワンピース', head: 'ぼうし', acc: 'アクセサリー', bag: 'バッグ',
                shoes: 'くつ', socks: 'くつした', umbrella: 'かさ', wother: 'マリンスーツ' } },
        music: { label: '曲', cats: { sale: '買える', secret: '売っていない' } },
        fossil: { label: '化石', cats: { fossil: '化石' } },
        art: { label: '美術品', cats: { art: 'つねきち' } },
        gyroid: { label: 'ハニワ', cats: { dig: '掘り出す', other: 'そのほか' } },
        photo: { label: '写真', cats: { villager: '住民', npc: '特別なキャラ' } },
        poster: { label: 'ポスター', cats: { villager: '住民', npc: '特別なキャラ' } },
    };
    // 上の段の大きな分類と、その中のリスト
    const GROUPS = [
        { label: '内装', lists: ['wall', 'floor', 'rug', 'fence'] },
        { label: '家具', lists: ['furn', 'gyroid'] },
        { label: '服', lists: ['wear'] },
        { label: '集めるもの', lists: ['music', 'fossil', 'art', 'photo', 'poster'] },
        { label: 'マイル交換', lists: ['miles'] },
    ];
    const PAGE = 120; // 一度に出す行の数（続きは下までスクロールしたときに出す）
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
    const groupOf = (k) => GROUPS.find((g) => g.lists.includes(k));
    // 行は見出し（種類のあるリストは種類、ないリストは手に入れ方）ごとにまとめる
    const secKey = (it) => (LISTS[view.list].kinds ? it.kind : it.cat);
    const secTitles = () => LISTS[view.list].kinds || LISTS[view.list].cats;
    let entries = [], rendered = 0, io = null;

    function renderShell() {
        const L = LISTS[view.list];
        const G = groupOf(view.list);
        const seg = (k, cur, t) => `<button type="button" data-show="${k}" aria-pressed="${k === cur}">${t}</button>`;
        root.innerHTML = `
  <div class="cside">
  <div class="listgrp" role="group" aria-label="大きな分類">${GROUPS.map((g) =>
            `<button type="button" data-grp="${g.lists[0]}" aria-pressed="${g === G}">${g.label}<small>${g.lists.reduce((a, k) => a + ITEMS[k].length, 0).toLocaleString()}種類</small></button>`).join('')}</div>
  ${G.lists.length > 1 ? `<div class="listsub" role="group" aria-label="リストを選ぶ">${G.lists.map((k) =>
            `<button type="button" data-list="${k}" aria-pressed="${k === view.list}">${LISTS[k].label}<small>${ITEMS[k].length.toLocaleString()}</small></button>`).join('')}</div>` : ''}
  <div class="cbar" id="c-bar-wrap">
    <div class="progress"><div class="bar"><span id="c-bar"></span></div><p id="c-prog"></p></div>
    <div class="controls">
      <div class="seg" role="group" aria-label="表示">${seg('all', view.show, 'すべて')}${seg('no', view.show, 'まだ')}${seg('yes', view.show, '持っている')}</div>
      <input type="search" data-v="q" value="${esc(view.q)}" placeholder="名前・色でさがす" aria-label="名前・色でさがす">
      ${L.kinds ? `<select data-v="kind" aria-label="種類">${opt('all', view.kind, '種類: すべて')}${Object.entries(L.kinds).map(([k, t]) => opt(k, view.kind, t)).join('')}</select>` : ''}
      ${Object.keys(L.cats).length > 1 ? `<select data-v="cat" aria-label="手に入れ方">${opt('all', view.cat, (view.list === 'miles' ? '種類' : view.list === 'photo' || view.list === 'poster' ? 'だれの' : '手に入れ方') + ': すべて')}${Object.entries(L.cats).map(([k, t]) => opt(k, view.cat, t)).join('')}</select>` : ''}
      <span class="count" id="c-count"></span>
    </div>
  </div>
  </div>
  <div class="card clist"><table class="checklist"><tbody id="c-rows"></tbody></table>
  <p class="loading" id="c-more" hidden>続きを読み込み中…</p></div>`;
        const pick = (k) => { shown = PAGE; view.list = k; view.cat = 'all'; view.kind = 'all'; view.q = ''; saveView(); renderShell(); toList(); };
        root.querySelectorAll('[data-grp]').forEach((b) => b.addEventListener('click', () => {
            const g = groupOf(b.dataset.grp);
            if (g !== groupOf(view.list)) pick(g.lists.includes(view.lastIn && view.lastIn[g.label]) ? view.lastIn[g.label] : g.lists[0]);
        }));
        root.querySelectorAll('[data-list]').forEach((b) => b.addEventListener('click', () => {
            view.lastIn = Object.assign({}, view.lastIn, { [G.label]: b.dataset.list }); pick(b.dataset.list);
        }));
        root.querySelectorAll('[data-show]').forEach((b) => b.addEventListener('click', () => {
            view.show = b.dataset.show; saveView();
            root.querySelectorAll('[data-show]').forEach((x) => x.setAttribute('aria-pressed', x === b));
            shown = PAGE; renderRows(); toList();
        }));
        root.querySelectorAll('[data-v]').forEach((el) => {
            const k = el.dataset.v;
            el.addEventListener(k === 'q' ? 'input' : 'change', () => { view[k] = el.value; shown = PAGE; saveView(); renderRows(); toList(); });
        });
        const rowsEl = root.querySelector('#c-rows');
        const setMark = (m, on) => {
            if (on === owned.has(m)) return;
            if (on) owned.add(m); else owned.delete(m);
            sync.push(m, on);
        };
        const after = (tr, it) => { saveOwned(); updateRow(tr, it); updateSec(secKey(it)); renderProgress(); };
        // 印は左のチェックと色のボタンだけで付ける（名前を押しても付かないので、スクロール中に触れても変わらない）
        // 左のチェック: 色違いのある品は、全色をまとめて付ける・外す
        rowsEl.addEventListener('change', (e) => {
            const cb = e.target.closest('input[data-i]');
            if (!cb) return;
            const it = ITEMS[view.list][cb.dataset.i];
            it.marks.forEach((m) => setMark(m, cb.checked));
            after(cb.closest('tr'), it);
        });
        // 色のボタン: その色だけ付ける・外す
        rowsEl.addEventListener('click', (e) => {
            const b = e.target.closest('button[data-m]');
            if (!b) return;
            const tr = b.closest('tr');
            const it = ITEMS[view.list][tr.querySelector('input').dataset.i];
            setMark(it.marks[b.dataset.m], !owned.has(it.marks[b.dataset.m]));
            after(tr, it);
        });
        // 下のほうまでスクロールしたら続きを出す
        if (io) io.disconnect();
        if ('IntersectionObserver' in window) {
            io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) loadMore(); }, { rootMargin: '0px 0px 800px 0px' });
            io.observe(root.querySelector('#c-more'));
        }
        root.style.setProperty('--stick', `${stickTop()}px`);
        renderRows();
    }
    addEventListener('resize', () => root.style.setProperty('--stick', `${stickTop()}px`));
    // 絞り込みを変えたとき、一覧がもう上に流れていたら、一覧の先頭が見えるところまで戻す
    function toList() {
        const bar = root.querySelector('#c-bar-wrap'), list = root.querySelector('.clist');
        const top = list.getBoundingClientRect().top - (WIDE.matches ? 0 : bar.offsetHeight) - stickTop() - 8;
        if (top < 0) window.scrollBy(0, top);
    }
    const WIDE = matchMedia('(min-width: 1100px)'); // PC の画面: 左にメニュー、右に一覧2列（style.css と同じ幅）
    const stickTop = () => { const t = document.querySelector('.tabs'); return t ? t.offsetHeight : 0; };
    function renderProgress() {
        const all = ITEMS[view.list];
        const n = all.filter(hasAll).length;
        let t = `${n.toLocaleString()} / ${all.length.toLocaleString()}種類`;
        const marks = all.reduce((a, it) => a + it.marks.length, 0);
        let pct = n / all.length;
        if (marks > all.length) {
            const m = all.reduce((a, it) => a + ownN(it), 0);
            t = `全色そろった ${n.toLocaleString()} / ${all.length.toLocaleString()}種類・色違いを含めて ${m.toLocaleString()} / ${marks.toLocaleString()}`;
            pct = m / marks;
        }
        root.querySelector('#c-bar').style.width = `${pct * 100}%`;
        root.querySelector('#c-prog').textContent = `${LISTS[view.list].label}: ${t}`;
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
    // 見出しの「持っている数 / その分類の数」（絞り込みに関係なく、その分類の全部で数える）
    function secCount(key) {
        const its = ITEMS[view.list].filter((it) => secKey(it) === key);
        return `${its.filter(hasAll).length.toLocaleString()} / ${its.length.toLocaleString()}`;
    }
    function updateSec(key) {
        const h = root.querySelector(`tr.sec[data-sec="${key}"] .seccount`);
        if (h) h.textContent = secCount(key);
    }
    function rowHtml(i) {
        const L = LISTS[view.list], it = ITEMS[view.list][i];
        const vars = it.vars.length ? `<div class="vars" role="group" aria-label="${esc(it.name)}の色">${it.vars.map((v, j) =>
            `<button type="button" data-m="${j}" aria-pressed="false">${CHECK}${esc(v)}</button>`).join('')}</div>` : '';
        const tag = Object.keys(L.cats).length > 1 ? `<span class="tag cat-${it.cat}">${L.cats[it.cat]}</span>` : '';
        return `<tr><td class="ck"><input type="checkbox" data-i="${i}" aria-label="${esc(it.name)}を持っている${it.vars.length ? '（全色）' : ''}"></td>` +
            `<td class="name"><div class="nm">${esc(it.name)}${tag}${it.vars.length ? '<span class="vcount"></span>' : ''}</div><small>${esc(it.note)}</small>${vars}</td></tr>`;
    }
    const secHtml = (key) => `<tr class="sec" data-sec="${key}"><th colspan="2">${esc(secTitles()[key] || key)}<span class="seccount">${secCount(key)}</span></th></tr>`;
    // 条件に合う行を見出しごとに並べ、先頭から shown 件まで出す。続きは下までスクロールしたときに出す
    function renderRows() {
        const q = view.q.trim();
        const list = ITEMS[view.list];
        const order = Object.keys(secTitles());
        const bySec = {};
        let total = 0;
        list.forEach((it, i) => {
            if ((view.cat === 'all' || it.cat === view.cat) && (view.kind === 'all' || it.kind === view.kind) &&
                (view.show === 'all' || (view.show === 'yes') === hasAll(it)) &&
                (!q || it.name.includes(q) || it.vars.some((v) => v.includes(q)))) { (bySec[secKey(it)] = bySec[secKey(it)] || []).push(i); total++; }
        });
        const keys = order.filter((k) => bySec[k]).concat(Object.keys(bySec).filter((k) => !order.includes(k)));
        const heads = keys.length > 1 || order.length > 1;
        entries = keys.flatMap((k) => (heads ? [{ sec: k }] : []).concat(bySec[k].map((i) => ({ i }))));
        root.querySelector('#c-count').textContent = `${total.toLocaleString()}種類`;
        const tbody = root.querySelector('#c-rows');
        rendered = 0;
        tbody.innerHTML = total ? '' : '<tr><td colspan="2" class="empty">この条件に合うものはありません。</td></tr>';
        append(Math.max(shown, PAGE));
        renderProgress();
    }
    function append(n) {
        const tbody = root.querySelector('#c-rows');
        const part = entries.slice(rendered, rendered + n);
        if (!part.length) return;
        tbody.insertAdjacentHTML('beforeend', part.map((e) => (e.sec ? secHtml(e.sec) : rowHtml(e.i))).join(''));
        [...tbody.children].slice(rendered).forEach((tr) => { const cb = tr.querySelector('input'); if (cb) updateRow(tr, ITEMS[view.list][cb.dataset.i]); });
        rendered += part.length;
        shown = Math.max(shown, rendered);
        const more = root.querySelector('#c-more');
        more.hidden = rendered >= entries.length;
    }
    function loadMore() {
        if (rendered >= entries.length) return;
        append(PAGE);
        const more = root.querySelector('#c-more');
        if (!more.hidden && more.getBoundingClientRect().top < innerHeight + 800) requestAnimationFrame(loadMore);
    }
    // IntersectionObserver が無いブラウザ: スクロールのたびに確かめる
    if (!('IntersectionObserver' in window)) addEventListener('scroll', () => {
        const more = root.querySelector('#c-more');
        if (more && !more.hidden && more.getBoundingClientRect().top < innerHeight + 800) loadMore();
    }, { passive: true });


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
