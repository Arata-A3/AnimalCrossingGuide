// 今日のページ: 毎日やること・今月のイベントと、下の「読みもの」（一年の流れ・項目の切り替え）。今いる生き物は lists.js が作る。
function main() {
    // おすすめ度の星（data-n の数だけ色を付ける）
    const STAR = '<path fill="currentColor" d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"/>';
    document.querySelectorAll('.stars[data-n]').forEach((el) => {
        const n = Number(el.dataset.n);
        el.setAttribute('role', 'img');
        el.setAttribute('aria-label', `おすすめ度 5段階中 ${n}`);
        el.innerHTML = [1, 2, 3, 4, 5].map((i) => `<svg class="icon ${i <= n ? 'on' : 'off'}" viewBox="0 0 24 24" aria-hidden="true">${STAR}</svg>`).join('');
    });

    initSections();
    initToday();

    const root = document.getElementById('year');
    if (!root || !window.ACG_DATA) return;
    const now = new Date(Date.now() - 5 * 3600e3).getMonth() + 1; // ゲームの月（朝5時に変わる）
    const S = window.ACG_DATA.MONTH_SUMMARY;
    root.innerHTML = Object.keys(S).map((m) =>
        `<a href="months.html#m${m}"${+m === now ? ' class="now"' : ''}><span class="mn">${m}月</span><span>${S[m]}</span></a>`).join('');
}

// 読みものの項目ごとのアイコンと色相（もくじのボタンと見出しに付ける）
const SEC_ICON = {
    rules: [140, '<path d="M4 22V4M4 4h13l-2 4 2 4H4"/>'],
    daily: [40, '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'],
    'year-h': [25, '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>'],
    money: [48, '<circle cx="12" cy="12" r="8.5"/><path d="M14.5 9.5c-.5-1-1.5-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2s1 1.6 2.5 2 2.5.8 2.5 2-1 2-2.5 2c-1 0-2-.5-2.5-1.5M12 6.5V8M12 16v1.5"/>'],
    tricks: [285, '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z"/><path d="M19 16v4M17 18h4"/>'],
    faq: [195, '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.4M12 16.8v.2"/>'],
    words: [215, '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3Z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>'],
    sources: [60, '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5v.2"/>'],
};
const svgIcon = (p) => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;

