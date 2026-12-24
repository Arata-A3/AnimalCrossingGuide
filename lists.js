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
        net: '<circle cx="9" cy="9" r="6"/><path d="M13.5 13.5 21 21M5 7l8 4M7 4l4 10"/>',
    };
    // 月の季節の色相（冬は青、春は桃、夏は緑、秋はだいだい）
    const seasonHue = (m) => [210, 210, 340, 340, 340, 140, 140, 140, 25, 25, 25, 210][(D.SOUTH ? m + 5 : m - 1) % 12];
    const icon = (n) => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[n]}</svg>`;

    // 「12-5」「3-6・9-11」「通年」→ 月の配列
    function parseMonths(s) {
        if (s === '通年') return ALL;
        return s.split('・').flatMap((p) => { const [a, b] = p.split('-').map(Number); return b ? range(a, b) : [a]; });
    }
    const fmtMonths = (s) => s === '通年' ? '一年中' : s.split('・').map((p) => p.replace('-', '～') + '月').join('・');
    const fmtTime = (s) => s === '終日' ? '一日中' : s.split('・').map((p) => '<span class="nw">' + p.replace('-', '～') + '時</span>').join('・');
    // 「21-4」「4-8・17-19」「終日」→ [始まり, 終わり] の組（終わりの時は含まない）
    const parseHours = (s) => s === '終日' ? [[0, 24]] : s.split('・').map((p) => p.split('-').map(Number));
    const inHours = (c, h) => c.hours.some(([a, b]) => a < b ? a <= h && h < b : h >= a || h < b);
    const isNow = (c) => { const d = new Date(); return c.months.includes(d.getMonth() + 1) && inHours(c, d.getHours()); };
    const KIND_LABEL = { fish: 'サカナ', bug: '虫', sea: '海の幸' };

    // data.js の並びは図鑑の順（no はその番号）
    const CREATURES = Object.entries(D.RAW).flatMap(([kind, text]) => text.trim().split('\n').map((line, no) => {
        const [name, price, place, time, months] = line.split('|');
        const [where, size, speed] = place.split('/');
        let sub = '';
        if (kind === 'fish' && size) sub = size === '背びれ' ? '魚影: ヒレ付き' : `魚影: ${size}`;
        if (kind === 'sea') sub = `影: ${size}・${speed}`;
        let note = D.NOTES[name] || '';
        if (kind === 'sea' && speed === 'すごく速い') note = note || '速い。泳がずにゆっくり近づき、真上で潜る';
        return { kind, no: no + 1, name, price: +price, where: kind === 'sea' ? '潜る' : where, sub, time: fmtTime(time), hours: parseHours(time),
            monthsText: fmtMonths(months), months: parseMonths(months), note };
    }));

    // ---- 印 ----
    // 「つかまえた」「寄贈」の印は marks.js（チェックリストと同じ保存先・同期）。寄贈するとつかまえた印も付き、つかまえた印を外すと寄贈の印も外れる
    const M = window.ACGMarks;
    const CHECK = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>';
    // 3つ目の「模型」はサカナ・虫だけ（印の名前はチェックリストの家具の模型と同じ）
    const MARK_LABEL = ['つかまえた', '寄贈', '模型'];
    const marksOf = (c) => (c.kind === 'sea' ? M.creatureMarks(c.name) : [...M.creatureMarks(c.name), M.modelMark(c.name)]);
    const markOf = (c, i) => marksOf(c)[i];
    const has = (c, i) => M.owned.has(markOf(c, i));
    function marksHtml(c) {
        return `<div class="vars" role="group" aria-label="${c.name}の印">${MARK_LABEL.slice(0, marksOf(c).length).map((t, i) =>
            `<button type="button" data-k="${i}" aria-pressed="${has(c, i)}"><span class="sw none" aria-hidden="true">${CHECK}</span>${t}</button>`).join('')}</div>`;
    }

    // 印のボタンを押したとき: 押した行は、条件に合わなくなってもその場では消さない（次に条件を変えたときに消える）
    let sync = null;
    const byName = Object.fromEntries(CREATURES.map((c) => [c.name, c]));
    function setMark(c, i, on) {
        const m = markOf(c, i);
        if (M.owned.has(m) === on) return;
        if (on) M.owned.add(m); else M.owned.delete(m);
        sync.push(m, on);
    }
    function bindMarks(el, after) {
        el.addEventListener('click', (ev) => {
            const b = ev.target.closest('button[data-k]');
            if (!b) return;
            const tr = b.closest('tr'), c = byName[tr.dataset.name], i = +b.dataset.k, on = !has(c, i);
            setMark(c, i, on);
            if (i === 1 && on) setMark(c, 0, true);
            if (i === 0 && !on) setMark(c, 1, false);
            M.saveOwned();
            tr.querySelectorAll('button[data-k]').forEach((x) => x.setAttribute('aria-pressed', has(c, +x.dataset.k)));
            after();
        });
    }
    // 同期: ほかの端末の印を読んだら rerender で出し直す
    // 今日のページの「毎日やること」（guide.js）も同じ同期を使う（M.sync）。読み直したら acg-marks の知らせを出す
    function startSync(rerender) {
        const names = new Set(CREATURES.flatMap(marksOf));
        const allNames = { has: (n) => names.has(n) || n.startsWith(M.DAILY_PREFIX) || n.startsWith(M.PIN_PREFIX) || n.endsWith(M.UNK_SUFFIX) };
        sync = M.createSync({ allNames, migrate: () => [], onChange: () => { rerender(); document.dispatchEvent(new Event('acg-marks')); } });
        M.sync = sync;
        sync.init();
    }
    // 時が変わったら呼ぶ（「今の時間」の絞り込み・「今いる」の印を出し直す）
    function everyHour(fn) {
        let hour = new Date().getHours();
        setInterval(() => {
            const h = new Date().getHours();
            if (h === hour || document.visibilityState !== 'visible') return;
            hour = h;
            // 月が変わったら「今月」の印がずれるので、開き直す
            if (new Date().getMonth() + 1 !== thisMonth) location.reload(); else fn();
        }, 30000);
    }
    const markFilter = (c) => !M || view.mark === 'all' || !has(c, view.mark === 'caught' ? 0 : 1);

    const SORTS = {
        'price-desc': (a, b) => b.price - a.price || a.name.localeCompare(b.name, 'ja'),
        'price-asc': (a, b) => a.price - b.price || a.name.localeCompare(b.name, 'ja'),
        name: (a, b) => a.name.localeCompare(b.name, 'ja'),
        no: (a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.no - b.no,
    };
    const KIND_ORDER = { fish: 0, bug: 1, sea: 2 };
    const KEY = 'animalCrossingGuide.view';
    // zsort: 図鑑のページの並べ順（月ごとの sort とは別）
    const view = { sort: 'price-desc', zsort: 'no', min: 0, kind: 'all', when: 'all', mark: 'all', monthNow: false, q: '' };
    // 並べ順は閉じても残す。絞り込みは、閉じるまでの間だけ残す（ほかのページへ移って戻ったときに使う）
    const FKEY = 'animalCrossingGuide.viewFilter';
    const FILTER_DEF = { min: 0, kind: 'all', when: 'all', mark: 'all', monthNow: false };
    try {
        const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
        if (saved.sort) view.sort = saved.sort;
        if (saved.zsort) view.zsort = saved.zsort;
        Object.assign(view, JSON.parse(sessionStorage.getItem(FKEY) || '{}'));
    } catch (_) {}
    const saveView = () => {
        try {
            localStorage.setItem(KEY, JSON.stringify({ sort: view.sort, zsort: view.zsort }));
            sessionStorage.setItem(FKEY, JSON.stringify(Object.fromEntries(Object.keys(FILTER_DEF).map((k) => [k, view[k]]))));
        } catch (_) {}
    };
    // 絞り込みを使っている欄に印（class="on"）を付ける
    const markOn = (root) => root.querySelectorAll('[data-v]').forEach((el) => {
        const k = el.dataset.v;
        if (!(k in FILTER_DEF)) return;
        (el.type === 'checkbox' ? el.closest('label') : el).classList.toggle('on', String(view[k]) !== String(FILTER_DEF[k]));
    });

    // full: 図鑑の項目も出す。nowBox: 「今の時間に取れるものだけ」のチェックを出す（月ごとで今月を開いているとき）
    function controls(full, nowBox) {
        const markSelect = () => (M ? `<label>印<select data-v="mark">${opt('all', view.mark, 'すべて')}${opt('caught', view.mark, 'まだつかまえていない')}${opt('donated', view.mark, 'まだ寄贈していない')}</select></label>` : '');
        const opt = (v, cur, t) => `<option value="${v}"${String(v) === String(cur) ? ' selected' : ''}>${t}</option>`;
        return `<div class="controls">
    <label>並べ順<select data-v="${full ? 'zsort' : 'sort'}">${full ? opt('no', view.zsort, '図鑑順') : ''}${['price-desc', 'price-asc', 'name'].map((v, i) => opt(v, full ? view.zsort : view.sort, ['値段の高い順', '値段の安い順', '名前順'][i])).join('')}</select></label>
    <label>値段<select data-v="min">${opt(0, view.min, 'すべて')}${opt(1000, view.min, '1,000ベル以上')}${opt(3000, view.min, '3,000ベル以上')}${opt(8000, view.min, '8,000ベル以上')}</select></label>
    ${full ? '' : `${nowBox ? `<label class="chk"><input type="checkbox" data-v="monthNow"${view.monthNow ? ' checked' : ''}>今の時間に取れるものだけ</label>` : ''}${markSelect()}`}
    ${full ? `<label>種類<select data-v="kind">${opt('all', view.kind, 'すべて')}${opt('fish', view.kind, 'サカナ')}${opt('bug', view.kind, '虫')}${opt('sea', view.kind, '海の幸')}</select></label>
    <label>いつ<select data-v="when">${opt('all', view.when, 'いつでも')}${opt('month', view.when, '今月取れる')}${opt('now', view.when, '今の時間に取れる')}</select></label>
    ${markSelect()}
    <label>名前${searchBox(`data-v="q" value="${view.q}" placeholder="さがす" aria-label="名前でさがす"`)}</label>` : ''}
  </div>`;
    }
    function bindControls(root, rerender) {
        root.querySelectorAll('[data-v]').forEach((el) => {
            const k = el.dataset.v;
            el.addEventListener(k === 'q' ? 'input' : 'change', () => {
                view[k] = el.type === 'checkbox' ? el.checked : (k === 'min' ? +el.value : el.value);
                saveView();
                markOn(root);
                rerender(k === 'q');
            });
        });
        markOn(root);
    }

    // 見つからないときの、絞り込みを解除するボタン（探す文字は残す）
    const CLEAR_BTN = '<button type="button" class="eclr" data-clear>絞り込みを解除する</button>';
    function onClear(root, fn) {
        root.addEventListener('click', (e) => { if (e.target.closest('[data-clear]')) fn(); });
    }
    function rowHtml(c, tags, showMonths, extra) {
        const x15 = c.kind === 'sea' ? '' : `<small>1.5倍で ${yen(c.price * 1.5)}</small>`;
        return `<tr${extra ? ` data-name="${c.name}"` : ''}><td class="name"><span class="nm">${c.name}</span>${tags}${c.note ? `<small>${c.note}</small>` : ''}</td>` +
            `<td class="wt"><span class="nw">${c.where}</span> <span class="nw">${c.time}</span>${c.sub ? `<span class="sub">${c.sub}</span>` : ''}${showMonths ? `<span class="sub">出る月: ${c.monthsText}</span>` : ''}</td>` +
            `<td class="price">${yen(c.price)}${x15}</td>${extra ? `<td class="mk">${extra}</td>` : ''}</tr>`;
    }

    // ---- 月ごと ----
    function renderMonthPage(root) {
        let selected = thisMonth;
        const h = /^#m(\d{1,2})$/.exec(location.hash);
        if (h && +h[1] >= 1 && +h[1] <= 12) selected = +h[1];

        function table(kind, m) {
            const avail = CREATURES.filter((c) => c.kind === kind && c.months.includes(m));
            const top = avail.filter((c) => c.price >= 8000).sort(SORTS['price-desc']).slice(0, 3).map((c) => c.name);
            const now = m === thisMonth;
            const rows = avail.filter((c) => c.price >= view.min && (!now || !view.monthNow || isNow(c)) && markFilter(c)).sort(SORTS[view.sort]);
            if (!rows.length) {
                const filtered = view.min || (now && view.monthNow) || (M && view.mark !== 'all');
                return `<p class="empty">この条件に合うものはありません。${filtered ? CLEAR_BTN : ''}</p>`;
            }
            return '<table class="life"><tbody>' +
                rows.map((c) => {
                    const tags = [];
                    if (now && !view.monthNow && isNow(c)) tags.push('<span class="tag now">今いる</span>');
                    if (top.includes(c.name)) tags.push('<span class="tag top">優先</span>');
                    if (c.months.length < 12 && !c.months.includes(next(m))) tags.push('<span class="tag end">今月まで</span>');
                    if (c.months.length < 12 && !c.months.includes(prev(m))) tags.push('<span class="tag new">今月から</span>');
                    return rowHtml(c, tags.join(''), false, M ? marksHtml(c) : '');
                }).join('') + '</tbody></table>';
        }

        function render() {
            const m = selected;
            const count = (k) => CREATURES.filter((c) => c.kind === k && c.months.includes(m)).length + `種類<span class="done" data-kind="${k}"></span>`;
            const ev = D.EVENTS[m].map(([w, t]) => `<li><span class="when">${w}</span><span>${t}</span></li>`).join('');
            root.innerHTML = `
  <div class="months" role="group" aria-label="月を選ぶ">${ALL.map((x) => `<button type="button" data-m="${x}" class="${x === m ? 'on' : ''} ${x === thisMonth ? 'now' : ''}" aria-pressed="${x === m}">${x}月</button>`).join('')}</div>
  <div style="--h: ${seasonHue(m)}" class="hue">
  <h2>${icon('star')}${m}月のポイント</h2>
  <div class="point">${D.MONTH_SUMMARY[m]}</div>
  <h2>${icon('flag')}${m}月のイベント・やること</h2>
  <div class="card"><ul class="todo">${ev}</ul></div>
  <h2>${icon('net')}${m}月に取れるもの</h2>
  </div>
  ${controls(false, m === thisMonth)}
  <div class="card cat cat-fish"><h3>${icon('fish')}サカナ<span class="hn">${count('fish')}</span></h3>${table('fish', m)}</div>
  <div class="card cat cat-bug"><h3>${icon('bug')}虫<span class="hn">${count('bug')}</span></h3>${table('bug', m)}</div>
  <div class="card cat cat-sea"><h3>${icon('shell')}海の幸<span class="hn">${count('sea')}</span></h3>${table('sea', m)}</div>
  <p class="mnote">「優先」は売値が 8,000ベル以上のうち高い3つ。「今月まで」は来月から出なくなるもの、「今月から」は今月から出始めるもの。${m === thisMonth ? '「今いる」は今の時間に出ているもの。' : ''}「1.5倍で」は、虫をレックス、サカナをジャスティンに売ったときの値段です。海の幸は2人に売れないので出していません。</p>`;
            root.querySelectorAll('.months button').forEach((b) => b.addEventListener('click', () => {
                selected = +b.dataset.m;
                history.replaceState(null, '', '#m' + selected);
                render();
            }));
            bindControls(root, render);
            renderDone();
        }
        // 見出しの「・寄贈 何」
        function renderDone() {
            if (!M) return;
            root.querySelectorAll('.done').forEach((el) => {
                el.textContent = `・寄贈 ${CREATURES.filter((c) => c.kind === el.dataset.kind && c.months.includes(selected) && has(c, 1)).length}`;
            });
        }
        if (M) { bindMarks(root, renderDone); startSync(render); }
        onClear(root, () => { view.min = 0; view.monthNow = false; view.mark = 'all'; saveView(); render(); });
        everyHour(() => { if (selected === thisMonth) render(); });
        render();
    }

    // ---- 図鑑 ----
    function renderZukanPage(root) {
        root.innerHTML = `${controls(true)}${M ? '<div class="progress"><p id="z-prog"></p><div class="bar" title="寄贈した割合"><span id="z-bar"></span></div></div>' : ''}<p class="count" id="z-count"></p><div class="card"><table class="life"><tbody id="z-rows"></tbody></table></div>`;
        const rowsEl = root.querySelector('#z-rows');
        const countEl = root.querySelector('#z-count');
        const ofKind = () => CREATURES.filter((c) => view.kind === 'all' || c.kind === view.kind);
        function renderProgress() {
            if (!M) return;
            const all = ofKind(), n = (i) => all.filter((c) => has(c, i)).length;
            root.querySelector('#z-bar').style.width = `${all.length ? n(1) / all.length * 100 : 0}%`;
            root.querySelector('#z-prog').innerHTML = `<span class="nw">${view.kind === 'all' ? '全部' : KIND_LABEL[view.kind]}:</span> <span class="nw">つかまえた ${n(0)} / ${all.length}種類</span>・<span class="nw">寄贈した ${n(1)} / ${all.length}種類・${all.length ? Math.floor(n(1) / all.length * 100) : 0}%</span>`;
        }
        // 検索用に、全角英数を半角に、大文字を小文字に、カタカナをひらがなにそろえる
        const searchKey = (s) => s.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
        function render() {
            const q = searchKey(view.q.trim());
            const rows = ofKind().filter((c) => c.price >= view.min &&
                (view.when === 'all' || (view.when === 'now' ? isNow(c) : c.months.includes(thisMonth))) &&
                markFilter(c) &&
                (!q || searchKey(c.name).includes(q))).sort(SORTS[view.zsort] || SORTS.no);
            countEl.textContent = view.when === 'now' ? `${new Date().getHours()}時台に ${rows.length}種類` : `${rows.length}種類`;
            rowsEl.innerHTML = rows.length ? rows.map((c) => rowHtml(c, `<span class="tag kind-${c.kind}">${KIND_LABEL[c.kind]}</span>` +
                (isNow(c) ? '<span class="tag now">今いる</span>' : c.months.includes(thisMonth) ? '<span class="tag new">今月取れる</span>' : ''), true, M ? marksHtml(c) : '')).join('')
                : `<tr><td colspan="3" class="empty">この条件に合うものはありません。${view.min || view.kind !== 'all' || view.when !== 'all' || (M && view.mark !== 'all') ? CLEAR_BTN : ''}</td></tr>`;
            renderProgress();
        }
        bindControls(root, render);
        if (M) { bindMarks(rowsEl, renderProgress); startSync(render); }
        onClear(rowsEl, () => {
            Object.assign(view, { min: 0, kind: 'all', when: 'all', mark: 'all' }); saveView();
            root.querySelectorAll('select[data-v]').forEach((el) => { el.value = String(view[el.dataset.v]); });
            markOn(root);
            render();
        });
        everyHour(render);
        render();
    }

    // ---- 今日のページ: 今いて、まだ寄贈していない生き物 ----
    function renderTodayLife(root) {
        const KINDS = [['fish', 210, 'fish'], ['bug', 140, 'bug'], ['sea', 270, 'shell']];
        let kind = 'all', all = false;
        const endsNow = (c) => c.months.length < 12 && !c.months.includes(next(thisMonth));
        // 今の時間の出る時間が終わるまでの分（一日中いるものは null）
        function minutesLeft(c, d) {
            const h = d.getHours(), r = c.hours.find(([a, b]) => (a < b ? a <= h && h < b : h >= a || h < b));
            if (!r || (r[0] === 0 && r[1] === 24)) return null;
            const end = (r[1] - h + 24) % 24 || 24;
            return end * 60 - d.getMinutes();
        }
        function leftTag(c, d) {
            const m = minutesLeft(c, d);
            if (m === null) return '';
            const t = m >= 60 ? `${Math.floor(m / 60)}時間${m % 60 ? `${m % 60}分` : ''}` : `${m}分`;
            return `<span class="tag left${m <= 60 ? ' soon' : ''}">あと${t}</span>`;
        }
        function renderKinds() {
            root.querySelectorAll('.kinds > [data-kind]').forEach((b) => {
                const k = b.dataset.kind, list = CREATURES.filter((c) => c.kind === k), n = list.filter((c) => has(c, 1)).length;
                b.querySelector('[data-gn]').textContent = `寄贈 ${n} / ${list.length}`;
                b.querySelector('[data-gp]').textContent = `${Math.round(n / list.length * 100)}%`;
                b.querySelector('[data-gf]').style.width = `${n / list.length * 100}%`;
                b.setAttribute('aria-pressed', kind === k);
            });
        }
        function render() {
            const d = new Date(), h = d.getHours();
            const rows = CREATURES.filter((c) => isNow(c) && !has(c, 1) && (kind === 'all' || c.kind === kind))
                .sort((a, b) => endsNow(b) - endsNow(a) || SORTS['price-desc'](a, b));
            const left = CREATURES.filter((c) => c.months.includes(thisMonth) && endsNow(c) && !has(c, 1)).length;
            const shown = all ? rows : rows.slice(0, 8);
            root.innerHTML = `<h2>${icon('net')}今いる生き物<small>${h}時台・まだ寄贈していない ${rows.length}種類</small></h2>
