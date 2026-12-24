// 新しい版が出ていたら、ページを新しい版で開き直す。上のタブの列の右端に「読み直す」ボタンを出す
(function () {
  var el = document.getElementById('ver');
  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'reload';
  btn.setAttribute('aria-label', 'ページを読み直す');
  btn.title = 'ページを読み直す';
  btn.innerHTML = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v5h-5"/></svg>';
  btn.addEventListener('click', function () { location.reload(); });
  var tabs = document.querySelector('.tabs');
  (tabs || document.body).appendChild(btn);
  // 「いちばん上へ」は、少し下へ進んでから出す
  var top = document.querySelector('.totop');
  if (top) {
    var showTop = function () { top.classList.toggle('hide', scrollY < innerHeight * 0.6); };
    addEventListener('scroll', showTop, { passive: true });
    showTop();
  }
  // 明るさ: 端末に合わせる・ライト・ダーク（ページの下に切り替えを出す。描く前に当てるのは各ページの head）
  var THEME_KEY = 'animalCrossingGuide.appearance';
  var meta = document.querySelector('meta[name="theme-color"]');
  var dark = window.matchMedia && matchMedia('(prefers-color-scheme: dark)');
  function applyTheme(t) {
    if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
    else delete document.documentElement.dataset.theme;
    if (meta) meta.content = getComputedStyle(document.body).getPropertyValue('--bg').trim() || meta.content;
    if (themeBox) themeBox.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.t === (t || 'auto'))); });
  }
  var saved = '';
  try { saved = localStorage.getItem(THEME_KEY) || ''; } catch (e) {}
  var foot = document.querySelector('footer');
  var themeBox = null;
  if (foot) {
    themeBox = document.createElement('div');
    themeBox.className = 'theme';
    themeBox.setAttribute('role', 'group');
    themeBox.setAttribute('aria-label', '明るさ');
    themeBox.innerHTML = '<span>明るさ</span>' + [['auto', '端末に合わせる'], ['light', 'ライト'], ['dark', 'ダーク']].map(function (x) {
      return '<button type="button" data-t="' + x[0] + '" aria-pressed="false">' + x[1] + '</button>';
    }).join('');
    themeBox.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-t]');
      if (!b) return;
      var t = b.dataset.t === 'auto' ? '' : b.dataset.t;
      try { if (t) localStorage.setItem(THEME_KEY, t); else localStorage.removeItem(THEME_KEY); } catch (e2) {}
      applyTheme(t);
    });
    foot.insertBefore(themeBox, el && el.parentNode === foot ? el : null);
  }
  applyTheme(saved);
  if (dark && dark.addEventListener) dark.addEventListener('change', function () { var t = ''; try { t = localStorage.getItem(THEME_KEY) || ''; } catch (e) {} applyTheme(t); });
  // ほかの窓で切り替えたときも合わせる
  addEventListener('storage', function (e) { if (e.key === THEME_KEY) applyTheme(e.newValue || ''); });
  if (!el || !window.fetch) return;
  var mine = el.textContent.trim().replace(/^v/, '');
  function check() {
    fetch('version.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.version || d.version === mine) return;
      // 同じ版で開き直しても古いままなら、くり返さない
      if (new URLSearchParams(location.search).get('v') === d.version) return;
      location.replace(location.pathname + '?v=' + d.version + location.hash);
    }).catch(function () {});
  }
  check();
  // 前に開いたままの画面に戻ってきたとき（スマホでアプリを開き直したときなど）も確かめる
  addEventListener('pageshow', function (e) { if (e.persisted) check(); });
  var hidden = 0;
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') hidden = Date.now();
    else if (hidden && Date.now() - hidden > 30 * 1000) check();
  });
  // 電波のない所でも開けるようにする
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
})();
