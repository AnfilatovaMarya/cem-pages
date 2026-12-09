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
