// 新しい版が出ていたら、ページを新しい版で開き直す
(function () {
  var el = document.getElementById('ver');
  if (!el || !window.fetch) return;
  var mine = el.textContent.trim().replace(/^v/, '');
  fetch('version.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
    if (!d.version || d.version === mine) return;
    var key = 'acg-upd-' + location.pathname;
    if (sessionStorage.getItem(key) === d.version) return;
    sessionStorage.setItem(key, d.version);
    location.replace(location.pathname + '?v=' + d.version + location.hash);
  }).catch(function () {});
})();
