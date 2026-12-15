// チェックリスト（checklist.html）: 家具・ファッションアイテム・壁紙・床板など（ゲームのカタログと同じ分け方）・DIYレシピ・マイル交換の品に「持っている」の印を付ける。
// 印は名前ごとにこの端末（localStorage）に保存する。色違いのある品は「名前（色）」ごとに、偽物のある美術品は「名前（本物）」「名前（偽物）」ごとに印を付ける。
// 同じ名前の品（マイル交換の家具など）は、どのタブで付けても同じ印になる。DIYレシピの印は「名前のレシピ」で、作った品とは別。
// 印は文字列で書き出し・読み込みでき、ほかの端末へ移せる。
// 同期をつなぐと、印の操作を Cloudflare Worker（worker/）へ送り、つないだ端末どうしで同じ印にする。
(function () {
    'use strict';
    const root = document.getElementById('check-view');
    if (!root || !window.ACG_CHECK) return;
    const INTERIOR = { shop: 'タヌキ商店', saharah: 'ローラン', diy: 'DIY', other: 'イベント・そのほか' };
    // データのリストごとの「手に入れ方」の名前
    const CATS = {
        wall: INTERIOR, floor: INTERIOR,
        rug: { saharah: 'ローラン', diy: 'DIY', other: 'イベント・そのほか' },
        fence: { miles: 'マイル交換', other: 'イベント・そのほか' },
        tool: { shop: 'タヌキ商店', diy: 'DIY', raffle: 'いなりくじ', other: 'イベント・そのほか' },
        kuji: { fw: '花火大会', plaza: 'パニーの島の広場' },
        miles: { furn: '家具・内装', recipe: 'DIYレシピ', book: '本・ライセンス・アプリ', wear: '服・持ち物' },
        furn: { shop: 'タヌキ商店', diy: 'DIY', cook: '料理', hhp: 'ハピパラ', other: 'イベント・そのほか' },
        wear: { able: 'エイブルシスターズ', kicks: 'シャンク', shop: 'タヌキ商店', diy: 'DIY', other: 'イベント・そのほか' },
        recipe: { villager: '住民のDIY', balloon: '風船', bottle: '浜辺のビン', celeste: 'フーコ', buy: '買う・本', other: 'イベント・そのほか' },
        music: { sale: '買える', secret: '売っていない' },
        fossil: { fossil: '化石' },
        art: { art: '美術品' },
        gyroid: { dig: 'ハニワ（掘り出す）', other: 'ハニワ（そのほか）' },
        photo: { villager: '写真（住民）', npc: '写真（特別なキャラ）' },
        poster: { villager: 'ポスター（住民）', npc: 'ポスター（特別なキャラ）' },
    };
    // 上の段の大きな分類と、その中のタブ（ゲームのカタログに合わせる）。parts は [データのリスト, 種類] の組
    const FURN_KINDS = { floor: 'かぐ', misc: 'こもの', wallm: 'かべかけ', ceil: 'てんじょう' };
    const WEAR_KINDS = { tops: 'トップス', bottoms: 'ボトムス', dress: 'ワンピース', head: 'かぶりもの', acc: 'アクセサリー',
        socks: 'くつした', shoes: 'くつ', bag: 'バッグ', umbrella: 'かさ', wother: 'そのほか' };
    const RECIPE_KINDS = { tool: 'どうぐ', floor: 'かぐ', misc: 'こもの', wallm: 'かべかけ', ceil: 'てんじょう',
        interior: 'かべがみ・ゆかいた・ラグ', wear: 'ファッション', cook: 'りょうり', other: 'そのほか' };
    const kindTabs = (g, lists, kinds) => Object.entries(kinds).map(([k, label]) => ({ key: `${g}-${k}`, label, parts: lists.map((l) => [l, k]) }));
    const listTabs = (pre, pairs) => pairs.map(([l, label]) => ({ key: pre + l, label, parts: [[l]] }));
    const GROUPS = [
        { key: 'furn', label: '家具', all: true, tabs: kindTabs('furn', ['furn', 'art', 'gyroid', 'photo', 'poster'], FURN_KINDS) },
        { key: 'wear', label: 'ファッションアイテム', all: true, tabs: kindTabs('wear', ['wear'], WEAR_KINDS) },
        { key: 'interior', label: '壁紙・床板など', all: true, tabs: listTabs('', [['tool', 'どうぐ・グッズ'], ['fence', 'さく'], ['wall', 'かべがみ'],
            ['floor', 'ゆかいた'], ['rug', 'ラグ'], ['fossil', 'かせき'], ['music', 'ミュージック']]) },
        { key: 'recipe', label: 'DIYレシピ', all: true, tabs: kindTabs('recipe', ['recipe'], RECIPE_KINDS) },
        { key: 'collect', label: '集めるもの', tabs: listTabs('c-', [['art', '美術品'], ['photo', '写真'], ['poster', 'ポスター'], ['gyroid', 'ハニワ']]).concat(
            [{ key: 'c-kuji-fw', label: 'いなりくじ（花火大会）', parts: [['kuji', 'fw']] }, { key: 'c-kuji-plaza', label: 'いなりくじ（パニーの広場）', parts: [['kuji', 'plaza']] }]) },
        { key: 'miles', label: 'マイル交換', tabs: listTabs('', [['miles', 'マイル交換']]) },
    ];
    GROUPS.forEach((g) => {
        if (g.all) g.tabs.unshift({ key: `${g.key}-all`, label: 'ぜんぶ', all: true, parts: g.tabs.flatMap((t) => t.parts) });
        g.tabs.forEach((t) => { t.group = g; });
    });
    const TABS = Object.fromEntries(GROUPS.flatMap((g) => g.tabs).map((t) => [t.key, t]));

    // ゲームの並び: 日本語 → 英語 → 数字、日本語はあいうえお順
    const coll = new Intl.Collator('ja');
    const rank = (s) => (/^[0-9０-９]/.test(s) ? 2 : /^[A-Za-zＡ-Ｚａ-ｚ]/.test(s) ? 1 : 0);
    const gameOrder = (a, b) => rank(a.name) - rank(b.name) || coll.compare(a.name, b.name);
    // 服のスタイル（住民の好み）と、ことのテーマ
    const TAGS = { sty: ['シンプル', 'キュート', 'アクティブ', 'エレガント', 'ゴージャス', 'クール'],
        thm: ['デイリー', 'お仕事', 'パーティー', 'フォーマル', 'バカンス', 'リラックス', 'アウトドア', 'スポーツ', 'ステージ', 'メルヘン', 'ホラー'] };
    const TAGWORD = { sty: 'スタイル', thm: 'テーマ' };
    const tagList = (s, k) => (s ? s.split(',').sort((a, b) => TAGS[k].indexOf(a) - TAGS[k].indexOf(b)) : []);
    const DATA = {};
    Object.keys(CATS).forEach((l) => {
        DATA[l] = window.ACG_CHECK[l].trim().split('\n').map((line) => {
            // いなりくじは7番目が景品の番号（服はスタイル）
            const [name, cat, note, kind, vars, cols, sty, thm] = line.split('|');
            const no = l === 'kuji' ? Number(sty) : 0;
            const vs = vars ? vars.split(';') : [];
            // DIYレシピの印は「名前のレシピ」（作った品そのものの印とは別）
            const marks = l === 'recipe' || (l === 'miles' && cat === 'recipe') ? [`${name}のレシピ`]
                : vs.length ? vs.map((v) => `${name}（${v}）`) : [name];
            return { name, cat, note, kind, vars: vs, cols: cols ? cols.split(';') : [], sty: no ? [] : tagList(sty, 'sty'), thm: tagList(thm, 'thm'), no, marks, fake: l === 'art' && vs.length > 0, cats: cat.split(','), catLabels: cat.split(',').map((c) => CATS[l][c]), sub: {} };
        });
    });
    const PAGE = 120; // 一度に出す行の数（続きは下までスクロールしたときに出す）
    const ITEMS = {};
    Object.values(TABS).forEach((t) => {
        ITEMS[t.key] = [...new Set(t.parts.flatMap(([l, k]) => DATA[l].filter((it) => !k || it.kind === k)))].sort((a, b) => a.no - b.no || gameOrder(a, b));
        if (!t.all) ITEMS[t.key].forEach((it) => { it.sub[t.group.key] = t.label; });
        // 手に入れ方の選択肢は、データのリストに書いた順（そのタブにある品のものだけ）
        const has = new Set(ITEMS[t.key].flatMap((it) => it.catLabels));
        t.cats = [...new Set(t.parts.flatMap(([l]) => Object.values(CATS[l])))].filter((c) => has.has(c));
        // 服のスタイル・テーマの選択肢は、決まった順（そのタブにある品のものだけ）
        t.tags = Object.fromEntries(Object.entries(TAGS).map(([k, all]) => { const h = new Set(ITEMS[t.key].flatMap((it) => it[k])); return [k, all.filter((c) => h.has(c))]; }));
    });
    const ALL_NAMES = new Set(Object.values(DATA).flat().flatMap((it) => it.marks));
    const ownN = (it) => it.marks.filter((m) => owned.has(m)).length;
    const hasAll = (it) => ownN(it) === it.marks.length;
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    // 保存の形: { own: [名前, ...] }（v2.2 までの { wall: [...], fence: [...] } も読める）
    const OWN_KEY = 'animalCrossingGuide.owned';
    const VIEW_KEY = 'animalCrossingGuide.checkView';
    const MIG_KEY = 'animalCrossingGuide.checkMigrated';
    const FAKE_KEY = 'animalCrossingGuide.fakeMigrated';
    const owned = new Set();
    function readOwned(obj) {
        const names = Array.isArray(obj) ? obj : Array.isArray(obj && obj.own) ? obj.own
            : Object.values(obj || {}).filter(Array.isArray).flat();
        return names.filter((n) => typeof n === 'string');
    }
    try { readOwned(JSON.parse(localStorage.getItem(OWN_KEY) || '{}')).forEach((n) => owned.add(n)); } catch (_) {}
    const saveOwned = () => { try { localStorage.setItem(OWN_KEY, JSON.stringify({ own: [...owned] })); } catch (_) {} };

    // v2.5 まではマイル交換の家具を、v2.20 までは美術品を名前だけで印を付けていた: 色違い・本物の印がまだ1つも無ければ、最初（本物）に印を移す
    function migrate() {
        const add = [];
        DATA.furn.concat(DATA.art).forEach((it) => {
            if (it.vars.length && owned.has(it.name) && !ownN(it)) { owned.add(it.marks[0]); add.push(it.marks[0]); }
        });
        if (add.length) saveOwned();
        return add;
    }
    // v2.8 まではマイル交換のレシピ（柵など）を品の名前で印を付けていた: 一度だけ、同じ名前のレシピにも印を付ける
    function migrateRecipe() {
        const add = [];
        try { if (localStorage.getItem(MIG_KEY)) return add; } catch (_) { return add; }
        DATA.miles.forEach((it) => {
            if (it.cat === 'recipe' && owned.has(it.name) && !owned.has(it.marks[0])) { owned.add(it.marks[0]); add.push(it.marks[0]); }
        });
        try { localStorage.setItem(MIG_KEY, '2.9'); } catch (_) {}
        if (add.length) saveOwned();
        return add;
    }
    // v2.21 では偽物の印を「名前（にせもの）」で付けていた: 一度だけ「名前（偽物）」に移す
    function migrateFake() {
        const add = [];
        try { if (localStorage.getItem(FAKE_KEY)) return add; } catch (_) { return add; }
        DATA.art.forEach((it) => {
            if (it.fake && owned.has(`${it.name}（にせもの）`) && !owned.has(it.marks[1])) { owned.add(it.marks[1]); add.push(it.marks[1]); }
        });
        try { localStorage.setItem(FAKE_KEY, '2.22'); } catch (_) {}
        if (add.length) saveOwned();
        return add;
    }
    const migrated = migrate().concat(migrateRecipe(), migrateFake());

    const OLD_LIST = { furn: 'furn-all', wear: 'wear-all', art: 'c-art', photo: 'c-photo', poster: 'c-poster', gyroid: 'c-gyroid' };
    const view = { tab: 'furn-all', cat: 'all', sty: 'all', thm: 'all', show: 'all', q: '', lastIn: {} };
    try {
        const saved = JSON.parse(localStorage.getItem(VIEW_KEY) || '{}');
        if (!saved.tab && saved.list) saved.tab = OLD_LIST[saved.list] || saved.list; // v2.8 までの保存
        Object.assign(view, saved, { q: '' });
    } catch (_) {}
    if (!TABS[view.tab]) view.tab = 'furn-all';
    delete view.list; delete view.kind;
    if (view.cat !== 'all' && !TABS[view.tab].cats.includes(view.cat)) view.cat = 'all';
    ['sty', 'thm'].forEach((k) => { if (view[k] !== 'all' && !TABS[view.tab].tags[k].includes(view[k])) view[k] = 'all'; });
    let shown = PAGE;
    const saveView = () => { try { localStorage.setItem(VIEW_KEY, JSON.stringify(Object.assign({}, view, { q: '' }))); } catch (_) {} };

    const opt = (v, cur, t) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(t)}</option>`;
    const cur = () => ITEMS[view.tab];
    const groupCount = (g) => new Set(g.tabs.flatMap((t) => ITEMS[t.key])).size;
    let entries = [], rendered = 0, io = null;

    function renderShell() {
        const T = TABS[view.tab], G = T.group;
        const seg = (k, c, t) => `<button type="button" data-show="${k}" aria-pressed="${k === c}">${t}</button>`;
        const word = view.tab === 'miles' ? '種類' : '手に入れ方';
        root.innerHTML = `
  <div class="cside">
  <div class="listgrp" role="group" aria-label="大きな分類">${GROUPS.map((g) =>
            `<button type="button" data-grp="${g.key}" aria-pressed="${g === G}">${g.label}<small>${groupCount(g).toLocaleString()}種類</small></button>`).join('')}</div>
  ${G.tabs.length > 1 ? `<div class="listsub" role="group" aria-label="種類を選ぶ">${G.tabs.map((t) =>
            `<button type="button" data-tab="${t.key}" aria-pressed="${t === T}">${t.label}<small>${ITEMS[t.key].length.toLocaleString()}</small></button>`).join('')}</div>` : ''}
  <div class="cbar" id="c-bar-wrap">
    <div class="progress"><div class="bar"><span id="c-bar"></span></div><p id="c-prog"></p></div>
    <div class="controls">
      <div class="seg" role="group" aria-label="表示">${seg('all', view.show, 'すべて')}${seg('no', view.show, 'まだ')}${seg('yes', view.show, '持っている')}</div>
      <input type="search" data-v="q" value="${esc(view.q)}" placeholder="名前・色でさがす" aria-label="名前・色でさがす">
      ${T.cats.length > 1 ? `<select data-v="cat" aria-label="${word}">${opt('all', view.cat, `${word}: すべて`)}${T.cats.map((c) => opt(c, view.cat, c)).join('')}</select>` : ''}
      ${['sty', 'thm'].map((k) => { const vs = T.tags[k], w = TAGWORD[k]; return vs.length > 1 ? `<select data-v="${k}" aria-label="${w}">${opt('all', view[k], `${w}: すべて`)}${vs.map((c) => opt(c, view[k], c)).join('')}</select>` : ''; }).join('')}
      <span class="count" id="c-count"></span>
    </div>
  </div>
  </div>
  <div class="card clist"><table class="checklist"><tbody id="c-rows"></tbody></table>
  <p class="loading" id="c-more" hidden>続きを読み込み中…</p></div>`;
        const pick = (k) => { shown = PAGE; view.tab = k; view.cat = 'all'; view.sty = 'all'; view.thm = 'all'; view.q = ''; saveView(); renderShell(); toList(); };
        root.querySelectorAll('[data-grp]').forEach((b) => b.addEventListener('click', () => {
            const g = GROUPS.find((x) => x.key === b.dataset.grp);
            if (g !== G) pick(TABS[view.lastIn[g.key]] && TABS[view.lastIn[g.key]].group === g ? view.lastIn[g.key] : g.tabs[0].key);
        }));
        root.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
            view.lastIn = Object.assign({}, view.lastIn, { [G.key]: b.dataset.tab }); pick(b.dataset.tab);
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
        const after = (tr, it) => { saveOwned(); updateRow(tr, it); renderProgress(); };
        // 印は左のチェックと色のボタンだけで付ける（名前を押しても付かないので、スクロール中に触れても変わらない）
        // 左のチェック: 色違いのある品は、全色をまとめて付ける・外す
        rowsEl.addEventListener('change', (e) => {
            const cb = e.target.closest('input[data-i]');
            if (!cb) return;
            const it = cur()[cb.dataset.i];
            it.marks.forEach((m) => setMark(m, cb.checked));
            after(cb.closest('tr'), it);
        });
        // 色のボタン: その色だけ付ける・外す
        rowsEl.addEventListener('click', (e) => {
            const b = e.target.closest('button[data-m]');
            if (!b) return;
            const tr = b.closest('tr');
            const it = cur()[tr.querySelector('input').dataset.i];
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
        const T = TABS[view.tab], all = cur();
        const n = all.filter(hasAll).length;
        let t = `${n.toLocaleString()} / ${all.length.toLocaleString()}種類`;
        const marks = all.reduce((a, it) => a + it.marks.length, 0);
        let pct = all.length ? n / all.length : 0;
        if (marks > all.length) {
            const m = all.reduce((a, it) => a + ownN(it), 0);
            const fake = all.some((it) => it.fake), vary = all.some((it) => it.vars.length && !it.fake);
            const what = vary && fake ? '色違い・偽物' : fake ? '偽物' : '色違い';
            t = `${vary ? '全色' : 'すべて'}そろった ${n.toLocaleString()} / ${all.length.toLocaleString()}種類・${what}を含めて ${m.toLocaleString()} / ${marks.toLocaleString()}`;
            pct = m / marks;
        }
        root.querySelector('#c-bar').style.width = `${pct * 100}%`;
        root.querySelector('#c-prog').textContent = `${T.group.tabs.length > 1 ? `${T.group.label}・${T.label}` : T.label}: ${t}`;
    }
    const CHECK = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>';
    function updateRow(tr, it) {
        const n = ownN(it), all = n === it.marks.length;
        const cb = tr.querySelector('input');
        cb.checked = all; cb.indeterminate = n > 0 && !all;
        tr.classList.toggle('own', all);
        tr.querySelectorAll('button[data-m]').forEach((b) => b.setAttribute('aria-pressed', owned.has(it.marks[b.dataset.m])));
        const vc = tr.querySelector('.vcount');
        if (vc) vc.textContent = `${n}/${it.marks.length}${it.fake ? '' : '色'}`;
    }
    // 色違いのボタンの前の丸: カタログの色（2つ）を左右に塗る（色が無ければ透明の丸）。印を付けると上にチェックを重ねる
    const swatch = (c) => (c ? `<span class="sw" aria-hidden="true">${[...c.padEnd(2, c[0])].map((k) => `<i class="c-${k}"></i>`).join('')}${CHECK}</span>` : `<span class="sw none" aria-hidden="true">${CHECK}</span>`);
    function rowHtml(i) {
        const T = TABS[view.tab], it = cur()[i];
        const vars = it.vars.length ? `<div class="vars" role="group" aria-label="${esc(it.name)}の${it.fake ? '本物・偽物' : '色'}">${it.vars.map((v, j) =>
            `<button type="button" data-m="${j}" aria-pressed="false">${swatch(it.cols[j])}${esc(v)}</button>`).join('')}</div>` : '';
        // 「ぜんぶ」では、どのタブの品かも出す
        const kind = T.all ? `<span class="tag kd">${esc(it.sub[T.group.key])}</span>` : '';
        // 手に入れ方が複数ある品は、全部をタグにする
        const tag = (T.cats.length > 1 ? it.cats.map((c, j) => `<span class="tag cat-${c}">${esc(it.catLabels[j])}</span>`).join('') : '') +
            it.sty.map((c) => `<span class="tag sty sty-${TAGS.sty.indexOf(c)}">${esc(c)}</span>`).join('') +
            it.thm.map((c) => `<span class="tag thm">${esc(c)}</span>`).join('');
        return `<tr><td class="ck"><input type="checkbox" data-i="${i}" aria-label="${esc(it.name)}を持っている${it.vars.length ? (it.fake ? '（本物・偽物）' : '（全色）') : ''}"></td>` +
            `<td class="name"><div class="nm">${it.no ? `<span class="no">${it.no}番</span>` : ''}${esc(it.name)}${kind}${tag}${it.vars.length ? '<span class="vcount"></span>' : ''}</div><small>${esc(it.note)}</small>${vars}</td></tr>`;
    }
    // 条件に合う行を名前の順に並べ、先頭から shown 件まで出す。続きは下までスクロールしたときに出す
    function renderRows() {
        const q = view.q.trim();
        entries = [];
        cur().forEach((it, i) => {
            if ((view.cat === 'all' || it.catLabels.includes(view.cat)) &&
                (view.sty === 'all' || it.sty.includes(view.sty)) && (view.thm === 'all' || it.thm.includes(view.thm)) &&
                (view.show === 'all' || (view.show === 'yes') === hasAll(it)) &&
                (!q || it.name.includes(q) || it.vars.some((v) => v.includes(q)))) entries.push(i);
        });
        root.querySelector('#c-count').textContent = `${entries.length.toLocaleString()}種類`;
        const tbody = root.querySelector('#c-rows');
        rendered = 0;
        tbody.innerHTML = entries.length ? '' : '<tr><td colspan="2" class="empty">この条件に合うものはありません。</td></tr>';
        append(Math.max(shown, PAGE));
        renderProgress();
    }
    function append(n) {
        const tbody = root.querySelector('#c-rows');
        const part = entries.slice(rendered, rendered + n);
        if (!part.length) return;
        tbody.insertAdjacentHTML('beforeend', part.map(rowHtml).join(''));
        [...tbody.children].slice(rendered).forEach((tr) => { const cb = tr.querySelector('input'); if (cb) updateRow(tr, cur()[cb.dataset.i]); });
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
