/* ЦЭМ — «Клиники-партнёры»: фильтр каталога по типу организации (кнопки data-filter, карточки data-type). */
(function () {
  "use strict";
  var root = document.querySelector("[data-partners]");
  if (!root) return;
  var buttons = root.querySelectorAll("[data-filter]");
  var cards = root.querySelectorAll("[data-type]");
  var empty = root.querySelector(".pt-empty");
  buttons.forEach(function (b) {
    b.addEventListener("click", function () {
      var f = b.dataset.filter, shown = 0;
      buttons.forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      cards.forEach(function (c) {
        var on = f === "all" || c.dataset.type === f;
        c.hidden = !on;
        if (on) shown++;
      });
      if (empty) empty.hidden = shown > 0;
    });
  });
})();
