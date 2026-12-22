// 新しい版が出ていたら、ページを新しい版で開き直す。右下に「読み直す」ボタンを出す
(function () {
  var el = document.getElementById('ver');
  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'reload';
  btn.setAttribute('aria-label', 'ページを読み直す');
  btn.title = 'ページを読み直す';
  btn.innerHTML = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v5h-5"/></svg>';
  btn.addEventListener('click', function () { location.reload(); });
  document.body.appendChild(btn);
  // 「いちばん上へ」は、少し下へ進んでから出す
  var top = document.querySelector('.totop');
  if (top) {
    var showTop = function () { top.classList.toggle('hide', scrollY < innerHeight * 0.6); };
    addEventListener('scroll', showTop, { passive: true });
    showTop();
  }
  if (!el || !window.fetch) return;
  var mine = el.textContent.trim().replace(/^v/, '');
  function check() {
    fetch('version.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.version || d.version === mine) return;
      var key = 'acg-upd-' + location.pathname;
      if (sessionStorage.getItem(key) === d.version) return;
      sessionStorage.setItem(key, d.version);
      location.replace(location.pathname + '?v=' + d.version + location.hash);
    }).catch(function () {});
  }
  check();
  // しばらく閉じていたページに戻ってきたときも確かめる
  var hidden = 0;
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') hidden = Date.now();
    else if (hidden && Date.now() - hidden > 10 * 60 * 1000) check();
  });
})();
