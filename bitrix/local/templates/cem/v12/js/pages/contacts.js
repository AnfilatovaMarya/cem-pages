/* Страница «Контакты»: статус «открыто / закрыто» по времени Санкт-Петербурга, подсветка сегодняшнего дня
   в таблице режима работы, копирование e-mail и адреса. Без зависимостей. */
(function () {
  "use strict";

  // время Санкт-Петербурга (UTC+3) независимо от часового пояса посетителя
  function spbNow() {
    var d = new Date();
    var utc = d.getTime() + d.getTimezoneOffset() * 60000;
    return new Date(utc + 3 * 3600000);
  }

  var now = spbNow();
  var day = now.getDay(); // 0 — вс
  var minutes = now.getHours() * 60 + now.getMinutes();

  // горячая линия: ежедневно 8:00–22:00
  var open = minutes >= 8 * 60 && minutes < 22 * 60;
  var status = document.querySelector("[data-ct-status]");
  if (status) {
    var text = status.querySelector("[data-ct-status-text]");
    status.classList.toggle("is-closed", !open);
    if (text) text.textContent = open ? "Сейчас открыто · до 22:00" : "Сейчас закрыто · откроемся в 8:00";
  }

  // поликлиника: пн–пт 8–21, сб 9–18, вс 9–16
  var hours = { 0: [9, 16], 6: [9, 18] };
  var h = hours[day] || [8, 21];
  var clinicOpen = minutes >= h[0] * 60 && minutes < h[1] * 60;
  var nowBox = document.querySelector("[data-ct-now]");
  if (nowBox) {
    nowBox.hidden = false;
    nowBox.classList.toggle("is-closed", !clinicOpen);
    var nt = nowBox.querySelector("[data-ct-now-text]");
    if (nt) nt.textContent = clinicOpen ? "Поликлиника сейчас открыта · до " + h[1] + ":00" : "Поликлиника сейчас закрыта · стационар работает";
  }

  // подсветка сегодняшнего дня
  document.querySelectorAll("[data-ct-hours] [data-days]").forEach(function (cell) {
    var v = cell.getAttribute("data-days");
    var hit = v === "all" ? false : v === "1-5" ? day >= 1 && day <= 5 : Number(v) === day;
    cell.classList.toggle("is-today", hit);
  });

  // копирование
  document.querySelectorAll("[data-ct-copy]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var value = btn.getAttribute("data-ct-copy");
      var done = function () {
        btn.classList.add("is-copied");
        clearTimeout(btn._t);
        btn._t = setTimeout(function () { btn.classList.remove("is-copied"); }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(value).then(done, done);
      } else {
        var ta = document.createElement("textarea");
        ta.value = value;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); } catch (e) {}
        ta.remove();
        done();
      }
    });
  });
})();

(function () {
  const motion = window.matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
  document.querySelectorAll('.ct-intro, .ct-write2__card').forEach(function (panel) {
    panel.addEventListener('pointermove', function (event) {
      if (!motion.matches) return;
      const bounds = panel.getBoundingClientRect();
      panel.style.setProperty('--contact-x', (100 * (event.clientX - bounds.left) / bounds.width) + '%');
      panel.style.setProperty('--contact-y', (100 * (event.clientY - bounds.top) / bounds.height) + '%');
    });
    panel.addEventListener('pointerleave', function () {
      panel.style.removeProperty('--contact-x');
      panel.style.removeProperty('--contact-y');
    });
  });
})();


(function () {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches || !window.IntersectionObserver) return;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('ct-visible');
      observer.unobserve(entry.target);
    }
  }, {rootMargin:'0px 0px -8% 0px', threshold:0.01});

  function prepare(element, type) {
    element.classList.add(type);
    observer.observe(element);
  }

  document.querySelectorAll('#ct-title, #ct-find-title, #faq-title, #ct-write-title, #ct-depts-title, #ct-news-title').forEach(title => {
    const words = title.textContent.trim().split(/ +/);
    const lines = [];
    let lastTop;
    title.replaceChildren();
    for (const word of words) {
      const probe = document.createElement('span');
      probe.textContent = word;
      title.append(probe);
      const top = probe.offsetTop;
      if (top !== lastTop) lines.push([]);
      lines[lines.length - 1].push(word);
      lastTop = top;
      title.append(' ');
    }
    title.replaceChildren();
    lines.forEach((words, index) => {
      const mask = document.createElement('span');
      const line = document.createElement('span');
      mask.className = 'ct-line-mask';
      line.textContent = words.join(' ');
      line.style.transitionDelay = index * 80 + 'ms';
      mask.append(line);
      title.append(mask, ' ');
    });
    prepare(title, 'ct-title-reveal');
  });

  document.querySelectorAll('.ct-design-columns > div, .ct-place, .ct-map, .ct-dept, .ct-faq .faq-item, .ct-write2__form, .ct-write2__stat, .ct-news .media-card').forEach(block => prepare(block, 'ct-block-reveal'));
})();