<div class="kinds listgrp">${KINDS.map(([k, hue, ic]) => `<button type="button" data-kind="${k}" style="--h:${hue}" aria-pressed="false"><i class="gf" data-gf></i>${icon(ic)}<span class="gl">${KIND_LABEL[k]}<small data-gn></small></span><b class="gp" data-gp></b></button>`).join('')}</div>
${rows.length ? `<table class="life"><tbody>${shown.map((c) => rowHtml(c, `<span class="tag kind-${c.kind}">${KIND_LABEL[c.kind]}</span>${leftTag(c, d)}${endsNow(c) ? '<span class="tag end">今月まで</span>' : ''}`, false, marksHtml(c))).join('')}</tbody></table>` : `<p class="empty">${kind === 'all' ? '' : KIND_LABEL[kind] + 'で、'}今の時間にいるものは、全部寄贈しました。</p>`}
${rows.length > shown.length ? `<button type="button" class="showall">残りの ${rows.length - shown.length}種類も出す</button>` : ''}
<p><a class="more" href="months.html#m${thisMonth}">${left ? `今月までで、まだ寄贈していないもの ${left}種類を月ごとで見る` : `${thisMonth}月の生き物を月ごとで見る`}</a></p>`;
            renderKinds();
        }
        root.addEventListener('click', (e) => {
            const k = e.target.closest('.kinds > [data-kind]');
            if (k) { kind = kind === k.dataset.kind ? 'all' : k.dataset.kind; all = false; render(); return; }
            if (e.target.closest('.showall')) { all = true; render(); }
        });
        bindMarks(root, renderKinds);
        startSync(render);
        // 残り時間が変わるので、分が変わるたびと、ページに戻ってきたときに出し直す
        let minute = -1;
        const tick = () => { const m = Math.floor(Date.now() / 60000); if (m !== minute && document.visibilityState === 'visible') { if (new Date().getMonth() + 1 !== thisMonth) { location.reload(); return; } minute = m; render(); } };
        setInterval(tick, 5000);
        document.addEventListener('visibilitychange', tick);
        tick();
    }

    const todayRoot = document.getElementById('today-life');
    if (todayRoot && M) renderTodayLife(todayRoot);
    const monthRoot = document.getElementById('month-view');
    if (monthRoot) renderMonthPage(monthRoot);
    const zukanRoot = document.getElementById('zukan-view');
    if (zukanRoot) renderZukanPage(zukanRoot);
})();
