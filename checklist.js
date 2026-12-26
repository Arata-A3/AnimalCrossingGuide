// チェックリスト（checklist.html）: 家具・ファッションアイテム・壁紙・床板など（ゲームのカタログと同じ分け方）・DIYレシピ・マイル交換の品・生き物に「持っている」の印を付ける。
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
        zukan: { z: '生き物' },
        furn: { shop: 'タヌキ商店', diy: 'DIY', cook: '料理', hhp: 'ハピパラ', other: 'イベント・そのほか' },
        wear: { able: 'エイブルシスターズ', kicks: 'シャンク', shop: 'タヌキ商店', diy: 'DIY', other: 'イベント・そのほか' },
        recipe: { villager: '住民のDIY', balloon: '風船', bottle: '浜辺のビン', celeste: 'フーコ', buy: '買う・本', other: 'イベント・そのほか' },
        music: { sale: '買える', secret: '売っていない' },
        fossil: { fossil: '化石' },
        art: { art: '美術品' },
        gyroid: { dig: '掘り出すハニワ', other: 'そのほかのハニワ' },
        photo: { villager: '住民の写真', npc: '特別なキャラの写真' },
        poster: { villager: '住民のポスター', npc: '特別なキャラのポスター' },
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
        // すべての一覧の品をまとめて探す（どの分類の品かも行に出す）
        { key: 'every', label: 'すべての品', every: true, tabs: [{ key: 'every', label: 'すべての品', all: true, parts: Object.keys(CATS).map((l) => [l]) }] },
        { key: 'furn', label: '家具', all: true, tabs: kindTabs('furn', ['furn', 'art', 'gyroid', 'photo', 'poster'], FURN_KINDS) },
        { key: 'wear', label: 'ファッションアイテム', all: true, tabs: kindTabs('wear', ['wear'], WEAR_KINDS) },
        { key: 'interior', label: '壁紙・床板など', all: true, tabs: listTabs('', [['tool', 'どうぐ・グッズ'], ['fence', 'さく'], ['wall', 'かべがみ'],
            ['floor', 'ゆかいた'], ['rug', 'ラグ'], ['fossil', 'かせき'], ['music', 'ミュージック']]) },
        { key: 'recipe', label: 'DIYレシピ', all: true, tabs: kindTabs('recipe', ['recipe'], RECIPE_KINDS) },
        { key: 'collect', label: '集めるもの', tabs: listTabs('c-', [['art', '美術品'], ['photo', '写真'], ['poster', 'ポスター'], ['gyroid', 'ハニワ']]).concat(
            [{ key: 'c-kuji-fw', label: '花火大会のいなりくじ', parts: [['kuji', 'fw']] }, { key: 'c-kuji-plaza', label: 'パニーの広場のいなりくじ', parts: [['kuji', 'plaza']] }]) },
        { key: 'miles', label: 'マイル交換', tabs: listTabs('', [['miles', 'マイル交換']]) },
        { key: 'zukan', label: '生き物', all: true, tabs: kindTabs('zukan', ['zukan'], { fish: 'サカナ', bug: '虫', sea: '海の幸' }) },
        // ピンした品（ほかの分類から集める。中身は印から作る）
        { key: 'pin', label: 'ピン', pin: true, tabs: [{ key: 'pin', label: 'ピン', parts: [] }] },
    ];
    GROUPS.forEach((g) => {
        if (g.all) g.tabs.unshift({ key: `${g.key}-all`, label: 'ぜんぶ', all: true, parts: g.tabs.flatMap((t) => t.parts) });
        g.tabs.forEach((t) => { t.group = g; });
    });
    const TABS = Object.fromEntries(GROUPS.flatMap((g) => g.tabs).map((t) => [t.key, t]));

    // ゲームの並び: 日本語 → 英語 → 数字、日本語はあいうえお順
    const coll = new Intl.Collator('ja');
    const rank = (s) => (/^[0-9０-９]/.test(s) ? 2 : /^[A-Za-zＡ-Ｚａ-ｚ]/.test(s) ? 1 : 0);
    // 服のスタイル（住民の好み）と、ことのテーマ
    const TAGS = { sty: ['シンプル', 'キュート', 'アクティブ', 'エレガント', 'ゴージャス', 'クール'],
        thm: ['デイリー', 'お仕事', 'パーティー', 'フォーマル', 'バカンス', 'リラックス', 'アウトドア', 'スポーツ', 'ステージ', 'メルヘン', 'ホラー'] };
    const TAGWORD = { sty: 'スタイル', thm: 'テーマ' };
    const tagList = (s, k) => (s ? s.split(',').sort((a, b) => TAGS[k].indexOf(a) - TAGS[k].indexOf(b)) : []);
    // 生き物（data.js）: 図鑑と同じ「名前（つかまえた）」「名前（寄贈）」の印。説明は場所・時間・出る月・売値
    const RAW = window.ACG_DATA ? window.ACG_DATA.RAW : {};
    window.ACG_CHECK.zukan = Object.entries(RAW).flatMap(([kind, text]) => text.trim().split('\n').map((line) => {
        const [name, price, place, time, months] = line.split('|');
        const where = kind === 'sea' ? '潜る' : place.split('/')[0];
        const tm = time === '終日' ? '一日中' : time.split('・').map((x) => x.replace('-', '～') + '時').join('・');
        const mo = months === '通年' ? '一年中' : months.split('・').map((x) => x.replace('-', '～') + '月').join('・');
        return `${name}|z|${where}　${tm}　出る月: ${mo}　${Number(price).toLocaleString()}ベル|${kind}|つかまえた;寄贈${kind === 'sea' ? '' : ';模型'}`;
    })).join('\n');
    const DATA = {};
    const { PIN_PREFIX: PIN, UNK_SUFFIX: UNK } = window.ACGMarks;
    let ord = 0; // 生き物の図鑑の順（data.js の並び）
    Object.keys(CATS).forEach((l) => {
        DATA[l] = window.ACG_CHECK[l].trim().split('\n').map((line) => {
            // いなりくじは7番目が景品の番号（服はスタイル）
            const [name, cat, note, kind, vars, cols, sty, thm] = line.split('|');
            const no = l === 'kuji' ? Number(sty) : 0;
            // DIYレシピの印は「名前のレシピ」（作った品そのものの印とは別）。レシピに色違いは無い
            const recipe = l === 'recipe' || (l === 'miles' && cat === 'recipe');
            const vs = vars && !recipe ? vars.split(';') : [];
            const marks = recipe ? [`${name}のレシピ`]
                : vs.length ? vs.map((v) => `${name}（${v}）`) : [name];
            // 生き物の模型の印は、家具の模型と同じ名前（marks.js）
            if (l === 'zukan' && vs[2]) marks[2] = window.ACGMarks.modelMark(name);
            // ピンの印（レシピは作った品と別）と、色違いのある品の「色不明」の印（数には入れない）
            const pin = PIN + (recipe ? marks[0] : name);
            const unk = vs.length && l !== 'art' && l !== 'zukan' ? name + UNK : '';
            return { pin, unk, name, cat, note, kind, vars: vs, cols: cols && !recipe ? cols.split(';') : [], sty: no ? [] : tagList(sty, 'sty'), thm: tagList(thm, 'thm'), no, marks, fake: l === 'art' && vs.length > 0, crit: l === 'zukan', ord: l === 'zukan' ? ++ord : 0, cats: cat.split(','), catLabels: cat.split(',').map((c) => CATS[l][c]), sub: {} };
        });
    });
    // 料理と DIY の売値・材料・もうけ（cook-data.js・diy-data.js）。料理・DIY で作る品と、レシピの行に付ける
    const readCraft = (src) => new Map((src || '').trim().split('\n').filter(Boolean).map((line) => {
        const [name, sell, prof, mats, raw, lv] = line.split('|');
        // 元の材料ごとの数（こむぎこはコムギに戻して数える）
        const use = new Map((raw || mats.replace(/（.*?）|。.*$/g, '')).split('・').map((x) => {
            const m = /^(.*?)([\d.]+)個?$/.exec(x);
            return m ? [m[1], +m[2]] : [x, 1];
        }));
        return [name, { sell: sell === 'None' ? null : +sell, prof: prof === '' ? null : +prof, mats, raw, lv: +lv, use }];
    }));
    const COOK = readCraft(window.ACG_COOK);
    const DIY = readCraft(window.ACG_DIY);
    DATA.furn.concat(DATA.recipe).forEach((it) => { if ((it.cats.includes('cook') || it.kind === 'cook') && COOK.has(it.name)) it.cook = COOK.get(it.name); });
    Object.entries(DATA).forEach(([l, list]) => list.forEach((it) => {
        if (!it.cook && DIY.has(it.name) && (l === 'recipe' || l === 'fence' || it.cats.includes('diy'))) it.cook = DIY.get(it.name);
    }));
    // 材料の手に入れやすさ（いちばん手に入れにくい材料で決める）
    const MAT = ['いつでも取れる', '秋のキノコ', '生き物・離島', '日曜のカブ', '季節・イベント', 'めずらしい', 'ほかの品・ベル'];
    const PAGE = 120; // 一度に出す行の数（続きは下までスクロールしたときに出す）
    const ITEMS = {};
    // 名前の並び（ゲームの順）は全部の品で一度だけ決め、タブごとの並べ替えは番号で行う
    const ALL_ITEMS = Object.values(DATA).flat();
    ALL_ITEMS.forEach((it) => { it.rk = rank(it.name); });
    ALL_ITEMS.sort((a, b) => a.rk - b.rk || coll.compare(a.name, b.name)).forEach((it, i) => { it.go = i; });
    Object.values(TABS).forEach((t) => {
        ITEMS[t.key] = [...new Set(t.parts.flatMap(([l, k]) => DATA[l].filter((it) => !k || it.kind === k)))].sort((a, b) => a.no - b.no || a.ord - b.ord || a.go - b.go);
        if (!t.all) ITEMS[t.key].forEach((it) => {
            const lb = t.group.tabs.length > 1 ? `${t.group.label}・${t.label}` : t.label;
            it.sub[t.group.key] = t.label; it.src = it.src || lb; (it.srcs = it.srcs || []).push(lb);
        });
        // 手に入れ方の選択肢は、データのリストに書いた順（そのタブにある品のものだけ）
        const has = new Set(ITEMS[t.key].flatMap((it) => it.catLabels));
        t.cats = [...new Set(t.parts.flatMap(([l]) => Object.values(CATS[l])))].filter((c) => has.has(c));
        // 服のスタイル・テーマの選択肢は、決まった順（そのタブにある品のものだけ）
        t.tags = Object.fromEntries(Object.entries(TAGS).map(([k, all]) => { const h = new Set(ITEMS[t.key].flatMap((it) => it[k])); return [k, all.filter((c) => h.has(c))]; }));
    });
    const ALL_NAMES = new Set(Object.values(DATA).flat().flatMap((it) => it.marks.concat(it.pin, it.unk || [])));
    // ピンできる品（同じ名前の品は1つにまとめる）と、今ピンしている品
    const PINNABLE = new Map();
    Object.values(DATA).flat().forEach((it) => { if (!PINNABLE.has(it.pin)) PINNABLE.set(it.pin, it); });
    // ピンを付けた順（印は付けた順に並んでいる。同期で読み直したときも、保存先が付けた時刻の順で返す）
    const pinned = () => [...owned].filter((n) => n.startsWith(PIN)).map((n) => PINNABLE.get(n)).filter(Boolean);
    const refreshPin = () => { ITEMS.pin = pinned(); };
    const ownN = (it) => it.marks.filter((m) => owned.has(m)).length;
    // 行のチェック・そろった数に使う印（生き物の模型は別に数える）
    const mainMarks = (it) => (it.crit ? it.marks.slice(0, 2) : it.marks);
    const hasAll = (it) => mainMarks(it).every((m) => owned.has(m));
    const hasUnk = (it) => !!it.unk && owned.has(it.unk);
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    // 印の保存と同期は marks.js
    const { owned, readOwned, saveOwned } = window.ACGMarks;
    const VIEW_KEY = 'animalCrossingGuide.checkView';
    const MIG_KEY = 'animalCrossingGuide.checkMigrated';
    const FAKE_KEY = 'animalCrossingGuide.fakeMigrated';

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
    // v2.100 で品名から「®」を外した: ほかの端末から届いた分も含め、古い名前の印を新しい名前に移す
    function migrateMark() {
        const add = [];
        [...owned].forEach((n) => {
            const m = n.replace(/®/g, '');
            if (m !== n && !owned.has(m)) { owned.add(m); add.push(m); }
        });
        if (add.length) saveOwned();
        return add;
    }
    const migrated = migrateMark().concat(migrate(), migrateRecipe(), migrateFake());

    const OLD_LIST = { furn: 'furn-all', wear: 'wear-all', art: 'c-art', photo: 'c-photo', poster: 'c-poster', gyroid: 'c-gyroid' };
    const view = { tab: 'furn-all', cat: 'all', sty: 'all', thm: 'all', mat: 'all', use: 'all', ug: 'all', show: 'all', q: '', sort: 'game', lastIn: {} };
    try {
        const saved = JSON.parse(localStorage.getItem(VIEW_KEY) || '{}');
        if (!saved.tab && saved.list) saved.tab = OLD_LIST[saved.list] || saved.list; // v2.8 までの保存
        // 探す文字と、手に入れ方・スタイル・テーマの絞り込みは、閉じたら残さない
        Object.assign(view, saved, { q: '', cat: 'all', sty: 'all', thm: 'all', mat: 'all', use: 'all', ug: 'all' });
    } catch (_) {}
    if (!TABS[view.tab]) view.tab = 'furn-all';
    delete view.list; delete view.kind;
    let shown = PAGE;
    const saveView = () => { try { localStorage.setItem(VIEW_KEY, JSON.stringify(Object.assign({}, view, { q: '', cat: 'all', sty: 'all', thm: 'all', mat: 'all', use: 'all', ug: 'all' }))); } catch (_) {} };

    const opt = (v, cur, t) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(t)}</option>`;
    const cur = () => ITEMS[view.tab];
    const groupItems = (g) => (g.pin ? pinned() : [...new Set(g.tabs.flatMap((t) => ITEMS[t.key]))]);
    const PIN_PATH = '<path d="M9 3h6l-1 6 3 4H7l3-4z"/><path d="M12 13v8"/>';
    // 大きな分類のボタン: 色の濃さ（色相）とアイコン。押すと、そろった種類の割合だけ色が満ちる
    const GRP_ICON = {
        furn: '<path d="M4 11V8a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v3"/><path d="M3 11h18v6H3zM5 17v2M19 17v2"/>',
        wear: '<path d="M8 3 3 6l2 4 2-1v12h10V9l2 1 2-4-5-3a4 4 0 0 1-8 0Z"/>',
        interior: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M4 15h16M10 3v6M14 9v6M10 15v6"/>',
        recipe: '<path d="m14 4 6 6-3 3-6-6zM11 7 3 15l3 3 8-8"/>',
        collect: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"/>',
        miles: '<path d="M3 8a2 2 0 0 0 0 4v4h18v-4a2 2 0 0 0 0-4V5H3z"/><path d="M14 5v11"/>',
        zukan: '<path d="M6.5 12c3-5 9-6 13-1-4 5-10 4-13 1Z"/><path d="M6.5 12 2 8.5v7Z"/>',
        pin: PIN_PATH,
        every: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
    };
    const GRP_HUE = { every: 175, furn: 140, wear: 335, interior: 30, recipe: 8, collect: 45, miles: 195, zukan: 215, pin: 270 };
    const grpIcon = (k) => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GRP_ICON[k]}</svg>`;
    const grpInner = (k, label) => `${grpIcon(k)}<span class="gl">${label}<small data-gn="${k}"></small></span><b class="gp" data-gp="${k}"></b><i class="gf" data-gf="${k}" aria-hidden="true"></i>`;
    function renderGroups() {
        const set = (k, n, all) => {
            const pct = all ? Math.floor(n / all * 100) : 0;
            const sm = root.querySelector(`[data-gn="${k}"]`);
            if (!sm) return;
            sm.textContent = all ? `${n.toLocaleString()} / ${all.toLocaleString()}` : 'まだなし';
            root.querySelector(`[data-gp="${k}"]`).textContent = all ? `${pct}%` : '';
            root.querySelector(`[data-gf="${k}"]`).style.width = `${all ? n / all * 100 : 0}%`;
        };
        GROUPS.forEach((g) => { const its = groupItems(g); set(g.key, its.filter(hasAll).length, its.length); });
    }
    let entries = [], rendered = 0, io = null;
    // 種類ごとの探す文字・絞り込み・位置（ほかのページへ移って戻ったときも使えるよう、閉じるまでの間だけ残す）
    const MEM_KEY = 'animalCrossingGuide.checkMem';
    let mem = {};
    try { mem = JSON.parse(sessionStorage.getItem(MEM_KEY) || '{}') || {}; } catch (_) {}
    // 位置を戻してよいか見分けるための、探す文字と絞り込みの組
    const memKey = () => JSON.stringify([view.q, view.cat, view.sty, view.thm, canSort() ? view.mat : 'all', canSort() ? view.use : 'all', canSort() ? view.ug : 'all', sortOn() ? view.sort : 'game']);
    const snap = () => {
        const list = root.querySelector('.clist');
        return { k: memKey(), shown, y: !list ? null : WIDE.matches ? scrollY : scrollY - (list.getBoundingClientRect().top + scrollY) };
    };
    const saveMem = () => { mem[view.tab] = snap(); mem._q = view.q; mem._f = { cat: view.cat, sty: view.sty, thm: view.thm, mat: view.mat, use: view.use, ug: view.ug }; try { sessionStorage.setItem(MEM_KEY, JSON.stringify(mem)); } catch (_) {} };
    addEventListener('pagehide', saveMem);
    document.addEventListener('visibilitychange', () => { if (document.hidden) saveMem(); });

    let goTab = null;
    let filtOpen = false; // スマホで絞り込みの欄を開いているか
    // 見つからないときの案内: 絞り込みを解除する・ほかの一覧で同じ文字をさがす
    root.addEventListener('click', (e) => {
        const b = e.target.closest('[data-clear],[data-go]');
        if (!b || !root.contains(b)) return;
        if (b.dataset.clear != null) {
            view.show = 'all'; view.cat = 'all'; view.sty = 'all'; view.thm = 'all'; view.mat = 'all'; view.use = 'all'; view.ug = 'all'; shown = PAGE; saveView(); renderShell(); toList();
            return;
        }
        const k = b.dataset.go;
        mem[k] = { k: memKey(), shown: PAGE, y: null };
        view.lastIn = Object.assign({}, view.lastIn, { [TABS[k].group.key]: k });
        goTab(k);
    });
    function renderShell() {
        const T = TABS[view.tab], G = T.group;
        if (G.pin) refreshPin();
        // 「色不明」の絞り込みは、色不明の印を付けられる品がある種類だけ
        const canUnk = cur().some((it) => it.unk);
        if (!canUnk && view.show === 'unk') view.show = 'all';
        // 材料の欄の選択肢（今の一覧にない材料を選んでいたら外す）
        const co = canSort() ? craftOpts() : { lv: [], uses: [] };
        if (canSort() && view.mat !== 'all' && !co.lv.includes(+view.mat)) view.mat = 'all';
        if (canSort() && view.use !== 'all' && !co.uses.includes(view.use)) view.use = 'all';
        // 使う材料は、先に材料の種類を選んでから選ぶ
        const ugs = [...USE_GROUPS.map(([g]) => g), '家具・道具'].filter((g) => co.uses.some((c) => useGroup(c) === g));
        if (view.use !== 'all') view.ug = useGroup(view.use);
        if (!ugs.includes(view.ug)) view.ug = 'all';
        // 作り直してもメニューのスクロール位置（PC の左のメニュー・スマホの種類のボタンの横）を変えない
        const old = { side: root.querySelector('.cside'), sub: root.querySelector('.listsub') };
        if (fold) fold.remove();
        const keep = { top: old.side ? old.side.scrollTop : 0, left: old.sub ? old.sub.scrollLeft : 0, grp: root.dataset.grp };
        const seg = (k, c, t) => `<button type="button" data-show="${k}" aria-pressed="${k === c}">${t}</button>`;
        const word = view.tab === 'miles' ? '種類' : '手に入れ方';
        root.innerHTML = `
  <div class="cside">
  <div class="listgrp" role="group" aria-label="大きな分類">${GROUPS.map((g) =>
            `<button type="button" data-grp="${g.key}" aria-pressed="${g === G}" style="--h:${GRP_HUE[g.key]}">${grpInner(g.key, g.label.replace('ファッション', 'ファッション<wbr>'))}</button>`).join('')}</div>
  <div class="cbar${filtOpen ? ' open' : ''}" id="c-bar-wrap">
  ${G.tabs.length > 1 ? `<div class="listsub" role="group" aria-label="種類を選ぶ">${G.tabs.map((t) =>
            `<button type="button" data-tab="${t.key}" aria-pressed="${t === T}">${t.label}<small>${ITEMS[t.key].length.toLocaleString()}</small></button>`).join('')}</div>` : ''}
    <div class="progress"><div class="bar"><span id="c-bar"></span></div><p id="c-prog"></p></div>
    <div class="controls">
      <div class="seg${view.show !== 'all' ? ' on' : ''}" role="group" aria-label="表示">${seg('all', view.show, 'すべて')}${seg('no', view.show, 'まだ')}${seg('yes', view.show, '持っている')}${canUnk ? seg('unk', view.show, '色不明') : ''}</div>
      <button type="button" class="cfilt" aria-expanded="${filtOpen}" aria-controls="c-more">絞り込み<b id="c-fn"></b></button>
      <div class="cmore" id="c-more">
      ${searchBox(`data-v="q" value="${esc(view.q)}" placeholder="名前・色でさがす" aria-label="名前・色でさがす"`)}
      ${T.cats.length > 1 ? `<select data-v="cat" aria-label="${word}"${fOf('cat') !== 'all' ? ' class="on"' : ''}>${opt('all', fOf('cat'), `${word}: すべて`)}${T.cats.map((c) => opt(c, fOf('cat'), c)).join('')}</select>` : ''}
      ${['sty', 'thm'].map((k) => { const vs = T.tags[k], w = TAGWORD[k]; return vs.length > 1 ? `<select data-v="${k}" aria-label="${w}"${fOf(k) !== 'all' ? ' class="on"' : ''}>${opt('all', fOf(k), `${w}: すべて`)}${vs.map((c) => opt(c, fOf(k), c)).join('')}</select>` : ''; }).join('')}
      ${canSort() ? `<select data-v="mat" aria-label="材料の集めやすさ"${view.mat !== 'all' ? ' class="on"' : ''}>${opt('all', view.mat, '集めやすさ: すべて')}${co.lv.map((j) => opt(String(j), view.mat, `集めやすさ: ${MAT[j]}`)).join('')}</select>` : ''}
      ${canSort() ? `<div class="usepair" role="group" aria-label="使う材料"><span class="ulab">使う材料</span><select data-ug aria-label="材料の種類"${view.ug !== 'all' ? ' class="on"' : ''}>${opt('all', view.ug, '種類: すべて')}${ugs.map((g) => opt(g, view.ug, g)).join('')}</select><span class="ustep"><span class="uarw" aria-hidden="true">›</span><select data-v="use" aria-label="材料。多く使う順に並ぶ"${view.ug === 'all' ? ' disabled' : ''}${view.use !== 'all' ? ' class="on"' : ''}>${opt('all', view.use, '材料: すべて')}${view.ug === 'all' ? '' : co.uses.filter((c) => useGroup(c) === view.ug).map((c) => opt(c, view.use, c)).join('')}</select></span></div>` : ''}
      ${canSort() ? `<select data-sort aria-label="並べ順">${opt('game', view.sort, '並べ順: ゲームの順')}${opt('profit', view.sort, '並べ順: もうけの多い順')}</select>` : ''}
      </div>
      <span class="count" id="c-count"></span>
    </div>
    ${G.pin ? `<div class="bk-btns pinbar"><button type="button" data-pb="check">表示中をまとめてチェック</button><button type="button" class="alt" data-pb="unpin">持っているもののピンを外す</button></div>` : ''}
  </div>
  </div>
  <div class="card clist"><div class="chint" id="c-hint" hidden></div><table class="checklist"><tbody id="c-rows"></tbody></table>
  <p class="loading" id="c-more" hidden>続きを読み込み中…</p></div>`;
        // 種類を切り替えるとき、今の種類の探す文字・絞り込み・見ていた位置を覚えておき、戻ってきたら元に戻す
        const pick = (k) => {
            mem[view.tab] = snap();
            // 探す文字と絞り込みはどの種類でも共通。位置は、探す文字と絞り込みが前と同じときだけ戻す
            const old = mem[k];
            const m = old && old.k === memKey() ? old : { shown: PAGE, y: null };
            const y0 = scrollY;
            shown = m.shown || PAGE; view.tab = k; saveView(); renderShell();
            // PC: 前に見ていた位置があればそこへ戻す。メニューが止まっているときは止まったままの範囲で動かし、
            // 初めて開く種類はメニューが止まる前ならページを動かさない（押したボタンの位置をなるべく変えない）
            if (WIDE.matches) { const t = sideStuckY(); jump(m.y == null ? (y0 < t ? y0 : t) : y0 < t ? m.y : Math.max(t, m.y)); }
            else if (m.y == null) toList();
            else jump(Math.max(0, root.querySelector('.clist').getBoundingClientRect().top + scrollY + m.y));
        };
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
            b.parentNode.classList.toggle('on', view.show !== 'all');
            shown = PAGE; renderRows(); toList();
        }));
        root.querySelectorAll('[data-v]').forEach((el) => {
            const k = el.dataset.v;
            el.addEventListener(k === 'q' ? 'input' : 'change', () => {
                view[k] = el.value; if (k !== 'q') el.classList.toggle('on', el.value !== 'all');
                shown = PAGE; saveView();
                // 手に入れ方を変えたら、並べ順・材料の欄を出し入れし、選択肢を作り直す
                if (k === 'cat' && (canSort() || root.querySelector('[data-sort]'))) renderShell(); else renderRows();
                toList();
            });
        });
        // スマホ: 絞り込みの欄は「絞り込み」ボタンで開け閉めする
        root.querySelector('.cfilt').addEventListener('click', (e) => {
            filtOpen = !filtOpen; e.currentTarget.setAttribute('aria-expanded', filtOpen);
            root.querySelector('.cbar').classList.toggle('open', filtOpen);
        });
        const ug = root.querySelector('[data-ug]');
        if (ug) ug.addEventListener('change', () => { view.ug = ug.value; view.use = 'all'; shown = PAGE; renderShell(); toList(); const u = root.querySelector('[data-v="use"]'); if (u) u.focus({ preventScroll: true }); });
        const so = root.querySelector('[data-sort]');
        if (so) so.addEventListener('change', () => { view.sort = so.value; shown = PAGE; saveView(); renderRows(); toList(); });
        goTab = pick;
        // ピンの一覧: 表示中の品にまとめて印を付ける・持っている品のピンを外す
        root.querySelectorAll('[data-pb]').forEach((b) => b.addEventListener('click', () => {
            if (b.dataset.pb === 'check') {
                const its = entries.map((i) => cur()[i]).filter((it) => !hasAll(it));
                if (!its.length) { alert('表示中の品は、もう全部チェックが付いています。'); return; }
                if (!confirm(`表示中の${its.length}種類にまとめてチェックを付けます。色違いのある品は全色に付きます。よろしいですか？`)) return;
                its.forEach((it) => { mainMarks(it).forEach((m) => setMark(m, true)); if (it.unk) setMark(it.unk, false); });
            } else {
                const its = pinned().filter(hasAll);
                if (!its.length) { alert('全部そろったピンの品はありません。'); return; }
                if (!confirm(`全部そろった${its.length}種類のピンを外します。よろしいですか？`)) return;
                its.forEach((it) => setMark(it.pin, false));
            }
            saveOwned(); renderRows();
        }));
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
            mainMarks(it).forEach((m) => setMark(m, cb.checked));
            if (cb.checked && it.unk) setMark(it.unk, false); // 全色そろったら色不明の印は要らない
            after(cb.closest('tr'), it);
        });
        // 色のボタン: その色だけ付ける・外す
        rowsEl.addEventListener('click', (e) => {
            const b = e.target.closest('button[data-m], button[data-u], button[data-pin]');
            if (!b) return;
            const tr = b.closest('tr');
            const it = cur()[tr.querySelector('input').dataset.i];
            // ピン・色不明: その印だけ付ける・外す（ピンの一覧で外しても、出し直すまで行は残す）
            if (!('m' in b.dataset)) {
                const m = 'pin' in b.dataset ? it.pin : it.unk;
                setMark(m, !owned.has(m));
                after(tr, it);
                return;
            }
            const j = +b.dataset.m, on = !owned.has(it.marks[j]);
            setMark(it.marks[j], on);
            // 生き物: 寄贈するとつかまえた印も付き、つかまえた印を外すと寄贈の印も外れる（図鑑と同じ）
            if (it.crit && j === 1 && on) setMark(it.marks[0], true);
            if (it.crit && j === 0 && !on) setMark(it.marks[1], false);
            if (on && it.unk) setMark(it.unk, false); // 色がわかったら色不明の印を外す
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
        root.dataset.grp = G.key;
        placeFold();
        const side = root.querySelector('.cside'), sub = root.querySelector('.listsub');
        if (side) side.scrollTop = keep.top;
        if (sub) {
            if (keep.grp === G.key) sub.scrollLeft = keep.left;
            const on = sub.querySelector('[aria-pressed="true"]');
            if (on && (on.offsetLeft < sub.scrollLeft || on.offsetLeft + on.offsetWidth > sub.scrollLeft + sub.clientWidth)) sub.scrollLeft = on.offsetLeft - 8;
        }
    }
    // ページは滑らかにスクロールする設定（style.css）なので、切り替えでは一度に動かす
    const jump = (y) => window.scrollTo({ top: y, behavior: 'instant' });
    addEventListener('resize', () => root.style.setProperty('--stick', `${stickTop()}px`));
    // 絞り込みを変えたとき、一覧がもう上に流れていたら、一覧の先頭が見えるところまで戻す
    function toList() {
        const bar = root.querySelector('#c-bar-wrap'), list = root.querySelector('.clist');
        const top = list.getBoundingClientRect().top - (WIDE.matches ? 0 : bar.offsetHeight) - stickTop() - 8;
        if (top >= 0) return;
        if (!WIDE.matches) jump(scrollY + top);
        else { const t = sideStuckY(); if (scrollY > t) jump(t); }
    }
    // PC: 左のメニューが画面に止まり始めるページの位置
    const sideStuckY = () => root.getBoundingClientRect().top + scrollY + parseFloat(getComputedStyle(root.querySelector('.cside')).marginTop) - parseFloat(getComputedStyle(root.querySelector('.cside')).top);
    const WIDE = matchMedia('(min-width: 1100px)'); // PC の画面: 左にメニュー、右に一覧2列（style.css と同じ幅）
    // 同期・書き出し・このリストについて: PC は左のメニューの下、スマホは一覧の上。検索窓は PC だけ一覧の上
    // PC はメニューを最初から止まった位置に置き、ページを動かしてもメニューが動かないようにする
    const fold = document.querySelector('.cfold');
    function placeFold() {
        const side = root.querySelector('.cside');
        if (!fold || !side) return;
        if (WIDE.matches) side.appendChild(fold); else root.before(fold);
        // PC は検索窓を右の一覧の上に置き、左の欄を動かさずに探せるようにする
        const sb = root.querySelector('.sbox'), list = root.querySelector('.clist'), seg = root.querySelector('.cbar .controls .seg');
        if (sb && list && seg) { if (WIDE.matches) list.prepend(sb); else root.querySelector('.cfilt').after(sb); }
        side.style.top = side.style.maxHeight = '';
        if (WIDE.matches) {
            const top = root.getBoundingClientRect().top + scrollY + parseFloat(getComputedStyle(side).marginTop);
            side.style.top = `${top}px`; side.style.maxHeight = `calc(100vh - ${top + 10}px)`;
        }
    }
    WIDE.addEventListener('change', placeFold);
    const stickTop = () => { const t = document.querySelector('.tabs'); return t ? t.offsetHeight : 0; };
    function renderProgress() {
        const T = TABS[view.tab], all = cur();
        const n = all.filter(hasAll).length;
        let t = [`${n.toLocaleString()} / ${all.length.toLocaleString()}種類`];
        const marks = all.reduce((a, it) => a + it.marks.length, 0);
        let pct = all.length ? n / all.length : 0;
        if (T.group.pin || T.group.every) t = [`全部そろった ${n.toLocaleString()} / ${all.length.toLocaleString()}種類`]; // いろいろな分類が混ざるので、種類の数だけ
        else if (all.some((it) => it.crit)) {
            const n0 = all.filter((it) => owned.has(it.marks[0])).length;
            t = [`寄贈 ${n.toLocaleString()} / ${all.length.toLocaleString()}種類`, `つかまえた ${n0.toLocaleString()} / ${all.length.toLocaleString()}種類`];
            const md = all.filter((it) => it.marks[2]);
            if (md.length) t.push(`模型 ${md.filter((it) => owned.has(it.marks[2])).length} / ${md.length}`);
        } else if (marks > all.length) {
            const m = all.reduce((a, it) => a + ownN(it), 0);
            const fake = all.some((it) => it.fake), vary = all.some((it) => it.vars.length && !it.fake);
            const what = vary && fake ? '色違い・偽物' : fake ? '偽物' : '色違い';
            t = [`${vary ? '全色' : 'すべて'}そろった ${n.toLocaleString()} / ${all.length.toLocaleString()}種類`, `${what}を含めて ${m.toLocaleString()} / ${marks.toLocaleString()}`];
            pct = m / marks;
        }
        const nu = all.filter(hasUnk).length;
        if (nu) t.push(`色不明 ${nu.toLocaleString()}`);
        root.querySelector('#c-bar').style.width = `${pct * 100}%`;
        renderGroups();
        // 区切りの「・」以外では折り返さない
        root.querySelector('#c-prog').innerHTML = `<span class="nw">${T.group.tabs.length > 1 ? `${T.group.label}・${T.label}` : T.label}:</span> ${t.map((x) => `<span class="nw">${x}</span>`).join('・')}`;
    }
    const CHECK = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>';
    function updateRow(tr, it) {
        const n = ownN(it), mn = mainMarks(it).filter((m) => owned.has(m)).length, all = mn === mainMarks(it).length;
        const unk = hasUnk(it);
        const cb = tr.querySelector('input');
        cb.checked = all; cb.indeterminate = (mn > 0 || unk) && !all;
        tr.classList.toggle('own', all);
        tr.querySelectorAll('button[data-m]').forEach((b) => b.setAttribute('aria-pressed', owned.has(it.marks[b.dataset.m])));
        const ub = tr.querySelector('button[data-u]');
        if (ub) ub.setAttribute('aria-pressed', unk);
        tr.querySelector('button[data-pin]').setAttribute('aria-pressed', owned.has(it.pin));
        const vc = tr.querySelector('.vcount');
        if (vc) vc.textContent = `${n}/${it.marks.length}${it.fake || it.crit ? '' : '色'}${unk ? '・色不明' : ''}`;
    }
    // 色違いのボタンの前の丸: カタログの色（2つ）を左右に塗る（色が無ければ透明の丸）。印を付けると上にチェックを重ねる
    const swatch = (c) => (c ? `<span class="sw" aria-hidden="true">${[...c.padEnd(2, c[0])].map((k) => `<i class="c-${k}"></i>`).join('')}${CHECK}</span>` : `<span class="sw none" aria-hidden="true">${CHECK}</span>`);
    function rowHtml(i) {
        const T = TABS[view.tab], it = cur()[i];
        const vars = it.vars.length ? `<div class="vars" role="group" aria-label="${esc(it.name)}の${it.fake ? '本物・偽物' : it.crit ? '印' : '色'}">${it.vars.map((v, j) =>
            `<button type="button" data-m="${j}" aria-pressed="false">${swatch(it.cols[j])}${esc(v)}</button>`).join('')}${it.unk
            ? `<button type="button" class="unk" data-u aria-pressed="false" title="何色かわからないけれど持っている。数には入れず、あとでカタログで確かめる目印"><span class="sw q" aria-hidden="true"><b>?</b>${CHECK}</span>色不明</button>` : ''}</div>` : '';
        // 「すべて」では、どの分類の品か（複数あれば全部）を、「ぜんぶ」では、どのタブの品かも出す
        const kind = T.group.every ? (it.srcs || []).map((x) => `<span class="tag kd">${esc(x)}</span>`).join('') : T.all ? `<span class="tag kd">${esc(it.sub[T.group.key])}</span>` : T.group.pin ? `<span class="tag kd">${esc(it.src)}</span>` : '';
        // 手に入れ方が複数ある品は、全部をタグにする
        const tag = (T.cats.length > 1 || T.group.pin ? it.cats.map((c, j) => `<span class="tag cat-${c}">${esc(it.catLabels[j])}</span>`).join('') : '') +
            it.sty.map((c) => `<span class="tag sty sty-${TAGS.sty.indexOf(c)}">${esc(c)}</span>`).join('') +
            it.thm.map((c) => `<span class="tag thm">${esc(c)}</span>`).join('');
        return `<tr><td class="ck"><input type="checkbox" data-i="${i}" aria-label="${esc(it.name)}${it.crit ? 'をつかまえて寄贈した' : `を${it.vars.length ? (it.fake ? '本物・偽物とも' : '全色') : ''}持っている`}"></td>` +
            `<td class="name"><div class="nm">${it.no ? `<span class="no">${it.no}番</span>` : ''}${esc(it.name)}${kind}${tag}${it.vars.length ? '<span class="vcount"></span>' : ''}</div><small>${esc(it.note)}</small>${it.cook ? cookLine(it.cook) : ''}${vars}</td>` +
            `<td class="pn"><button type="button" class="pinb" data-pin aria-pressed="false" aria-label="${esc(it.name)}をピンする" title="ピンの一覧に集める"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PIN_PATH}</svg></button></td></tr>`;
    }
    // 条件に合う行を名前の順に並べ、先頭から shown 件まで出す。続きは下までスクロールしたときに出す
    // 検索用に、全角英数を半角に、大文字を小文字に、カタカナをひらがなにそろえる
    const searchKey = (s) => s.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
    const FOLDED = new WeakMap();
    const folded = (it) => { let f = FOLDED.get(it); if (!f) FOLDED.set(it, f = [it.name, ...it.vars].map(searchKey)); return f; };
    // 絞り込みの値は種類をまたいで覚えておき、その種類に無い値のときは「すべて」として扱う
    const fOf = (k, t = TABS[view.tab]) => (view[k] !== 'all' && (k === 'cat' ? t.cats : t.tags[k]).includes(view[k]) ? view[k] : 'all');
    const fOk = (it, t) => { const c = fOf('cat', t), y = fOf('sty', t), h = fOf('thm', t);
        return (c === 'all' || it.catLabels.includes(c)) && (y === 'all' || it.sty.includes(y)) && (h === 'all' || it.thm.includes(h)); };
    const showOk = (it) => view.show === 'all' || (view.show === 'unk' ? hasUnk(it) : (view.show === 'yes') === hasAll(it));
    const qOk = (it, q) => !q || folded(it).some((v) => v.includes(q));
    // 探す文字に合う品がある、ほかの一覧（「ぜんぶ」がある分類は「ぜんぶ」へ案内する）
    function elsewhere(q) {
        const T = TABS[view.tab], here = entries.length, out = [];
        GROUPS.forEach((g) => {
            if (g.pin || g.every || T.group.every) return;
            const same = g === T.group;
            if (same && T.all) return;
            const targets = g.all ? [g.tabs[0]] : g.tabs.filter((t) => t !== T);
            targets.forEach((t) => {
                const n = ITEMS[t.key].filter((it) => fOk(it, t) && showOk(it) && qOk(it, q)).length;
                if (n && !(same && n <= here)) out.push({ t, n, same });
            });
        });
        return out.sort((a, b) => b.same - a.same);
    }
    // 並べ順・材料の欄は、DIYレシピ・さくの一覧と、手に入れ方を「料理」「DIY」に絞っているときだけ出す
    const canSort = () => TABS[view.tab].group.key === 'recipe' || view.tab === 'fence' || ['料理', 'DIY'].includes(fOf('cat'));
    // 「集めやすさ」「使う材料」の選択肢は、今の一覧にある品から作る（使う品の多い材料から。ベルは除く）
    // 「使う材料」の選択肢をまとめる種類（上から順に当てはめ、どれにも当たらなければ家具・道具）
    const USE_GROUPS = [
        ['木材・石・鉱石', /もくざい|^いし$|こうせき$|^ねんど$|^バンブー$|^きのえだ$|^ざっそう$|^ハチのす$/],
        ['ほしのかけら', /ほしのかけら$|ざのかけら$/],
        ['フルーツ・野菜', /^(リンゴ|ナシ|オレンジ|モモ|さくらんぼ|ヤシのみ|たけのこ|トマト|ニンジン|ジャガイモ|コムギ|サトウキビ|カブ)$|カボチャ$|^(こむぎこ|さとう|ぜんりゅうふん|こくとう|トマトピューレ)$/],
        ['花', /(コスモス|キク|バラ|チューリップ|アネモネ|ヒヤシンス|パンジー|ユリ)$/],
        ['キノコ', /キノコ$/],
        ['海・川・離島', /(ガイ|サンドダラー|サンゴ|しんじゅ|アサリ|ワカメ|ヒカリゴケ)$|^(コイ|イカ|アジ|アンチョビ|イシダイ|カジキ|カレイ|サケ|クルマエビ|ホタテ|アマエビ|スズキ|タイ|ヒラメ|ツル)$/],
        ['季節・イベント', /たまご$|オーナメント$|^(どんぐり|もみじのはっぱ|はるのわかたけ|さくらのはなびら|まつぼっくり|なつのかいがら|アメ)$|^ゆきの|はね$/],
        ['釣れるゴミ', /^(あきカン|ながぐつ|タイヤ)$/],
    ];
    const useGroup = (k) => (USE_GROUPS.find(([, r]) => r.test(k)) || ['家具・道具'])[0];
    const craftOpts = () => {
        const lv = new Set(), n = new Map();
        cur().forEach((it) => { if (it.cook && fOk(it, TABS[view.tab])) { lv.add(it.cook.lv); it.cook.use.forEach((_, k) => { if (!/ベル$/.test(k)) n.set(k, (n.get(k) || 0) + 1); }); } });
        return { lv: MAT.map((_, j) => j).filter((j) => lv.has(j)), uses: [...n].sort((a, b) => b[1] - a[1] || coll.compare(a[0], b[0])).map(([k]) => k) };
    };
    const sortOn = () => view.sort === 'profit' && canSort();
    const matOk = (it) => !canSort() || ((view.mat === 'all' || (it.cook && it.cook.lv === +view.mat)) && (view.use !== 'all' ? it.cook && it.cook.use.has(view.use) : view.ug === 'all' || (it.cook && [...it.cook.use.keys()].some((k) => useGroup(k) === view.ug))));
    const yen = (n) => `${n.toLocaleString()}ベル`;
    const cookLine = (c) => `<small class="cook"><span class="tag mat mat-${c.lv}">${MAT[c.lv]}</span>材料: ${esc(c.mats)}${c.raw ? `　元の材料: ${esc(c.raw)}` : ''}　売値 ${c.sell == null ? '不明' : yen(c.sell)}　もうけ <b class="${c.prof == null ? '' : c.prof >= 0 ? 'up' : 'dn'}">${c.prof == null ? (c.sell == null ? '不明' : 'カブの値段しだい') : (c.prof >= 0 ? '+' : '−') + yen(Math.abs(c.prof))}</b></small>`;
    function renderHint(q) {
        const el = root.querySelector('#c-hint');
        const T = TABS[view.tab];
        const list = q && !T.group.pin ? elsewhere(q) : [];
        el.hidden = !list.length;
        el.classList.toggle('row', entries.length > 0);
        if (!list.length) { el.innerHTML = ''; return; }
        const name = (x) => (x.t.all ? `${x.t.group.label}の${x.t.label}` : x.t.group.tabs.length > 1 ? `${x.t.group.label}・${x.t.label}` : x.t.label);
        el.innerHTML = `<p>${entries.length ? 'ほかの一覧にもあります' : 'ほかの一覧で見つかりました'}</p><div class="chips">${list.map((x) =>
            `<button type="button" data-go="${x.t.key}">${esc(name(x))}<small>${x.n.toLocaleString()}</small></button>`).join('')}</div>`;
    }
    // 「絞り込み」ボタンに、使っている絞り込みの数を出す
    function renderFiltN() {
        const n = [...['cat', 'sty', 'thm'].map((k) => fOf(k) !== 'all'), canSort() && view.mat !== 'all', canSort() && view.ug !== 'all', sortOn() && view.sort !== 'game'].filter(Boolean).length;
        const b = root.querySelector('.cfilt');
        if (!b) return;
        b.classList.toggle('on', n > 0);
        b.querySelector('#c-fn').textContent = n ? String(n) : '';
    }
    function renderRows() {
        renderFiltN();
        const q = searchKey(view.q.trim());
        if (TABS[view.tab].group.pin) refreshPin();
        entries = [];
        cur().forEach((it, i) => {
            if (fOk(it, TABS[view.tab]) && showOk(it) && qOk(it, q) && matOk(it)) entries.push(i);
        });
        // もうけの多い順: 料理・DIY の品を先に、もうけの分からない品（カブなど）・材料の分からない品は後ろに元の順で
        // 使う材料を選んだときは、その材料を多く使う順（同じ数なら、並べ順の欄に合わせる）
        const useOn = canSort() && view.use !== 'all';
        if (sortOn() || useOn) {
            const pv = (i) => { const c = cur()[i].cook; return !c ? -Infinity : c.prof == null ? -1e9 : c.prof; };
            const uv = (i) => (useOn ? cur()[i].cook.use.get(view.use) : 0);
            entries.sort((a, b) => uv(b) - uv(a) || (sortOn() ? pv(b) - pv(a) : 0) || a - b);
        }
        renderHint(q);
        root.querySelector('#c-count').textContent = `${entries.length.toLocaleString()}種類`;
        const tbody = root.querySelector('#c-rows');
        rendered = 0;
        const none = TABS[view.tab].group.pin && !cur().length ? 'ピンした品はありません。ほかの分類の一覧で、行の右のピンのボタンを押すと、ここに集まります。' : 'この条件に合うものはありません。';
        const filtered = view.show !== 'all' || ['cat', 'sty', 'thm'].some((k) => fOf(k) !== 'all') || (canSort() && (view.mat !== 'all' || view.use !== 'all' || view.ug !== 'all'));
        const clear = filtered && cur().length ? `<button type="button" class="eclr" data-clear>絞り込みを解除する</button>` : '';
        tbody.innerHTML = entries.length ? '' : `<tr><td colspan="3" class="empty">${none}${clear}</td></tr>`;
        root.querySelector('#c-more').hidden = true;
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

    const sync = window.ACGMarks.createSync({ allNames: ALL_NAMES, migrate, onChange: () => renderRows() });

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
            if (!confirm(`${names.length}件の印を読み込みます。新しく付くのは${add}件です。今の印は消さずに足します。よろしいですか？`)) return;
            names.filter((n) => !owned.has(n)).forEach((n) => { owned.add(n); sync.push(n, true); });
            saveOwned();
            renderRows();
            say(`読み込みました。新しく${add}件の印を付けました。`);
        });
    }

    // ほかのページから戻ったときは、前に見ていた位置へ戻す
    const back = mem[view.tab];
    // 同じ間に開き直したとき（ほかのページから戻ったとき）は、探す文字と絞り込みも戻す
    view.q = mem._q || '';
    Object.assign(view, mem._f || {});
    if (back && back.k === memKey()) shown = back.shown || PAGE;
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    renderShell();
    if (back && back.k === memKey() && back.y != null) jump(WIDE.matches ? back.y : Math.max(0, root.querySelector('.clist').getBoundingClientRect().top + scrollY + back.y));
    sync.init();
    migrated.forEach((n) => sync.push(n, true));
})();
