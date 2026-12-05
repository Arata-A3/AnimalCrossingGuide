// チェックリスト（checklist.html）: 壁紙と柵を「持っている」で印を付ける。印はこの端末（localStorage）に保存する。
(function () {
    'use strict';
    const root = document.getElementById('check-view');
    if (!root || !window.ACG_CHECK) return;
    const LISTS = {
        wall: { label: '壁紙', cats: { shop: 'タヌキ商店', saharah: 'ローラン', diy: 'DIY', other: 'イベント・そのほか' } },
        fence: { label: '柵', cats: { miles: 'マイル交換', other: 'イベント・そのほか' } },
    };
    const ITEMS = {};
    Object.keys(LISTS).forEach((k) => {
        ITEMS[k] = window.ACG_CHECK[k].trim().split('\n').map((line) => {
            const [name, cat, note] = line.split('|');
            return { name, cat, note };
        }).sort((a, b) => a.name.localeCompare(b.name, 'ja'));
    });
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    const OWN_KEY = 'animalCrossingGuide.owned';
    const VIEW_KEY = 'animalCrossingGuide.checkView';
    const owned = { wall: new Set(), fence: new Set() };
    try {
        const saved = JSON.parse(localStorage.getItem(OWN_KEY) || '{}');
        Object.keys(owned).forEach((k) => (saved[k] || []).forEach((n) => owned[k].add(n)));
    } catch (_) {}
    const saveOwned = () => {
        try { localStorage.setItem(OWN_KEY, JSON.stringify({ wall: [...owned.wall], fence: [...owned.fence] })); } catch (_) {}
    };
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
            `<button type="button" data-list="${k}" class="${k === view.list ? 'on' : ''}" aria-pressed="${k === view.list}">${LISTS[k].label}（${ITEMS[k].length}種類）</button>`).join('')}</div>
  <div class="progress"><div class="bar"><span id="c-bar"></span></div><p id="c-prog"></p></div>
  <div class="controls">
    <label>手に入れ方<select data-v="cat">${opt('all', view.cat, 'すべて')}${Object.entries(L.cats).map(([k, t]) => opt(k, view.cat, t)).join('')}</select></label>
    <label>表示<select data-v="show">${opt('all', view.show, 'すべて')}${opt('no', view.show, 'まだ持っていない')}${opt('yes', view.show, '持っている')}</select></label>
    <label>名前<input type="search" data-v="q" value="${esc(view.q)}" placeholder="さがす"></label>
  </div>
  <p class="count" id="c-count"></p>
  <div class="card"><table class="checklist"><thead><tr><th class="ck">持っている</th><th>名前と手に入れ方</th></tr></thead><tbody id="c-rows"></tbody></table></div>`;
        root.querySelectorAll('[data-list]').forEach((b) => b.addEventListener('click', () => {
            view.list = b.dataset.list; view.cat = 'all'; saveView(); renderShell();
        }));
        root.querySelectorAll('[data-v]').forEach((el) => {
            const k = el.dataset.v;
            el.addEventListener(k === 'q' ? 'input' : 'change', () => { view[k] = el.value; saveView(); renderRows(); });
        });
        root.querySelector('#c-rows').addEventListener('change', (e) => {
            const cb = e.target.closest('input[data-name]');
            if (!cb) return;
            const set = owned[view.list];
            if (cb.checked) set.add(cb.dataset.name); else set.delete(cb.dataset.name);
            saveOwned();
            cb.closest('tr').classList.toggle('own', cb.checked);
            renderProgress();
        });
        renderRows();
    }
    function renderProgress() {
        const all = ITEMS[view.list];
        const n = all.filter((it) => owned[view.list].has(it.name)).length;
        root.querySelector('#c-prog').textContent = `${LISTS[view.list].label}: ${all.length}種類のうち ${n}種類を持っている（あと${all.length - n}種類）`;
        root.querySelector('#c-bar').style.width = `${(n / all.length) * 100}%`;
    }
    function renderRows() {
        const L = LISTS[view.list];
        const set = owned[view.list];
        const q = view.q.trim();
        const rows = ITEMS[view.list].filter((it) => (view.cat === 'all' || it.cat === view.cat) &&
            (view.show === 'all' || (view.show === 'yes') === set.has(it.name)) && (!q || it.name.includes(q)));
        root.querySelector('#c-count').textContent = `${rows.length}種類`;
        root.querySelector('#c-rows').innerHTML = rows.length ? rows.map((it) => {
            const has = set.has(it.name);
            return `<tr${has ? ' class="own"' : ''}><td class="ck"><input type="checkbox" data-name="${esc(it.name)}"${has ? ' checked' : ''} aria-label="${esc(it.name)}を持っている"></td>` +
                `<td class="name"><label>${esc(it.name)}<span class="tag cat-${it.cat}">${L.cats[it.cat]}</span><small>${esc(it.note)}</small></label></td></tr>`;
        }).join('') : '<tr><td colspan="2" class="empty">この条件に合うものはありません。</td></tr>';
        // 名前を押しても印を付けられるようにする
        root.querySelectorAll('#c-rows label').forEach((lb) => lb.addEventListener('click', (e) => {
            e.preventDefault();
            const cb = lb.closest('tr').querySelector('input');
            cb.checked = !cb.checked;
            cb.dispatchEvent(new Event('change', { bubbles: true }));
        }));
        renderProgress();
    }
    renderShell();
})();