// 読みものの項目を切り替えにする: 見出し（h2）ごとにまとめ、もくじで押した項目だけを開く（同じ項目をもう一度押すと閉じる）。
// ページ内のリンク（用語の説明など）を押したときは、その飛び先がある項目を開いてから移動する。
function initSections() {
    const main = document.querySelector('main');
    const toc = document.querySelector('.toc');
    if (!main || !toc) return;
    const secs = [];
    let cur = null;
    [...main.children].forEach((el) => {
        if (el.tagName === 'H2') {
            cur = document.createElement('section');
            cur.className = 'gsec';
            cur.dataset.id = el.id;
            main.insertBefore(cur, el);
            secs.push(cur);
        }
        if (cur) cur.appendChild(el);
    });
    if (!secs.length) return;
    // 続けて並んだ小技・疑問のカードを1つの箱にまとめ、広い画面では何列かに並べる
    secs.forEach((sec) => {
        let box = null;
        [...sec.children].forEach((el) => {
            if (el.matches('.card.trick, .card.qa')) {
                if (!box) { box = document.createElement('div'); box.className = 'cardgrid'; sec.insertBefore(box, el); }
                box.appendChild(el);
            } else box = null;
        });
    });
    const links = [...toc.querySelectorAll('a[href^="#"]')];
    links.forEach((a) => {
        const ic = SEC_ICON[a.getAttribute('href').slice(1)];
        if (!ic) return;
        a.style.setProperty('--h', ic[0]);
        a.insertAdjacentHTML('afterbegin', svgIcon(ic[1]));
    });
    secs.forEach((sec) => {
        const ic = SEC_ICON[sec.dataset.id], h2 = sec.firstElementChild;
        if (!ic) return;
        h2.style.setProperty('--h', ic[0]);
        h2.insertAdjacentHTML('afterbegin', svgIcon(ic[1]));
    });

    // sec が null のときは全部閉じる
    function show(sec) {
        secs.forEach((s) => { s.hidden = s !== sec; });
        links.forEach((a) => a.setAttribute('aria-current', sec && a.getAttribute('href') === '#' + sec.dataset.id ? 'true' : 'false'));
    }
    // もくじのボタン: 開いている項目をもう一度押すと閉じる
    toc.addEventListener('click', (e) => {
        const a = e.target.closest('a[aria-current="true"]');
        if (!a) return;
        e.preventDefault();
        e.stopPropagation();
        show(null);
        history.pushState(null, '', location.pathname + location.search);
    });
    // 飛び先の id から、表示する項目と移動先の要素を決める
    function go(id, push) {
        const target = id && document.getElementById(id);
        const sec = target && target.closest('.gsec');
        if (!sec) return false;
        show(sec);
        if (push) history.pushState(null, '', '#' + id);
        // 項目の見出しに飛ぶときは、もくじが見える位置まで戻す
        const to = target === sec.firstElementChild ? toc : target;
        to.scrollIntoView({ block: 'start' });
        return true;
    }
    document.addEventListener('click', (e) => {
        const a = e.target.closest('a[href^="#"]');
        if (!a || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
        if (go(decodeURIComponent(a.getAttribute('href').slice(1)), true)) e.preventDefault();
    });
    window.addEventListener('popstate', () => { if (!go(decodeURIComponent(location.hash.slice(1)), false)) show(null); });
    if (!go(decodeURIComponent(location.hash.slice(1)), false)) show(null);
}

// ---- 今日 ----
// 毎日やることの印は日ごとに付け直す。ゲームの1日は朝5時に変わるので、5時より前は前の日として扱う。
const DAILY_KEY = 'animalCrossingGuide.daily'; // v2.36 の保存（この端末だけ）
// g: まとまり。day: 出す曜日（0=日曜。無いときは毎日）。untilNoon: その日の朝5時から昼までだけ出す
// 島を回る順に近い分け方（同じ道具・同じ場所でまとめてできるもの）
const DAILY_GROUPS = { season: '今の時期だけ', ground: '岩と地面', tree: '木と花', beach: '浜と海', town: 'お店・住民・スマホ', away: '島の外' };
const DAILY = [
    { g: 'ground', id: 'rock', t: '岩をたたく', s: 'ベルと素材', p: '<path d="M3 19l3.5-9 5-4.5 6 2.5L21 19Z"/><path d="M12 11v5M9.5 13.5h5"/>' },
    { g: 'ground', id: 'glow', t: '光る地面', s: '金のなる木', p: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>' },
    { g: 'ground', id: 'fossil', t: '化石', s: '1日4つ・掘り残すと6つまでたまる', p: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"/>' },
    { g: 'tree', id: 'tree', t: '木をゆする', s: '家具2つ', p: '<circle cx="12" cy="9" r="6"/><path d="M12 15v6M9 21h6M3 6l1.5 1M21 6l-1.5 1"/>' },
    { g: 'tree', id: 'wood', t: '木を切る', s: '木材3つ', p: '<path d="M14 4 20 10M4 20l10-10M14 4l-4 4 6 6 4-4"/>' },
    { g: 'tree', id: 'water', t: '花に水', s: '交配', p: '<path d="M4 11h11l3-3M15 11v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6M20 6l1-1M19 10l2 1"/>' },
    { g: 'beach', id: 'bottle', t: 'メッセージボトル', s: 'DIYレシピ', p: '<path d="M10 3h4v4l2 3v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10l2-3Z"/><path d="M8 13h8"/>' },
    { g: 'beach', id: 'shell', t: 'ホタテ', s: 'ラコスケにレシピとしんじゅ', p: '<path d="M12 20c-5 0-8-3-8-7 0-5 4-9 8-9s8 4 8 9c0 4-3 7-8 7Z"/><path d="M12 4v16M8 6l2 14M16 6l-2 14"/>' },
    { g: 'town', id: 'villager', t: '住民と話す', s: '頼みごと', p: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>' },
    { g: 'town', id: 'visitor', t: '訪問者', s: '平日は1人・土曜の夜はとたけけ', day: [1, 2, 3, 4, 5, 6], p: '<circle cx="12" cy="7" r="3.5"/><path d="M5 21c0-4 3-6.5 7-6.5s7 2.5 7 6.5M4 4l2 2M20 4l-2 2"/>' },
    { g: 'town', id: 'nightvisitor', t: '夜の訪問者', s: 'ゆうたろう・流れ星の夜はフーコ', p: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/><path d="M17 3v3M15.5 4.5h3"/>' },
    { g: 'town', id: 'kabu', t: 'カブを買う', s: '昼までウリ', day: [0], untilNoon: true, p: '<path d="M12 9c-4 0-7 2.8-7 6.2S8.2 21 12 21s7-2.4 7-5.8S16 9 12 9Z"/><path d="M12 9V5M12 6.5C11 4 8.5 3.5 7 4.5c1 2 3 2.2 5 2ZM12 6.5C13 4 15.5 3.5 17 4.5c-1 2-3 2.2-5 2Z"/>' },
    { g: 'town', id: 'nook', t: 'タヌキ商店', s: '商品確認・高額買取品・カブ値', p: '<path d="M4 9h16l-1.5 11h-13Z"/><path d="M8 9V7a4 4 0 0 1 8 0v2M10 14h4"/>' },
    { g: 'town', id: 'able', t: 'エイブルシスターズ', s: '商品確認', p: '<path d="M9 4 4 7l2 4 2-1v10h8V10l2 1 2-4-5-3a3 3 0 0 1-6 0Z"/>' },
    { g: 'town', id: 'login', t: 'タヌポート', s: 'ログインでマイル', p: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7h6M9 11h6M10 17h4"/>' },
    { g: 'town', id: 'milesplus', t: 'マイレージ+', s: '5つまで2倍', p: '<path d="M12 3v18M3 12h18"/><circle cx="12" cy="12" r="8.5"/>' },
    { g: 'away', id: 'kapp', t: 'パニーの島', s: 'つねきちの美術品', p: '<path d="M3 15h18l-2.5 5h-13Z"/><path d="M12 15V4l6 8h-6"/><path d="M2 21c2 0 2-1 4-1s2 1 4 1 2-1 4-1 2 1 4 1 2-1 4-1"/>' },
    { g: 'away', id: 'hhp', t: 'ハピパラのボトル', s: 'DIYレシピ', p: '<path d="M10 3h4v4l2 3v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10l2-3Z"/><path d="M8 13h8"/>' },
    { g: 'away', id: 'hhpshop', t: 'ハピパラのお店', s: '商品確認', p: '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>' },
    { g: 'away', id: 'hhpschool', t: 'ハピパラの学校', s: '低木のなえ', p: '<circle cx="12" cy="11" r="6"/><path d="M12 17v4M8 21h8"/>' },
    { g: 'away', id: 'hhpfood', t: 'ハピパラのレストラン', s: 'DIYレシピ', p: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 21V3c-2.5 1-3.5 4-3.5 8H17"/>' },
];
// 季節のイベントで、1日ごとに出直すもの（時期中いくらでも取れる素材は入れない）。n・sh: 北半球・南半球で出る期間（「月/日-月/日」。年をまたいでもよい）。year: その年だけ出す
DAILY.unshift(
    { g: 'season', id: 'snowboy', t: '雪だるま', s: '1日1体', n: '12/11-2/24', sh: '6/11-8/24', p: '<circle cx="12" cy="16" r="5"/><circle cx="12" cy="7" r="3.5"/>' },
    { g: 'season', id: 'mushroom', t: 'キノコ', s: '1日5個', n: '11/1-11/30', sh: '5/1-5/31', p: '<path d="M3 12a9 7 0 0 1 18 0Z"/><path d="M9.5 12v6a2.5 2.5 0 0 0 5 0v-6"/>' },
    { g: 'season', id: 'bamboo', t: 'はるのわかたけ', s: '竹をたたく', n: '2/25-5/31', sh: '8/25-11/30', p: '<path d="M12 21V8M12 8c-1-2-1-4 0-5 1 1 1 3 0 5ZM12 13c-3 0-5-1.5-6-3.5 2.5-.5 5 .5 6 3.5ZM12 13c3 0 5-1.5 6-3.5-2.5-.5-5 .5-6 3.5Z"/>' },
);
// 季節の項目を、今日（ゲームの1日）に出すかどうか
function inSeason(x, day) {
    const r = window.ACG_DATA && window.ACG_DATA.SOUTH ? x.sh : x.n;
    if (!r) return true;
    if (x.year && x.year !== day.y) return false;
    const [a, b] = r.split('-').map((t) => { const [m, d] = t.split('/'); return m * 100 + +d; });
    const k = day.m * 100 + day.d;
    return a <= b ? a <= k && k <= b : k >= a || k <= b;
}
const WEEK = '日月火水木金土';
const CHECK_PATH = '<path d="M5 12l5 5 9-10"/>';
const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

function initToday() {
    const dailyEl = document.getElementById('t-daily');
    if (!dailyEl) return;
    const evEl = document.getElementById('t-events');

    // ゲームの日付（朝5時に変わる）。上の日付・イベント・毎日やることはこれでそろえる
    const gameDate = () => new Date(Date.now() - 5 * 3600e3);
    function gameDay() {
        const d = gameDate();
        return { key: `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, wd: d.getDay(), y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() };
    }
    // 印は図鑑・チェックと同じ保存先（marks.js）に「毎日 日付 項目」の名前で置き、同期でほかの端末とそろえる
    const M = window.ACGMarks;
    const P = M.DAILY_PREFIX;
    const markName = (key, id) => `${P}${key} ${id}`;
    const push = (n, on) => { if (M.sync) M.sync.push(n, on); };
    // v2.36 の、この端末だけの保存から移す
    try {
        const v = JSON.parse(localStorage.getItem(DAILY_KEY) || 'null');
        if (v && v.day === gameDay().key) v.done.forEach((id) => { const n = markName(v.day, id); if (!M.owned.has(n)) { M.owned.add(n); push(n, true); } });
        localStorage.removeItem(DAILY_KEY);
        M.saveOwned();
    } catch (_) {}
    // 前の日までの印を外す（保存先に残り続けないように）
    function dropOld(key) {
        let changed = false;
        [...M.owned].forEach((n) => { if (n.startsWith(P) && !n.startsWith(markName(key, ''))) { M.owned.delete(n); push(n, false); changed = true; } });
        if (changed) M.saveOwned();
    }
    function readDone(key) {
        dropOld(key);
        return new Set(DAILY.map((x) => x.id).filter((id) => M.owned.has(markName(key, id))));
    }

    function renderHead() {
        const d = gameDate();
        document.getElementById('t-date').textContent = `${d.getMonth() + 1}月${d.getDate()}日 ${WEEK[d.getDay()]}曜日`;
    }

    // できた項目は畳んでおき、下のボタンで出し入れする。付けた直後の項目は3秒ゲージを見せてから畳む
    const LEAVE_MS = 3000;
    let showDone = false;
    const leaving = new Map(); // 項目 → 印を付けた時刻
    function renderDaily() {
        const day = gameDay(), done = readDone(day.key), now = Date.now();
        const items = DAILY.filter((x) => (!x.day || x.day.includes(day.wd)) && (!x.untilNoon || (new Date().getHours() >= 5 && new Date().getHours() < 12)) && inSeason(x, day));
        const n = items.filter((x) => done.has(x.id)).length;
        const isLeaving = (id) => !showDone && done.has(id) && leaving.has(id) && now - leaving.get(id) < LEAVE_MS;
        const shown = showDone ? items : items.filter((x) => !done.has(x.id) || isLeaving(x.id));
        const folded = n - shown.filter((x) => done.has(x.id)).length;
        const toggle = (showDone ? n : folded) ? `<button type="button" class="dtog" aria-expanded="${showDone}">${svgIcon(showDone ? '<path d="m6 15 6-6 6 6"/>' : '<path d="m6 9 6 6 6-6"/>')}${showDone ? 'できたものを畳む' : `できたもの ${folded}件を表示`}</button>` : '';
        // 出し直してもゲージが途中から続くように、経過時間だけ動きを先に進める
        const gauge = (id) => isLeaving(id) ? `<span class="gauge" style="animation-delay:-${now - leaving.get(id)}ms"></span>` : '';
        dailyEl.innerHTML = `<h2>${svgIcon(SEC_ICON.daily[1])}毎日やること<small>${n === items.length ? '全部できた' : `${n} / ${items.length}`}</small></h2>
<div class="daily">${Object.keys(DAILY_GROUPS).filter((g) => shown.some((x) => x.g === g)).map((g) => `<p class="dg">${DAILY_GROUPS[g]}</p>` + shown.filter((x) => x.g === g).map((x) => `<div class="di${done.has(x.id) ? ' on' : ''}">${svgIcon(x.p)}<span class="dl">${x.t}<small>${x.s}</small></span><button type="button" class="ck" data-id="${x.id}" role="checkbox" aria-checked="${done.has(x.id)}" aria-label="${x.t}"><i>${svgIcon(CHECK_PATH)}</i></button>${gauge(x.id)}</div>`).join('')).join('')}${toggle}</div>
<a class="more" href="#daily">やり方とコツ</a>`;
    }
    dailyEl.addEventListener('click', (e) => {
        if (e.target.closest('.dtog')) { showDone = !showDone; renderDaily(); return; }
        const b = e.target.closest('button[data-id]');
        if (!b) return;
        const id = b.dataset.id, day = gameDay(), n = markName(day.key, id), on = !M.owned.has(n);
        if (on) M.owned.add(n); else M.owned.delete(n);
        M.saveOwned();
        push(n, on);
        if (on) {
            leaving.set(id, Date.now());
            setTimeout(() => { if (leaving.has(id) && Date.now() - leaving.get(id) >= LEAVE_MS) { leaving.delete(id); renderDaily(); } }, LEAVE_MS);
        } else leaving.delete(id);
        renderDaily();
    });
    document.addEventListener('acg-marks', () => renderDaily());

    function renderEvents() {
        const D = window.ACG_DATA, today = dayStart(gameDate()), m = today.getMonth() + 1;
        const list = D.EVENTS[m].map(([w, t]) => ({ w, t, st: eventStatus(w, today) }));
        const order = (e) => (e.st ? e.st.order : 2);
        list.sort((a, b) => order(a) - order(b) || (a.st && b.st ? a.st.key - b.st.key : 0));
        evEl.innerHTML = `<h2>${svgIcon(SEC_ICON['year-h'][1])}${m}月のイベント</h2>
<div class="point">${D.MONTH_SUMMARY[m]}</div>
<ul class="evs">${list.map((e) => `<li${e.st && e.st.cls === 'past' ? ' class="past"' : ''}><span class="st ${e.st ? e.st.cls : ''}">${e.st ? e.st.label : e.w}</span><span>${e.t}${e.st ? `<small>${e.w}</small>` : ''}</span></li>`).join('')}</ul>
<a class="more" href="months.html#m${m}">${m}月の一覧を見る</a>`;
    }

    renderHead(); renderDaily(); renderEvents();
    // 日付・時が変わったら出し直す（昼までだけ出す項目があるので、時が変わったときも）
    const stamp = () => gameDay().key + ' ' + new Date().getDate() + ' ' + new Date().getHours();
    let last = stamp();
    setInterval(() => {
        const k = stamp();
        if (k !== last && document.visibilityState === 'visible') { last = k; renderHead(); renderDaily(); renderEvents(); }
    }, 30000);
}

// イベントの日付の書き方（「12/24」「12/15〜1/6」「〜2/24」「第2土曜」「毎週日曜」「2027年は2/8」など）から、今日から見た状態を決める。
// 読めない書き方のときは null（日付の文字をそのまま出す）
function eventStatus(w, today) {
    const Y = today.getFullYear(), m = today.getMonth() + 1;
    const DAY = 864e5;
    let s = w;
    const yr = /^(\d{4})年は(.+)$/.exec(s);
    if (yr) { if (+yr[1] !== Y) return null; s = yr[2]; }
    const monthEnd = new Date(Y, m, 0);
    let a = null, b = null;
    const wd = (c) => WEEK.indexOf(c);
    let r;
    if ((r = /^毎週(.)曜$/.exec(s))) {
        const k = wd(r[1]), diff = (k - today.getDay() + 7) % 7;
        a = b = new Date(Y, m - 1, today.getDate() + diff);
        if (a > monthEnd) return { cls: 'past', label: '今月は終わり', order: 3, key: 0 };
    } else if ((r = /^第(\d)(.)曜$/.exec(s))) {
        const first = new Date(Y, m - 1, 1);
        a = b = new Date(Y, m - 1, 1 + (wd(r[2]) - first.getDay() + 7) % 7 + (r[1] - 1) * 7);
    } else if (s === '夏') {
        a = new Date(Y, m - 1, 1); b = monthEnd;
    } else {
        const md = (t) => {
            if (!t) return null;
            const x = /^(\d+)\/(\d+)/.exec(t);
            if (x) return [+x[1], +x[2]];
            const y = /^(\d+)月上旬$/.exec(t);
            return y ? [+y[1], 10] : null;
        };
        // 「10/31 17時〜」のように時刻が付いたものは、その日だけの行事
        const parts = / \d+時〜$/.test(s) ? [s.replace(/〜$/, '')] : s.split('〜');
        if (parts.length > 2) return null;
        const p0 = md(parts[0]), p1 = parts.length === 2 ? md(parts[1]) : p0;
        if (parts[0] && !p0) return null;
        if (parts.length === 2 && parts[1] && !p1) return null;
        a = p0 ? new Date(Y, p0[0] - 1, p0[1]) : new Date(Y, m - 1, 1);
        b = p1 ? new Date(Y + (p1[0] < (p0 ? p0[0] : m) ? 1 : 0), p1[0] - 1, p1[1]) : monthEnd;
    }
    const days = (x) => Math.round((x - today) / DAY);
    if (today < a) { const n = days(a); return { cls: 'soon', label: n === 1 ? 'あした' : `あと${n}日`, order: 1, key: n }; }
    if (today > b) return { cls: 'past', label: '終わった', order: 3, key: days(b) };
    if (+a === +b) return { cls: 'on', label: '今日', order: 0, key: 0 };
    const left = days(b);
    if (left <= 3) return { cls: 'ending', label: left === 0 ? '今日まで' : `あと${left}日で終わり`, order: 0, key: left };
    return { cls: 'on', label: '開催中', order: 0, key: 10 };
}

main();
