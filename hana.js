// 花の種類のタブ: 選んだ花だけを見せる
(function () {
  var secs = [].slice.call(document.querySelectorAll('.fsec'));
  var links = [].slice.call(document.querySelectorAll('.ftoc a'));
  if (!secs.length) return;
  function show(id) {
    var sec = document.getElementById(id) || secs[0];
    secs.forEach(function (s) { s.hidden = s !== sec; });
    links.forEach(function (a) {
      if (a.getAttribute('href') === '#' + sec.id) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  }
  links.forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      var id = a.getAttribute('href').slice(1);
      show(id);
      history.replaceState(null, '', '#' + id);
    });
  });
  show(location.hash.slice(1));
})();
