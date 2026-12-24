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
  var timers = [];
  var clear = function () { timers.forEach(clearTimeout); timers = []; };
  var play = function () {
    clear();
    words.forEach(function (word, index) {
      word.classList.remove("is-on");
      if (reduce.matches) { word.classList.add("is-on"); return; }
      timers.push(setTimeout(function () { word.classList.add("is-on"); }, 450 + index * 180));
    });
  };
  if (!("IntersectionObserver" in window)) { play(); return; }
  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) { play(); }
      else { clear(); words.forEach(function (word) { word.classList.remove("is-on"); }); }
    });
  }, { threshold: 0.25 });
  observer.observe(title);

})();

(function () {
  const form = document.getElementById('clinic-request');
  if (!form) return;
  const errorBox = form.querySelector('[data-form-error]');
  new MutationObserver(() => {
    if (errorBox.hidden || !/failed to fetch|load failed|networkerror|unexpected token|unexpected end of json/i.test(errorBox.textContent)) return;
    errorBox.replaceChildren('Не удалось подтвердить отправку. Попробуйте позже или ');
    const phone = document.createElement('a');
    phone.href = 'tel:88008765643';
    phone.textContent = 'позвоните в клинику';
    errorBox.append(phone, '.');
  }).observe(errorBox, { childList:true, attributes:true, attributeFilter:['hidden'] });
  const submit = form.querySelector('[type="submit"]');
  form.addEventListener('submit', event => {
    if (form.classList.contains('form--sent') || submit.getAttribute('aria-busy') === 'true') {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
  new MutationObserver(() => {
    submit.disabled = submit.getAttribute('aria-busy') === 'true' || form.classList.contains('form--sent');
    const panel = form.querySelector('.form-success');
    if (!panel || panel.dataset.clReady) return;
    panel.dataset.clReady = "true";
    panel.querySelector('.form-success__title').classList.add('cl-book__title');
    panel.querySelector('.form-success__icon').innerHTML =
      '<svg viewBox="0 0 64 64" aria-hidden="true" fill="none">' +
      '<circle class="cl-sent-ring" cx="32" cy="32" r="28" pathLength="1"/>' +
      '<path class="cl-sent-tick" d="M17 33 27 43 48 20" pathLength="1"/></svg>';
    panel.querySelector('.form-success__title').textContent = 'Спасибо за сообщение!';
    panel.querySelector('.form-success__text').textContent = 'Мы с вами свяжемся.';
    panel.querySelector('[data-form-again]').textContent = 'Отправить ещё сообщение';
  }).observe(form, { childList:true, attributes:true, subtree:true, attributeFilter:['aria-busy','class'] });
})();

(function () {
  const form = document.querySelector('#clinic-request[data-cl-demo]');
  if (!form) return;
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (form.classList.contains('form--sent')) return;
    const panel = document.getElementById('form-success').content.firstElementChild.cloneNode(true);
    form.classList.add('form--sent');
    form.append(panel);
    panel.focus({preventScroll:true});
    panel.querySelector('[data-form-again]').addEventListener('click', () => {
      form.reset();
      panel.remove();
      form.classList.remove('form--sent');
      form.querySelector('[name="name"]').focus();
    });
  });
})();
