/* Страница клиники: в ленте отзывов (desktop) карточки за правым краем колонки скрываются,
   чтобы не заходить в правую колонку; тень видимых карточек при этом не обрезается. */
(function () {
  "use strict";
  var desktop = window.matchMedia("(min-width: 1100px)");
  document.querySelectorAll("[data-clinic-gutter]").forEach(function (track) {
    var frame = 0;
    var update = function () {
      frame = 0;
      var items = Array.prototype.slice.call(track.children);
      if (!desktop.matches) {
        items.forEach(function (el) { el.style.removeProperty("visibility"); });
        return;
      }
      var box = track.getBoundingClientRect();
      var style = getComputedStyle(track);
      var left = box.left + parseFloat(style.paddingLeft);
      var right = box.right - parseFloat(style.paddingRight);
      items.forEach(function (el) {
        var r = el.getBoundingClientRect();
        var outside = r.right <= left + 1 || r.left >= right - 1 || r.right > right + 1;
        if (outside && !el.contains(document.activeElement)) el.style.visibility = "hidden";
        else el.style.removeProperty("visibility");
      });
    };
    var schedule = function () { if (!frame) frame = requestAnimationFrame(update); };
    track.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    track.addEventListener("focusin", schedule);
    update();
  });
})();

/* «Забота о семье»: заголовок закрашивается по словам при прокрутке (караоке).
   Диапазон растянут: от 95 % до 15 % высоты окна — медленнее, чем на главной; цвет слова меняется плавно (0,6 с). */
(function () {
  "use strict";
  var title = document.querySelector("[data-cl-karaoke]");
  if (!title) return;
  var words = [];
  var walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
  var nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(function (node) {
    var frag = document.createDocumentFragment();
    node.textContent.split(/(\s+)/).forEach(function (part) {
      if (!part) return;
      if (/^\s+$/.test(part) && part.indexOf(" ") === -1) { frag.appendChild(document.createTextNode(part)); return; }
      var span = document.createElement("span");
      span.className = "cl-karaoke__word";
      span.textContent = part;
      words.push(span);
      frag.appendChild(span);
    });
    node.parentNode.replaceChild(frag, node);
  });
  title.setAttribute("data-karaoke-ready", "");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var frame = 0;
  var update = function () {
    frame = 0;
    var vh = window.innerHeight;
    var progress = reduce.matches ? 1 : Math.max(0, Math.min(1, (vh * 0.95 - title.getBoundingClientRect().top) / (vh * 0.8)));
    var count = Math.round(progress * words.length);
    words.forEach(function (w, i) { w.classList.toggle("is-on", i < count); });
  };
  var schedule = function () { if (!frame) frame = requestAnimationFrame(update); };
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule, { passive: true });
  update();
})();
