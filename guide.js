// ガイドのページ: 「一年の流れ」を data.js の月ごとのポイントから作る。押すと月ごとのページのその月に飛ぶ。
(function () {
    'use strict';
    // おすすめ度の星（data-n の数だけ色を付ける）
    const STAR = '<path fill="currentColor" d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"/>';
    document.querySelectorAll('.stars[data-n]').forEach((el) => {
        const n = Number(el.dataset.n);
        el.setAttribute('role', 'img');
        el.setAttribute('aria-label', `おすすめ度 5段階中 ${n}`);
        el.innerHTML = [1, 2, 3, 4, 5].map((i) => `<svg class="icon ${i <= n ? 'on' : 'off'}" viewBox="0 0 24 24" aria-hidden="true">${STAR}</svg>`).join('');
    });

    initSections();

    const root = document.getElementById('year');
    if (!root || !window.ACG_DATA) return;
    const now = new Date().getMonth() + 1;
    const S = window.ACG_DATA.MONTH_SUMMARY;
    root.innerHTML = Object.keys(S).map((m) =>
        `<a href="months.html#m${m}"${+m === now ? ' class="now"' : ''}><span class="mn">${m}月</span><span>${S[m]}</span></a>`).join('');
})();

// ガイドの項目をタブにする: 見出し（h2）ごとにまとめ、もくじで押した項目だけを表示する。
// ページ内のリンク（用語の説明など）を押したときは、その飛び先がある項目に切り替えてから移動する。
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
    toc.setAttribute('role', 'tablist');

    function show(sec) {
        secs.forEach((s) => { s.hidden = s !== sec; });
        links.forEach((a) => a.setAttribute('aria-current', a.getAttribute('href') === '#' + sec.dataset.id ? 'true' : 'false'));
    }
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
    window.addEventListener('popstate', () => { if (!go(decodeURIComponent(location.hash.slice(1)), false)) show(secs[0]); });
    if (!go(decodeURIComponent(location.hash.slice(1)), false)) show(secs[0]);
}
