// 月ごと（months.html）と図鑑（zukan.html）の表示を、data.js の中身から作る。
(function () {
    'use strict';
    const D = window.ACG_DATA;
    const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    const range = (a, b) => a <= b ? ALL.slice(a - 1, b) : [...ALL.slice(a - 1), ...ALL.slice(0, b)];
    const yen = (n) => n.toLocaleString('ja-JP');
    const prev = (m) => m === 1 ? 12 : m - 1;
    const next = (m) => m === 12 ? 1 : m + 1;
    const thisMonth = new Date().getMonth() + 1;

    const ICON_PATHS = {
        fish: '<path d="M6.5 12c3-5 9-6 13-1-4 5-10 4-13 1Z"/><path d="M6.5 12 2 8.5v7Z"/><circle cx="16" cy="11" r=".6" fill="currentColor"/>',
        bug: '<rect x="8" y="6" width="8" height="14" rx="4"/><path d="M12 6V3M9 3l1.5 3M15 3l-1.5 3M8 11H4M8 15H4M16 11h4M16 15h4M12 10v10"/>',
        shell: '<path d="M12 20c-5 0-8-3-8-7 0-5 4-9 8-9s8 4 8 9c0 4-3 7-8 7Z"/><path d="M12 4v16M8 6l2 14M16 6l-2 14"/>',
        star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"/>',
        flag: '<path d="M4 22V4M4 4h13l-2 4 2 4H4"/>',
    };
    const icon = (n) => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[n]}</svg>`;

    // 「12-5」「3-6・9-11」「通年」→ 月の配列
    function parseMonths(s) {
        if (s === '通年') return ALL;
        return s.split('・').flatMap((p) => { const [a, b] = p.split('-').map(Number); return b ? range(a, b) : [a]; });
    }
    const fmtMonths = (s) => s === '通年' ? '一年中' : s.split('・').map((p) => p.replace('-', '～') + '月').join('・');
    const fmtTime = (s) => s === '終日' ? '一日中' : s.split('・').map((p) => '<span class="nw">' + p.replace('-', '～') + '時</span>').join('・');
    const KIND_LABEL = { fish: 'サカナ', bug: '虫', sea: '海の幸' };

    const CREATURES = Object.entries(D.RAW).flatMap(([kind, text]) => text.trim().split('\n').map((line) => {
        const [name, price, place, time, months] = line.split('|');
        const [where, size, speed] = place.split('/');
        let sub = '';
        if (kind === 'fish' && size) sub = size === '背びれ' ? '魚影: ヒレ付き' : `魚影: ${size}`;
        if (kind === 'sea') sub = `影: ${size}・${speed}`;
        let note = D.NOTES[name] || '';
        if (kind === 'sea' && speed === 'すごく速い') note = note || '速い。泳がずにゆっくり近づき、真上で潜る';
        return { kind, name, price: +price, where: kind === 'sea' ? '潜る' : where, sub, time: fmtTime(time),
            monthsText: fmtMonths(months), months: parseMonths(months), note };
    }));

    const SORTS = {
        'price-desc': (a, b) => b.price - a.price || a.name.localeCompare(b.name, 'ja'),
        'price-asc': (a, b) => a.price - b.price || a.name.localeCompare(b.name, 'ja'),
        name: (a, b) => a.name.localeCompare(b.name, 'ja'),
    };
    const KEY = 'animalCrossingGuide.view';
    const view = { sort: 'price-desc', min: 0, kind: 'all', onlyNow: false, q: '' };
    try { Object.assign(view, JSON.parse(localStorage.getItem(KEY) || '{}'), { q: '' }); } catch (_) {}
    const saveView = () => { try { localStorage.setItem(KEY, JSON.stringify(Object.assign({}, view, { q: '' }))); } catch (_) {} };

    function controls(full) {
        const opt = (v, cur, t) => `<option value="${v}"${String(v) === String(cur) ? ' selected' : ''}>${t}</option>`;
        return `<div class="controls">
    <label>並べ順<select data-v="sort">${opt('price-desc', view.sort, '値段の高い順')}${opt('price-asc', view.sort, '値段の安い順')}${opt('name', view.sort, '名前順')}</select></label>
    <label>値段<select data-v="min">${opt(0, view.min, 'すべて')}${opt(1000, view.min, '1,000ベル以上')}${opt(3000, view.min, '3,000ベル以上')}${opt(8000, view.min, '8,000ベル以上')}</select></label>
    ${full ? `<label>種類<select data-v="kind">${opt('all', view.kind, 'すべて')}${opt('fish', view.kind, 'サカナ')}${opt('bug', view.kind, '虫')}${opt('sea', view.kind, '海の幸')}</select></label>
    <label class="chk"><input type="checkbox" data-v="onlyNow"${view.onlyNow ? ' checked' : ''}>今月取れるものだけ</label>
    <label>名前<input type="search" data-v="q" value="${view.q}" placeholder="さがす"></label>` : ''}
  </div>`;
    }
    function bindControls(root, rerender) {
        root.querySelectorAll('[data-v]').forEach((el) => {
            const k = el.dataset.v;
            el.addEventListener(k === 'q' ? 'input' : 'change', () => {
                view[k] = el.type === 'checkbox' ? el.checked : (k === 'min' ? +el.value : el.value);
                saveView();
                rerender(k === 'q');
            });
        });
    }

    function rowHtml(c, tags, showMonths) {
        const x15 = c.kind === 'sea' ? '' : `<small>1.5倍で ${yen(c.price * 1.5)}</small>`;
        return `<tr><td class="name">${c.name}${tags}${c.note ? `<small>${c.note}</small>` : ''}</td>` +
            `<td class="wt"><span class="nw">${c.where}</span>　${c.time}${c.sub ? `<span class="sub">${c.sub}</span>` : ''}${showMonths ? `<span class="sub">出る月: ${c.monthsText}</span>` : ''}</td>` +
            `<td class="price">${yen(c.price)}${x15}</td></tr>`;
    }

    // ---- 月ごと ----
    function renderMonthPage(root) {
        let selected = thisMonth;
        const h = /^#m(\d{1,2})$/.exec(location.hash);
        if (h && +h[1] >= 1 && +h[1] <= 12) selected = +h[1];

        function table(kind, m) {
            const avail = CREATURES.filter((c) => c.kind === kind && c.months.includes(m));
            const top = avail.filter((c) => c.price >= 8000).sort(SORTS['price-desc']).slice(0, 3).map((c) => c.name);
            const rows = avail.filter((c) => c.price >= view.min).sort(SORTS[view.sort]);
            if (!rows.length) return '<p class="empty">この条件に合うものはありません。</p>';
            return '<table class="life"><thead><tr><th>名前</th><th>場所と時間</th><th class="r">売値（ベル）</th></tr></thead><tbody>' +
                rows.map((c) => {
                    const tags = [];
                    if (top.includes(c.name)) tags.push('<span class="tag top">優先</span>');
                    if (c.months.length < 12 && !c.months.includes(next(m))) tags.push('<span class="tag end">今月まで</span>');
                    if (c.months.length < 12 && !c.months.includes(prev(m))) tags.push('<span class="tag new">今月から</span>');
                    return rowHtml(c, tags.join(''), false);
                }).join('') + '</tbody></table>';
        }

        function render() {
            const m = selected;
            const count = (k) => CREATURES.filter((c) => c.kind === k && c.months.includes(m)).length;
            const ev = D.EVENTS[m].map(([w, t]) => `<li><span class="when">${w}</span><span>${t}</span></li>`).join('');
            root.innerHTML = `
  <div class="months" role="group" aria-label="月を選ぶ">${ALL.map((x) => `<button type="button" data-m="${x}" class="${x === m ? 'on' : ''} ${x === thisMonth ? 'now' : ''}" aria-pressed="${x === m}">${x}月</button>`).join('')}</div>
  <h2>${icon('star')}${m}月のポイント</h2>
  <div class="point">${D.MONTH_SUMMARY[m]}</div>
  <h2>${icon('flag')}${m}月のイベント・やること</h2>
  <div class="card"><ul class="todo">${ev}<li><span class="when">一年中</span><span>${D.ALWAYS}</span></li></ul></div>
  <h2>${m}月に取れるもの</h2>
  ${controls(false)}
  <div class="card cat cat-fish"><h3>${icon('fish')}サカナ（${count('fish')}種類）</h3>${table('fish', m)}</div>
  <div class="card cat cat-bug"><h3>${icon('bug')}虫（${count('bug')}種類）</h3>${table('bug', m)}</div>
  <div class="card cat cat-sea"><h3>${icon('shell')}海の幸（潜って取る。${count('sea')}種類）</h3>${table('sea', m)}</div>
  <p class="mnote">「優先」は売値が 8,000ベル以上のうち高い3つ。「今月まで」は来月から出なくなるもの、「今月から」は今月から出始めるもの。「1.5倍で」はレックス（虫）・ジャスティン（サカナ）に売ったときの値段です。海の幸は2人に売れないので出していません。</p>`;
            root.querySelectorAll('.months button').forEach((b) => b.addEventListener('click', () => {
                selected = +b.dataset.m;
                history.replaceState(null, '', '#m' + selected);
                render();
            }));
            bindControls(root, render);
        }
        render();
    }

    // ---- 図鑑 ----
    function renderZukanPage(root) {
        root.innerHTML = `${controls(true)}<p class="count" id="z-count"></p><div class="card"><table class="life"><thead><tr><th>名前</th><th>場所と時間・出る月</th><th class="r">売値（ベル）</th></tr></thead><tbody id="z-rows"></tbody></table></div>`;
        const rowsEl = root.querySelector('#z-rows');
        const countEl = root.querySelector('#z-count');
        function render() {
            const q = view.q.trim();
            const rows = CREATURES.filter((c) => (view.kind === 'all' || c.kind === view.kind) && c.price >= view.min &&
                (!view.onlyNow || c.months.includes(thisMonth)) && (!q || c.name.includes(q))).sort(SORTS[view.sort]);
            countEl.textContent = `${rows.length}種類`;
            rowsEl.innerHTML = rows.length ? rows.map((c) => rowHtml(c, `<span class="tag kind-${c.kind}">${KIND_LABEL[c.kind]}</span>` +
                (c.months.includes(thisMonth) ? '<span class="tag new">今月取れる</span>' : ''), true)).join('')
                : '<tr><td colspan="3" class="empty">この条件に合うものはありません。</td></tr>';
        }
        bindControls(root, render);
        render();
    }

    const monthRoot = document.getElementById('month-view');
    if (monthRoot) renderMonthPage(monthRoot);
    const zukanRoot = document.getElementById('zukan-view');
    if (zukanRoot) renderZukanPage(zukanRoot);
})();
