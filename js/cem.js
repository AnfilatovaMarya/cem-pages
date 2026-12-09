/* ЦЭМ — скрипты шаблона cem/v12, собраны из ES-модулей js/script.js в один файл (порядок зависимостей сохранён). */
(function () {
"use strict";

/* ---- utils/helpers.js ---- */
const __m_utils_helpers = (function () {
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const desktop = window.matchMedia("(min-width: 1100px)");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const scrollBehavior = () => (reducedMotion.matches ? "auto" : "smooth");

/* ---------- Плавное раскрытие (запись 28.10: «должно плавно раскрываться и закрываться», «всё выезжать, заезжать») ----------
   Высота, вертикальные поля и прозрачность идут от нуля до естественного размера и обратно за 0,25 с (как --t в tokens.css).
   Раскрытие: элемент уже показан (hidden снят / <details open>), slide(el, true). Закрытие: slide(el, false, { done }) —
   done прячет элемент в конце. Прерванная анимация продолжается с текущего места. gap — промежуток сетки родителя,
   который появляется вместе с элементом (сворачивается отрицательным верхним полем). «Уменьшение движения» — сразу. */
const SLIDE_PROPS = ["height", "paddingTop", "paddingBottom", "marginTop", "marginBottom", "opacity"];
function slide(el, open, { gap = 0, done } = {}) {
  const read = () => { const cs = getComputedStyle(el); return Object.fromEntries(SLIDE_PROPS.map((k) => [k, cs[k]])); };
  const running = el.getAnimations().filter((a) => a.id === "slide");
  const current = running.length ? read() : null;
  running.forEach((a) => a.cancel());
  el.style.removeProperty("overflow");
  if (reducedMotion.matches || typeof el.animate !== "function") { done?.(); return; }
  const full = read();
  const zero = { height: "0px", paddingTop: "0px", paddingBottom: "0px", marginTop: `${-gap}px`, marginBottom: "0px", opacity: "0" };
  const from = current || (open ? zero : full);
  const to = open ? full : zero;
  el.style.overflow = "hidden";
  slide.last = to; // конечные размеры (для прокрутки к раскрываемому заранее)
  const anim = el.animate([from, to], { id: "slide", duration: 250, easing: "ease", fill: open ? "none" : "forwards" });
  anim.finished.then(() => {
    done?.();
    el.style.removeProperty("overflow");
    anim.cancel(); // снять «forwards» у закрытия — элемент уже спрятан
  }, () => {});
}

return { $$, desktop, reducedMotion, scrollBehavior, slide };
})();

/* ---- components/sidebar.js ---- */
const __m_components_sidebar = (function () {
/* Natural document scrolling; desktop repetitions reuse existing material links. */
function initSidebar() {
  const desktop = matchMedia('(min-width: 1100px)');
  document.querySelectorAll('[data-shared-sidebar]').forEach(root => {
    const aside = root.parentElement;
    const main = aside.parentElement.querySelector(':scope > .band__main');
    if (!main) return;
    main.classList.add('shared-sidebar-main');
    const originals = [...root.children];
    let frame = 0;
    let serial = 0;
    const rename = node => {
      const elements = [node, ...node.querySelectorAll('*')];
      const ids = new Map();
      elements.forEach(el => { if (el.id) ids.set(el.id, `${el.id}-repeat-${++serial}`); });
      elements.forEach(el => {
        if (el.id) el.id = ids.get(el.id);
        ['for', 'aria-labelledby', 'aria-describedby', 'aria-controls'].forEach(attr => {
          if (el.hasAttribute(attr)) el.setAttribute(attr, el.getAttribute(attr).split(/\s+/).map(id => ids.get(id) || id).join(' '));
        });
        const href = el.getAttribute('href');
        if (href?.startsWith('#') && ids.has(href.slice(1))) el.setAttribute('href', `#${ids.get(href.slice(1))}`);
      });
    };
    const layout = () => {
      frame = 0;
      root.querySelectorAll(':scope > [data-sidebar-repeat]').forEach(el => el.remove());
      if (!desktop.matches || root.dataset.repeat !== 'Y') return;
      const bottom = main.getBoundingClientRect().bottom;
      const templates = originals.filter(el => el.querySelector('.aside-block__list > *'));
      if (!templates.length) return;
      // Whole cards only: never crop an actionable card or grow the main column.
      for (let n = 0; n < 100; n++) {
        const copy = templates[n % templates.length].cloneNode(true);
        copy.dataset.sidebarRepeat = 'true';
        copy.removeAttribute('data-carousel');
        copy.querySelectorAll('.dots').forEach(el => el.remove());
        copy.querySelectorAll('[data-carousel-track]').forEach(el => {
          el.removeAttribute('data-carousel-track');
          el.removeAttribute('style');
          el.classList.remove('is-draggable');
        });
        rename(copy);
        root.insertBefore(copy, root.querySelector(':scope > .page-to-top'));
        const list = copy.querySelector('.aside-block__list');
        let trimmed = false;
        while (list.lastElementChild && copy.getBoundingClientRect().bottom > bottom) {
          list.lastElementChild.remove();
          trimmed = true;
        }
        if (!list.children.length) { copy.remove(); break; }
        if (trimmed) break;
      }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(layout); };
    const observer = new ResizeObserver(schedule);
    observer.observe(main);
    originals.forEach(el => observer.observe(el));
    desktop.addEventListener('change', layout);
    window.addEventListener('resize', schedule, {passive:true});
    document.fonts.ready.then(schedule);
    schedule();
  });
}

return { initSidebar };
})();

/* ---- components/underline-grid.js ---- */
const __m_components_underline_grid = (function () {
/* ---------- Сетка подчёркиваний (links.css .ul) ---------- */
// Chromium ставит линию-фон в целый пиксель той сетки, в которой раскладывает текст: на настоящем экране — физический
// пиксель (1 / devicePixelRatio), в эмуляции DevTools (Device Mode) — CSS-пиксель. Сетку видно по выносам шрифта:
// на настоящем экране они округлены до физического пикселя (при масштабе ≠ 1 — дробные в CSS-пикселях), в эмуляции —
// до целого CSS-пикселя. Без скрипта действуют значения из tokens.css (настоящий экран).
function initUnderlineGrid() {
  if (!(window.CSS && CSS.supports("app-region", "drag"))) return; // линия-фон только в Chromium
  const root = document.documentElement;
  let mq;
  const measure = () => {
    const dpr = window.devicePixelRatio || 1;
    const probe = document.createElement("span");
    probe.setAttribute("aria-hidden", "true");
    probe.style.cssText = "position:absolute;left:-9999px;top:0;visibility:hidden;white-space:nowrap";
    for (const fs of [11, 12, 13, 14]) {
      const s = document.createElement("span");
      s.style.fontSize = `${fs}px`;
      s.textContent = "Ж";
      const b = document.createElement("i");
      b.style.cssText = "display:inline-block;width:0;height:0";
      s.append(b);
      probe.append(s);
    }
    document.body.append(probe);
    const frac = (v) => Math.abs(v - Math.round(v)) > 0.01;
    let cssGrid = dpr !== 1;
    for (const s of probe.children) {
      const r = s.getBoundingClientRect();
      const base = s.lastChild.getBoundingClientRect().top;
      if (frac(base - r.top) || frac(r.bottom - base)) cssGrid = false;
    }
    probe.remove();
    root.toggleAttribute("data-ul-css-grid", cssGrid);
    root.style.setProperty("--ul-px", cssGrid ? "1px" : `${1 / dpr}px`);
    // масштаб меняется без изменения размера окна (DevTools, перенос окна на другой экран) — следим и за ним
    if (mq) mq.removeEventListener("change", measure);
    mq = window.matchMedia(`(resolution: ${dpr}dppx)`);
    mq.addEventListener("change", measure);
  };
  measure();
  if (document.fonts) document.fonts.ready.then(measure);
  let raf;
  window.addEventListener("resize", () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(measure);
  });
}

return { initUnderlineGrid };
})();

/* ---- components/rail-focus.js ---- */
const __m_components_rail_focus = (function () {
const { desktop } = __m_utils_helpers;

/* ?????????????? ?????? ???????; ??????? ????? ???? ???????? ?? ?????. */
function initRailFocus() {
  const panel = document.querySelector(".rail__sticky");
  const group = document.querySelector(".rail__social-group");
  const list = group?.querySelector(".rail__socials");
  if (!panel || !group || !list) return;
  const layout = () => {
    if (!desktop.matches) return;
    const availableTop = panel.getBoundingClientRect().bottom + 12;
    const naturalHeight = list.offsetHeight + 20;
    const top = Math.max(availableTop, Math.min(681, window.innerHeight - naturalHeight));
    group.style.setProperty("--social-top", `${Math.round(top)}px`);
  };
  const observer = new ResizeObserver(layout);
  observer.observe(panel);
  observer.observe(list);
  window.addEventListener("resize", layout, { passive: true });
  desktop.addEventListener("change", layout);
  document.fonts.ready.then(layout);
  layout();
  group.addEventListener("focusin", (event) => {
    const link = event.target.closest("a");
    if (!desktop.matches || !link) return;
    const visible = group.getBoundingClientRect();
    const item = link.getBoundingClientRect();
    if (item.top < visible.top + 4) group.scrollTop += item.top - visible.top - 4;
    else if (item.bottom > visible.bottom - 16) group.scrollTop += item.bottom - visible.bottom + 16;
  });
}

return { initRailFocus };
})();

/* ---- components/infra-title.js ---- */
const __m_components_infra_title = (function () {
const { reducedMotion } = __m_utils_helpers;

/* Как в референсе: от 90% до 35% высоты окна, последовательно по словам. */
function initInfraTitle() {
  const title = document.querySelector(".infra-intro__title");
  if (!title) return;
  const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  const words = [];
  nodes.forEach((node) => {
    const fragment = document.createDocumentFragment();
    node.textContent.split(/(\s+)/).forEach((part) => {
      if (!part) return;
      if (/^\s+$/.test(part)) fragment.append(document.createTextNode(part));
      else {
        const word = document.createElement("span");
        word.className = "infra-intro__word";
        word.textContent = part;
        words.push(word);
        fragment.append(word);
      }
    });
    node.replaceWith(fragment);
  });
  title.classList.add("is-scroll-colored");
  let frame = 0;
  const update = () => {
    frame = 0;
    const progress = reducedMotion.matches ? 1 : Math.max(0, Math.min(1,
      (window.innerHeight * 0.9 - title.getBoundingClientRect().top) / (window.innerHeight * 0.55)));
    const count = Math.round(progress * words.length);
    words.forEach((word, index) => word.classList.toggle("is-colored", index < count));
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule, { passive: true });
  reducedMotion.addEventListener("change", schedule);
  document.fonts.ready.then(schedule);
  update();
}

return { initInfraTitle };
})();

/* ---- components/modal.js ---- */
const __m_components_modal = (function () {
const { $$, desktop } = __m_utils_helpers;

/* ---------- Листы: меню, поиск, запись, звонок ----------
   < 1280 — немодальный лист под шапкой (шапка и таб-бар доступны), ≥ 1280 — модальное окно. */
function initSheets() {
  const sheets = $$("dialog.sheet");
  if (!sheets.length) return;
  let opener = null;
  const menuButton = document.querySelector(".header__menu-btn");

  const togglers = (id) => $$(`[data-sheet-open="${id}"][aria-controls]`);
  $$("[data-sheet-open='search-sheet']").forEach((button) => {
    button.setAttribute("aria-controls", "search-sheet");
    button.setAttribute("aria-expanded", "false");
  });

  // Окно на desktop стоит по центру экрана; после открытия его верх закрепляется: раскрытый список в окне записи растит
  // окно только вниз (запись 28.10 — окно не «прыгает» вверх, поле под курсором остаётся на месте).
  // Высота для центровки — без раскрытого списка (запоминается при открытии): если окно поменяли при открытом списке,
  // после его закрытия окно снова по центру (независимая проверка v11, п. 9)
  const baseHeight = new WeakMap();
  const anchor = (sheet) => {
    if (sheet.id === "search-sheet" && desktop.matches) {
      sheet.classList.remove("is-anchored");
      sheet.style.setProperty("--search-top", `${Math.max(0, document.querySelector(".header").getBoundingClientRect().bottom)}px`);
      return;
    }
    if (!desktop.matches || !sheet.open) {
      sheet.classList.remove("is-anchored");
      sheet.style.removeProperty("--sheet-top");
      return;
    }
    // полная высота содержимого (scrollHeight), а не урезанная max-height: окно открыли в низком окне браузера, потом его
    // увеличили — центровка всё равно верная (повторная независимая проверка v11, N6)
    if (!sheet.querySelector(".dropdown.is-open") || !baseHeight.has(sheet)) baseHeight.set(sheet, sheet.scrollHeight);
    const vh = document.documentElement.clientHeight;
    // место по центру считаем от высоты окна (getBoundingClientRect сдвинут анимацией появления sheet-in)
    const top = (vh - Math.min(baseHeight.get(sheet), vh - 48)) / 2;
    sheet.style.setProperty("--sheet-top", `${Math.max(24, Math.round(top))}px`);
    sheet.classList.add("is-anchored");
  };
  // Полоса прокрутки в окне (Windows): место под неё оставлено всегда (scrollbar-gutter в sheets.css) внутри правого поля —
  // поля не сужаются рывком, когда раскрытый список перестаёт помещаться (независимая проверка v11, п. 3), окно 520 и
  // симметрично. Ширину места меряем так же, как его оставляет браузер у окна (Chromium без полос — headless — тоже
  // оставляет место; повторная проверка, N1, N4)
  function measureGutter() {
    const probe = document.createElement("div");
    probe.className = "sheet-scrollbar-probe";
    probe.style.cssText = "position:absolute;top:-200px;width:100px;height:100px;overflow:auto;scrollbar-gutter:stable;visibility:hidden";
    document.body.append(probe);
    document.documentElement.style.setProperty("--sb-w", `${probe.offsetWidth - probe.clientWidth}px`);
    probe.remove();
  }
  measureGutter();
  window.addEventListener("resize", () => {
    measureGutter(); // масштаб страницы (Ctrl + «+») меняет ширину полосы в CSS-пикселях
    sheets.filter((s) => s.open).forEach(anchor);
  });
  window.addEventListener("scroll", () => {
    const searchSheet = sheets.find((sheet) => sheet.id === "search-sheet" && sheet.open);
    if (searchSheet && desktop.matches) anchor(searchSheet);
  }, { passive: true });

  const close = (sheet, restoreFocus = true) => {
    if (!sheet.open) return;
    sheet.close();
    anchor(sheet);
    document.body.classList.remove("is-locked");
    togglers(sheet.id).forEach((b) => b.setAttribute("aria-expanded", "false"));
    menuButton?.setAttribute("aria-expanded", "false");
    menuButton?.setAttribute("aria-label", "Меню");
    if (restoreFocus && opener && document.contains(opener)) opener.focus();
  };

  const open = (sheet, trigger) => {
    sheets.filter((s) => s !== sheet).forEach((s) => close(s, false));
    opener = trigger;
    if (desktop.matches) {
      if (sheet.id === "search-sheet") sheet.show();
      else sheet.showModal();
      anchor(sheet);
    } else {
      sheet.show();
      document.body.classList.add("is-locked");
    }
    togglers(sheet.id).forEach((b) => b.setAttribute("aria-expanded", "true"));
    if (!desktop.matches && menuButton) {
      menuButton.setAttribute("aria-expanded", "true");
      menuButton.setAttribute("aria-label", "Закрыть");
    }
    // Окна записи и звонка на телефоне и планшете (или на сенсорном экране): фокус — на само окно, а не в первое поле.
    // Иначе сразу выезжает клавиатура и закрывает форму, а iOS ставит курсор во время анимации появления окна —
    // курсор рисовался выше и левее поля (iPhone 17 Pro, 28.10). Клавиатура открывается касанием поля; с клавиатуры
    // Tab ведёт в первое поле. На desktop с мышью — как раньше, фокус в первое поле
    const touch = !desktop.matches || window.matchMedia("(hover: none) and (pointer: coarse)").matches;
    // первое настоящее поле: не скрытая ловушка для ботов cem_hp (tabindex -1). Раньше фокус попадал в неё — курсор стоял
    // в невидимом поле у левого верхнего края формы, а набранный текст уходил в ловушку и заявка считалась спамом
    const field = sheet.querySelector('input:not([type=checkbox]):not([name="cem_hp"]):not([tabindex="-1"]), .menu__link');
    if (touch && sheet.classList.contains("sheet--form")) {
      sheet.tabIndex = -1;
      sheet.focus({ preventScroll: true });
    } else (field || sheet).focus({ preventScroll: true });
  };

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-sheet-open]");
    // кнопка меню в шапке работает как «закрыть», пока открыт любой лист (как в макете записи)
    const openSheet = sheets.find((s) => s.open);
    if (trigger && openSheet && trigger.classList.contains("header__menu-btn")) {
      close(openSheet);
      return;
    }
    if (trigger) {
      const sheet = document.getElementById(trigger.dataset.sheetOpen);
      if (!sheet) return;
      event.preventDefault();
      if (sheet.open) close(sheet);
      else open(sheet, trigger);
      return;
    }
    if (event.target.closest("[data-sheet-close]")) {
      close(event.target.closest("dialog"));
      return;
    }
    if (openSheet?.id === "search-sheet" && desktop.matches && !openSheet.contains(event.target)) {
      close(openSheet, false);
    }
    // клик по подложке модального окна
    if (event.target instanceof HTMLDialogElement && event.target.classList.contains("sheet")) {
      const r = event.target.getBoundingClientRect();
      const inside = event.clientX >= r.left && event.clientX <= r.right && event.clientY >= r.top && event.clientY <= r.bottom;
      if (!inside) close(event.target);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const openSheet = sheets.find((s) => s.open);
    if (openSheet) {
      event.preventDefault();
      close(openSheet);
    }
  });

  sheets.forEach((sheet) => {
    sheet.addEventListener("cancel", (event) => {
      event.preventDefault();
      close(sheet);
    });
    // переход по якорю из меню закрывает лист
    $$("a[href^='#']", sheet).forEach((a) => a.addEventListener("click", () => close(sheet, false)));
  });

  // при смене раскладки лист закрывается, чтобы не оставить модальность в неверном режиме
  desktop.addEventListener("change", () => sheets.forEach((s) => close(s, false)));
}

return { initSheets };
})();

/* ---- components/disclosures.js ---- */
const __m_components_disclosures = (function () {
const { $$, slide } = __m_utils_helpers;

/* ---------- Раскрывашки (подменю мобильного меню) ---------- */
function initDisclosures() {
  $$("[data-disclosure]").forEach((button) => {
    const panel = document.getElementById(button.getAttribute("aria-controls"));
    button.addEventListener("click", () => {
      const expanded = button.getAttribute("aria-expanded") !== "true";
      button.setAttribute("aria-expanded", String(expanded));
      if (expanded) {
        panel.hidden = false;
        slide(panel, true);
      } else slide(panel, false, { done: () => (panel.hidden = true) });
    });
  });
}

return { initDisclosures };
})();

/* ---- components/dropdown-menu.js ---- */
const __m_components_dropdown_menu = (function () {
const { $$, reducedMotion } = __m_utils_helpers;

/* ---------- Выпадающие меню шапки ---------- */
function initDropdowns() {
  const items = $$("[data-dropdown]");
  const setOpen = (item, state) => {
    const dropdown = item.querySelector(".nav__dropdown");
    item.querySelector("button").setAttribute("aria-expanded", String(state));
    const wasHidden = dropdown.hidden;
    dropdown.hidden = !state;
    if (state && wasHidden && !reducedMotion.matches && typeof dropdown.animate === "function") {
      dropdown.animate([{ opacity: 0, transform: "translateY(-6px)" }, { opacity: 1, transform: "none" }], { duration: 180, easing: "ease-out" });
    }
  };

  items.forEach((item) => {
    const button = item.querySelector("button");
    let timer;
    button.addEventListener("click", () => {
      const state = button.getAttribute("aria-expanded") !== "true";
      items.forEach((i) => setOpen(i, false));
      setOpen(item, state);
    });
    item.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse") return;
      clearTimeout(timer);
      items.filter((i) => i !== item).forEach((i) => setOpen(i, false));
      setOpen(item, true);
    });
    item.addEventListener("pointerleave", (e) => {
      if (e.pointerType === "mouse") timer = setTimeout(() => setOpen(item, false), 150);
    });
    item.addEventListener("focusout", (e) => {
      if (!item.contains(e.relatedTarget)) setOpen(item, false);
    });
    item.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && button.getAttribute("aria-expanded") === "true") {
        setOpen(item, false);
        button.focus();
      }
    });
  });

  document.addEventListener("click", (e) => items.forEach((item) => !item.contains(e.target) && setOpen(item, false)));
}

return { initDropdowns };
})();

/* ---- components/directions.js ---- */
const __m_components_directions = (function () {
const { $$, desktop, slide } = __m_utils_helpers;

/* ---------- Направления: табы (≥1280) / аккордеон (<1280) ---------- */
function initDirections() {
  $$("[data-directions]").forEach((root) => {
    const tabs = $$(".directions__tab", root);
    const panels = tabs.map((t) => document.getElementById(t.getAttribute("aria-controls")));
    $$(".dir-grid", root).forEach((grid) => {
      const rows = Math.max(...$$(".dir-grid__col", grid).map((column) => column.children.length));
      grid.style.setProperty("--dir-rows", rows);
    });
    const set = (i, state, animate = false) => {
      tabs[i].setAttribute("aria-expanded", String(state));
      const panel = panels[i];
      if (!animate) {
        panel.getAnimations().forEach((a) => a.id === "slide" && a.cancel());
        panel.style.removeProperty("overflow");
        panel.hidden = !state;
        return;
      }
      const gap = parseFloat(getComputedStyle(panel.parentElement).rowGap) || 0;
      if (state) {
        panel.hidden = false;
        slide(panel, true, { gap });
      } else slide(panel, false, { gap, done: () => (panel.hidden = true) });
    };
    const select = (index) => tabs.forEach((_, i) => set(i, i === index));

    // desktop: всегда одна открытая вкладка; mobile: по умолчанию всё свёрнуто (как в макете)
    const sync = () => {
      if (desktop.matches) {
        const current = tabs.findIndex((t) => t.getAttribute("aria-expanded") === "true");
        select(Math.max(current, 0));
      } else {
        tabs.forEach((_, i) => set(i, root.dataset.defaultOpen === String(i)));
      }
    };

    tabs.forEach((tab, i) => {
      tab.addEventListener("click", () => {
        if (desktop.matches) select(i);
        else set(i, tab.getAttribute("aria-expanded") !== "true", true);
      });
      tab.addEventListener("keydown", (e) => {
        if (!desktop.matches) return;
        const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (step) {
          e.preventDefault();
          const next = (i + step + tabs.length) % tabs.length;
          select(next);
          tabs[next].focus();
        }
      });
    });

    sync();
    root.dataset.ready = ""; // снимает CSS-заглушку «свёрнуто до скрипта» (directions.css)
    desktop.addEventListener("change", sync);
  });

  // Взрослым / Детям
  $$("[data-audience]").forEach((button) => {
    button.addEventListener("click", () => {
      const group = button.closest(".directions__panel");
      $$("[data-audience]", group).forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
      $$("[data-audience-panel]", group).forEach((p) => (p.hidden = p.dataset.audiencePanel !== button.dataset.audience));
    });
  });
}

return { initDirections };
})();

/* ---- slider/carousels.js ---- */
const __m_slider_carousels = (function () {
const { $$, desktop, reducedMotion, scrollBehavior } = __m_utils_helpers;

/* ---------- Ленты: стрелки, точки ---------- */
function initCarousels() {
  $$("[data-carousel]").forEach((root) => {
    const track = root.querySelector("[data-carousel-track]");
    if (!track) return;
    const prev = root.querySelector("[data-carousel-prev]");
    const next = root.querySelector("[data-carousel-next]");
    const dotsBox = root.querySelector("[data-carousel-dots]");
    const behavior = () => root.dataset.carouselBehavior === "instant" ? "instant" : scrollBehavior();
    const visibleItems = () => Array.from(track.children).filter((el) => el.offsetParent !== null || el.getClientRects().length);
    let dots = [];

    const buildDots = () => {
      if (!dotsBox) return;
      const count = visibleItems().length;
      if (dots.length === count) return;
      dotsBox.replaceChildren();
      dots = Array.from({ length: count }, () => {
        const dot = document.createElement("span");
        dot.className = "carousel__dot";
        dotsBox.append(dot);
        return dot;
      });
    };

    const hasFocusable = Boolean(track.querySelector("a, button, input"));
    // лента без интерактивных карточек должна прокручиваться с клавиатуры — даём ей имя и фокус
    if (!hasFocusable && !track.hasAttribute("aria-label")) {
      track.setAttribute("aria-label", `${root.querySelector("h2, h3")?.textContent.trim() || "Лента"}: прокрутка`);
    }

    const step = () => {
      const items = visibleItems();
      return items[1] ? items[1].offsetLeft - items[0].offsetLeft : track.clientWidth;
    };

    const update = () => {
      buildDots();
      // Cases and symptoms share paint-only gutters for the card shadows.
      // Keep cards outside its content window from appearing in those gutters.
      // Geometry stays in the scroll flow, so snapping, arrows and dragging work.
      if (track.classList.contains("cases__track") || track.classList.contains("page-symptoms__track")) {
        const desktopCases = desktop.matches;
        const bounds = track.getBoundingClientRect();
        const style = getComputedStyle(track);
        const left = bounds.left + parseFloat(style.paddingLeft);
        const right = bounds.right - parseFloat(style.paddingRight);
        const items = Array.from(track.children);
        const lastVisible = Math.min(items.length - 1, track.classList.contains("page-symptoms__track") ? 3 : 1);
        const pairWidth = lastVisible > 0
          ? items[lastVisible].getBoundingClientRect().right - items[0].getBoundingClientRect().left
          : items[0]?.getBoundingClientRect().width || 0;
        const paintGutter = desktopCases && pairWidth <= right - left + 1;
        track.classList.toggle("has-shadow-gutter", paintGutter);
        items.forEach((item) => {
          const rect = item.getBoundingClientRect();
          const outside = rect.right <= left + 1 || rect.left >= right - 1;
          if (paintGutter && outside && !item.contains(document.activeElement)) item.style.visibility = "hidden";
          else item.style.removeProperty("visibility");
        });
      }
      const max = track.scrollWidth - track.clientWidth;
      const scrollable = max > 1 && getComputedStyle(track).overflowX !== "visible";
      if (prev) prev.disabled = !scrollable || track.scrollLeft <= 1;
      if (next) next.disabled = !scrollable || track.scrollLeft >= max - 1;
      const last = dots.length - 1;
      const index = track.scrollLeft >= max - 1 && scrollable ? last : Math.round(track.scrollLeft / Math.max(step(), 1));
      dots.forEach((d, k) => d.classList.toggle("carousel__dot--active", k === Math.min(index, last)));
      if (dotsBox) dotsBox.hidden = !scrollable;
      if (!hasFocusable) {
        if (scrollable) track.tabIndex = 0;
        else track.removeAttribute("tabindex");
      }
    };

    let moveToken = 0;
    const moveTo = (left) => {
      const token = ++moveToken;
      const start = track.scrollLeft;
      const target = Math.max(0, Math.min(left, track.scrollWidth - track.clientWidth));
      const mode = behavior();
      track.scrollTo({ left: target, behavior: mode });
      if (mode === "instant" || Math.abs(target - start) < 1) { update(); return; }
      // Some Chromium configurations fail to start a native smooth scroll.
      // Keep the normal animation when it starts; otherwise complete the same
      // command without leaving the arrows unresponsive. A new gesture cancels it.
      setTimeout(() => {
        if (token !== moveToken || Math.abs(track.scrollLeft - start) >= 1) return;
        track.scrollTo({ left: target, behavior: "instant" });
        update();
      }, 160);
    };
    const go = (dir) => moveTo(track.scrollLeft + dir * step());
    prev?.addEventListener("click", () => go(-1));
    next?.addEventListener("click", () => go(1));

    // Фокус с клавиатуры на карточке за краем ленты: браузер с scroll-snap оставляет её почти скрытой
    // (Chromium: видно 44 px из 304) — выравниваем карточку по началу ленты, как при листании стрелкой.
    track.addEventListener("focusin", (e) => {
      const item = Array.from(track.children).find((el) => el.contains(e.target));
      if (!item || getComputedStyle(track).overflowX === "visible") return;
      requestAnimationFrame(() => {
        const t = track.getBoundingClientRect(), r = item.getBoundingClientRect();
        const pad = parseFloat(getComputedStyle(track).scrollPaddingLeft) || 0;
        if (r.left >= t.left + pad - 1 && r.right <= t.right + 1) return;
        moveTo(track.scrollLeft + r.left - t.left - pad);
      });
    });

    // Перетаскивание мышью (обратная связь 27.10: «слайдеры должны листаться мышкой»). Палец и тачпад листают ленту сами;
    // для мыши — сдвиг за курсором без привязки, по отпусканию — доводка к ближайшей карточке; клик после перетаскивания гасится.
    let drag = null;
    let justDragged = false;
    const canDrag = () => getComputedStyle(track).overflowX !== "visible" && track.scrollWidth - track.clientWidth > 1;
    const syncDraggable = () => track.classList.toggle("is-draggable", canDrag());
    track.addEventListener("pointerdown", (e) => {
      moveToken++;
      justDragged = false;
      if (e.pointerType !== "mouse" || e.button !== 0 || !canDrag()) return;
      drag = { id: e.pointerId, x: e.clientX, left: track.scrollLeft, moved: false };
    });
    track.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      if (!drag.moved) {
        if (Math.abs(dx) < 6) return;
        drag.moved = true;
        if (track.classList.contains("cases__track") && track.contains(document.activeElement)) {
          track.tabIndex = -1;
          track.focus({ preventScroll: true });
        }
        track.setPointerCapture(e.pointerId);
        track.classList.add("is-dragging");
      }
      track.scrollLeft = drag.left - dx;
    });
    let release;
    const endDrag = () => {
      if (!drag) return;
      const { moved, left } = drag;
      drag = null;
      if (!moved) return;
      justDragged = true;
      const items = visibleItems();
      const pad = parseFloat(getComputedStyle(track).scrollPaddingLeft) || 0;
      const base = track.getBoundingClientRect().left + pad;
      const offsets = items.map((item) => item.getBoundingClientRect().left - base);
      const shift = track.scrollLeft - left; // > 0 — тянули влево (вперёд)
      // протянули заметно (> 40 px) — к следующей карточке в сторону жеста, иначе — к ближайшей
      let d = offsets.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a), Infinity);
      if (shift > 40) d = Math.min(...offsets.filter((o) => o > 1), d > 0 ? d : Infinity);
      else if (shift < -40) d = Math.max(...offsets.filter((o) => o < -1), d < 0 ? d : -Infinity);
      if (!Number.isFinite(d)) d = 0;
      const target = track.scrollLeft + d;
      const max = track.scrollWidth - track.clientWidth;
      moveTo(Math.max(0, Math.min(target, max)));
      clearTimeout(release);
      release = setTimeout(() => track.classList.remove("is-dragging"), reducedMotion.matches ? 0 : 450);
    };
    track.addEventListener("pointerup", endDrag);
    track.addEventListener("pointercancel", endDrag);
    track.addEventListener("click", (e) => {
      if (!justDragged) return;
      e.preventDefault();
      e.stopPropagation();
      justDragged = false;
    }, true);
    track.addEventListener("dragstart", (e) => e.preventDefault());
    track.addEventListener("wheel", () => { moveToken++; }, { passive: true });
    new ResizeObserver(syncDraggable).observe(track);

    let frame;
    track.addEventListener("scroll", () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    }, { passive: true });
    new ResizeObserver(update).observe(track);
    if (track.matches('.cases__track,.page-symptoms__track')) desktop.addEventListener('change', update);
    update();
  });
}

return { initCarousels };
})();

/* ---- components/infrastructure.js ---- */
const __m_components_infrastructure = (function () {
const { $$, desktop } = __m_utils_helpers;

/* ---------- Инфраструктура: вертикальные табы (≥1280) ---------- */
function initInfrastructure() {
  $$("[data-infra]").forEach((root) => {
    const tabs = $$('[role="tab"]', root);
    const slides = tabs.map((t) => document.getElementById(t.getAttribute("aria-controls")));
    const select = (index, focus) => {
      tabs.forEach((tab, i) => {
        const active = i === index;
        tab.setAttribute("aria-selected", String(active));
        tab.tabIndex = active ? 0 : -1;
        slides[i].classList.toggle("is-active", active);
      });
      if (focus) tabs[index].focus();
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener("click", () => select(i));
      tab.addEventListener("pointerenter", (event) => {
        if (desktop.matches && event.pointerType === "mouse" && window.matchMedia("(hover: hover)").matches) select(i);
      });
      tab.addEventListener("keydown", (e) => {
        const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
        if (step) {
          e.preventDefault();
          select((i + step + tabs.length) % tabs.length, true);
        } else if (e.key === "Home" || e.key === "End") {
          e.preventDefault();
          select(e.key === "Home" ? 0 : tabs.length - 1, true);
        }
      });
    });
    // на mobile слайды — лента; роль tabpanel там не нужна
    const syncRoles = () => slides.forEach((s) => (desktop.matches ? s.setAttribute("role", "tabpanel") : s.removeAttribute("role")));
    syncRoles();
    desktop.addEventListener("change", syncRoles);
  });
}

return { initInfrastructure };
})();

/* ---- components/facts.js ---- */
const __m_components_facts = (function () {
const { $$ } = __m_utils_helpers;

/* ---------- Интересный факт ---------- */
function initFacts() {
  $$("[data-facts]").forEach((root) => {
    const facts = $$("[data-fact]", root);
    const dots = $$("[data-fact-dots] i", root);
    let current = Math.max(0, facts.findIndex((f) => !f.hidden));
    const show = (dir) => {
      facts[current].hidden = true;
      current = (current + dir + facts.length) % facts.length;
      facts[current].hidden = false;
      dots.forEach((d, i) => d.classList.toggle("is-active", i === current));
    };
    dots[current]?.classList.add("is-active");
    root.querySelector("[data-fact-prev]").addEventListener("click", () => show(-1));
    root.querySelector("[data-fact-next]").addEventListener("click", () => show(1));
  });
}

return { initFacts };
})();

/* ---- components/body-map.js ---- */
const __m_components_body_map = (function () {
const { $$, desktop, scrollBehavior } = __m_utils_helpers;

/* ---------- Карта симптомов: подсказка у точки ---------- */
function initBodyMap() {
  $$("[data-body-map]").forEach((root) => {
    // свечение под иллюстрацией лежит вне ленты — сдвигаем его вместе с лентой (assistant.css, .body-map::before)
    const scroller = root.querySelector(".body-map__scroll");
    if (scroller) {
      let raf;
      scroller.addEventListener("scroll", () => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => root.style.setProperty("--map-scroll", `${scroller.scrollLeft}px`));
      }, { passive: true });
    }
    const popover = root.querySelector(".symptom-popover");
    const title = popover.querySelector(".symptom-popover__title");
    const list = popover.querySelector("[data-popover-list]");
    let active = null;

    const close = (returnFocus) => {
      if (!active) return;
      active.setAttribute("aria-expanded", "false");
      popover.hidden = true;
      if (returnFocus) active.focus();
      active = null;
    };

    const position = (button) => {
      // позиция — у точки, с удержанием внутри холста
      const canvas = popover.parentElement;
      const point = button.parentElement;
      popover.hidden = false;
      const maxX = Math.max(0, canvas.clientWidth - popover.offsetWidth);
      popover.style.setProperty("--px", `${Math.max(0, Math.min(point.offsetLeft + 2, maxX))}px`);
      popover.style.setProperty("--py", `${point.offsetTop + 15}px`);
      button.setAttribute("aria-expanded", "true");
      popover.hidden = false;
      // у нижних точек подсказка открывается вверх — не выходит за холст (на mobile лента карты обрезает всё ниже холста)
      if (point.offsetTop + 15 + popover.offsetHeight > canvas.clientHeight) {
        popover.style.setProperty("--py", `${Math.max(0, point.offsetTop + button.offsetHeight - 15 - popover.offsetHeight)}px`);
      }
      // на телефоне видна только часть холста (карта листается вбок): подсказка сдвигается внутрь видимой части ленты,
      // с полем 8 от края экрана — на 320 у точек справа она уходила за край на 7–38 px
      if (scroller && scroller.scrollWidth > scroller.clientWidth + 1) {
        const vis = scroller.getBoundingClientRect();
        const edgeL = Math.max(vis.left, 0) + 8;
        const edgeR = Math.min(vis.right, document.documentElement.clientWidth) - 8;
        const r = popover.getBoundingClientRect();
        let shift = r.right > edgeR ? edgeR - r.right : 0;
        if (r.left + shift < edgeL) shift = edgeL - r.left;
        if (shift) {
          const px = parseFloat(popover.style.getPropertyValue("--px")) + shift;
          popover.style.setProperty("--px", `${Math.max(0, Math.min(px, maxX))}px`);
        }
      }
    };

    const open = (button, focus = true) => {
      if (active === button) return;
      close(false);
      active = button;
      const name = button.dataset.symptom;
      title.textContent = name;
      const tpl = root.querySelector(`template[data-symptom-content="${CSS.escape(name)}"]`);
      if (tpl) list.replaceChildren(tpl.content.cloneNode(true));
      else {
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.className = "symptom-popover__link ul";
        a.href = "#";
        a.textContent = "Возможные причины и врачи";
        li.append(a);
        list.replaceChildren(li);
      }
      position(button);
      if (focus) {
        popover.querySelector("a, button").focus({ preventScroll: true });
        // по вертикали подсказка целиком на экране: страница доезжает так, чтобы она не уходила под таб-бар и за низ экрана
        // (scroll-padding страницы учитывает шапку и таб-бар). Только по действию пользователя — не при открытии
        // подсказки «Колит сердце» на desktop при загрузке (повторная независимая проверка, N2)
        popover.scrollIntoView({ block: "nearest", inline: "nearest", behavior: scrollBehavior() });
      }
    };

    $$("[data-symptom]", root).forEach((button) => {
      button.addEventListener("pointerenter", (event) => {
        if (desktop.matches && event.pointerType === "mouse" && window.matchMedia("(hover: hover)").matches && !popover.contains(document.activeElement)) open(button, false);
      });
      button.addEventListener("click", (event) => {
        const mouseHover = desktop.matches && event.pointerType === "mouse" && window.matchMedia("(hover: hover)").matches;
        if (active === button && !mouseHover) close(true);
        else open(button);
      });
    });
    popover.querySelector("[data-popover-close]").addEventListener("click", () => close(true));
    // как в макете: на desktop подсказка «Колит сердце» показана сразу (без переноса фокуса)
    const preset = root.dataset.defaultSymptom && root.querySelector(`[data-symptom="${CSS.escape(root.dataset.defaultSymptom)}"]`);
    if (preset && desktop.matches) requestAnimationFrame(() => open(preset, false));
    popover.addEventListener("keydown", (e) => e.key === "Escape" && close(true));
    root.addEventListener("keydown", (e) => e.key === "Escape" && active === e.target && close(true));
    document.addEventListener("click", (e) => {
      if (active && !popover.contains(e.target) && !e.target.closest("[data-symptom]")) close(false);
    });

    new ResizeObserver(() => {
      if (active && !popover.hidden) position(active);
    }).observe(root);

    // Клавиатура: фокус ушёл с подсказки и её точки — подсказка закрывается (иначе она перекрывает
    // соседние точки, WCAG 2.4.11); Tab с последнего элемента подсказки ведёт к следующей точке, а не за карту.
    const points = $$("[data-symptom]", root);
    document.addEventListener("focusin", (e) => {
      if (active && e.target !== active && !popover.contains(e.target)) close(false);
    });
    popover.addEventListener("keydown", (e) => {
      if (e.key !== "Tab" || !active) return;
      const items = $$("a[href], button", popover).filter((el) => el.offsetParent !== null);
      if (e.shiftKey && e.target === items[0]) { e.preventDefault(); active.focus(); return; }
      const next = points[points.indexOf(active) + 1];
      if (!e.shiftKey && e.target === items[items.length - 1] && next) { e.preventDefault(); next.focus(); }
    });
  });
}

return { initBodyMap };
})();

/* ---- components/faq.js ---- */
const __m_components_faq = (function () {
const { $$, slide } = __m_utils_helpers;

/* ---------- FAQ: на desktop по 4 вопроса, стрелки листают страницы ---------- */
function initFaq() {
  $$("[data-faq], [data-faq-accordion]").forEach((root) => {
    const items = $$("[data-faq-item]", root);
    const prev = root.querySelector("[data-faq-prev]");
    const next = root.querySelector("[data-faq-next]");
    const mobile = window.matchMedia('(max-width:1099.98px)');
    const pageSize = () => Math.max(1, Number(mobile.matches ? root.dataset.faqMobilePageSize : root.dataset.faqPageSize) || 6);
    let perPage = pageSize();
    let page = 0;
    const render = () => {
      items.forEach((item, i) => item.classList.toggle("is-off-page", Math.floor(i / perPage) !== page));
      prev.disabled = page === 0;
      next.disabled = page >= Math.ceil(items.length / perPage) - 1;
    };
    // ответ выезжает и заезжает плавно; стрелка поворачивается сразу (is-closing — ответ ещё виден, но вопрос уже закрыт)
    items.forEach((item) => {
      const answer = item.querySelector("[data-faq-answer]") || item.querySelector(".faq-item__a");
      item.querySelector("summary").addEventListener("click", (e) => {
        if (!answer) return;
        e.preventDefault();
        if (item.open && !item.classList.contains("is-closing")) {
          item.classList.add("is-closing");
          slide(answer, false, { done: () => { item.open = false; item.classList.remove("is-closing"); } });
        } else {
          item.classList.remove("is-closing");
          item.open = true;
          slide(answer, true);
        }
      });
    });
    if (!prev || !next) return;
    prev.addEventListener("click", () => { page = Math.max(0, page - 1); render(); });
    next.addEventListener("click", () => { page = Math.min(Math.ceil(items.length / perPage) - 1, page + 1); render(); });
    mobile.addEventListener('change', () => { const first = page * perPage; perPage = pageSize(); page = Math.floor(first / perPage); render(); });
    render();
  });
}

return { initFaq };
})();

/* ---- components/select.js ---- */
const __m_components_select = (function () {
const { $$, reducedMotion, scrollBehavior, slide } = __m_utils_helpers;

/* ---------- Выпадающий список (кит «Формы» 3272:6294): кнопка + панель с поиском и списком ----------
   Без JS работает нативный <select>. Скрипт прячет его (значение и отправка формы — через него же) и строит
   доступный список: кнопка aria-expanded, поле поиска, role="listbox" с aria-activedescendant; ↑↓, Enter, Esc, Home/End. */
let selectSeq = 0;
function initSelects() {
  $$("[data-select]").forEach((wrap) => {
    const native = wrap.querySelector("select");
    if (!native) return;
    const id = `dd-${++selectSeq}`;
    const label = wrap.querySelector("label")?.textContent.trim() || "Список";
    const placeholder = native.options[0]?.value === "" ? native.options[0].textContent : label;
    const options = Array.from(native.options).filter((o) => o.value !== "" || o.textContent.trim() !== placeholder);
    const withSearch = options.length > 6;

    const root = document.createElement("div");
    root.className = "dropdown";
    root.innerHTML =
      `<button class="dropdown__toggle" type="button" aria-haspopup="listbox" aria-expanded="false" aria-controls="${id}-panel">` +
      `<span class="dropdown__value"></span><svg class="dropdown__chevron" aria-hidden="true" focusable="false"><use href="#i-chevron-down"></use></svg></button>` +
      `<div class="dropdown__panel" id="${id}-panel" hidden>` +
      (withSearch ? `<input class="dropdown__search" type="search" placeholder="Поиск" autocomplete="off" aria-label="Поиск: ${label.toLowerCase()}" aria-controls="${id}-list" aria-autocomplete="list">` : "") +
      `<ul class="dropdown__list" role="listbox" id="${id}-list" aria-label="${label}"></ul>` +
      `<p class="dropdown__empty" hidden>Ничего не найдено</p></div>`;
    const toggle = root.querySelector(".dropdown__toggle");
    const value = root.querySelector(".dropdown__value");
    const panel = root.querySelector(".dropdown__panel");
    const search = root.querySelector(".dropdown__search");
    const list = root.querySelector(".dropdown__list");
    const empty = root.querySelector(".dropdown__empty");
    const items = options.map((o, i) => {
      const li = document.createElement("li");
      li.className = "dropdown__option";
      li.id = `${id}-o${i}`;
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", String(o.selected && o.value !== ""));
      li.textContent = o.textContent;
      li.dataset.value = o.value || o.textContent;
      list.append(li);
      return li;
    });
    const labelEl = wrap.querySelector("label");
    if (labelEl) {
      labelEl.id ||= `${id}-label`;
      value.id = `${id}-value`;
      toggle.setAttribute("aria-labelledby", `${labelEl.id} ${value.id}`);
    } else toggle.setAttribute("aria-label", label);
    const render = () => {
      const chosen = native.value ? native.options[native.selectedIndex].textContent : "";
      value.textContent = chosen || placeholder;
      root.classList.toggle("dropdown--filled", Boolean(chosen));
    };
    render();
    native.tabIndex = -1;
    native.setAttribute("aria-hidden", "true");
    wrap.classList.add("select--enhanced");
    wrap.append(root);

    let active = -1;
    let isOpen = false;
    // Открыли касанием — фокус на список, а не в поле поиска: иначе на телефоне сразу выезжает клавиатура
    // (а iOS ещё и увеличивает страницу у поля 14 px). Поиск остаётся — его можно нажать. С клавиатуры — фокус в поиск.
    let viaTouch = false;
    let host = search || list;
    const visible = () => items.filter((li) => !li.hidden);
    const setActive = (li) => {
      items.forEach((x) => x.classList.toggle("is-active", x === li));
      active = items.indexOf(li);
      [search, list].forEach((el) => el && el !== host && el.removeAttribute("aria-activedescendant"));
      if (li) {
        host.setAttribute("aria-activedescendant", li.id);
        li.scrollIntoView({ block: "nearest" });
      } else host.removeAttribute("aria-activedescendant");
    };
    // Запись 28.10: список «дёргается» — теперь панель выезжает и заезжает плавно (slide), а кнопка плавно меняет
    // высоту и поле сверху (form.css, transition) — вместе без скачка
    const open = () => {
      if (isOpen) return;
      isOpen = true;
      panel.hidden = false;
      panel.inert = false;
      root.classList.add("is-open");
      toggle.setAttribute("aria-expanded", "true");
      host = search && !viaTouch ? search : list;
      if (search) { search.value = ""; filter(); }
      const current = items.find((li) => li.getAttribute("aria-selected") === "true");
      setActive(current || null);
      host.focus({ preventScroll: true });
      slide(panel, true, { done: () => root.scrollIntoView({ block: "nearest", behavior: scrollBehavior() }) });
      // лист или окно докручивается к списку одновременно с раскрытием, а не вторым движением после него (независимая
      // проверка v11, п. 8): прокрутка к невидимой метке конечного размера списка
      if (slide.last && !reducedMotion.matches) {
        const mark = document.createElement("span");
        const toggleOpen = parseFloat(getComputedStyle(root).getPropertyValue("--dd-open-h")) || 0; // высота открытой кнопки (form.css)
        const h = toggleOpen + parseFloat(slide.last.height) + parseFloat(slide.last.marginTop) + parseFloat(slide.last.marginBottom);
        mark.style.cssText = `position:absolute;top:0;left:0;width:1px;height:${h}px;visibility:hidden;pointer-events:none`;
        root.append(mark);
        mark.scrollIntoView({ block: "nearest", behavior: scrollBehavior() });
        mark.remove();
      }
    };
    const close = (focusToggle) => {
      if (!isOpen) return;
      isOpen = false;
      root.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
      setActive(null);
      if (focusToggle) toggle.focus();
      panel.inert = true; // пока заезжает — не кликается и не в фокусе
      slide(panel, false, { done: () => (panel.hidden = true) });
    };
    const choose = (li) => {
      items.forEach((x) => x.setAttribute("aria-selected", String(x === li)));
      native.value = li.dataset.value;
      native.dispatchEvent(new Event("change", { bubbles: true }));
      render();
      close(true);
    };
    const filter = () => {
      const q = search.value.trim().toLowerCase();
      items.forEach((li) => (li.hidden = Boolean(q) && !li.textContent.toLowerCase().includes(q)));
      empty.hidden = visible().length > 0;
      setActive(visible()[0] && q ? visible()[0] : null);
    };
    // Прокручиваемый список доступен с клавиатуры (axe scrollable-region-focusable): Tab из поиска ведёт на список,
    // на нём работают ↑↓ Home End Enter Esc. Касанием список открывается с фокусом на нём.
    list.tabIndex = 0;
    list.addEventListener("focus", () => {
      if (host === list) return;
      host = list;
      setActive(items[active] && !items[active].hidden ? items[active] : visible()[0] || null);
    });

    toggle.addEventListener("pointerdown", (e) => (viaTouch = e.pointerType === "touch"));
    toggle.addEventListener("click", (e) => {
      if (e.detail === 0) viaTouch = false; // Enter / пробел на кнопке
      isOpen ? close(true) : open();
    });
    toggle.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); viaTouch = false; open(); }
    });
    search?.addEventListener("focus", () => {
      if (host === search) return;
      host = search; // нажали на поиск после открытия касанием — активный пункт теперь ведёт поле
      setActive(items[active] || null);
    });
    search?.addEventListener("input", filter);
    list.addEventListener("click", (e) => {
      const li = e.target.closest(".dropdown__option");
      if (li) choose(li);
    });
    list.addEventListener("pointermove", (e) => {
      const li = e.target.closest(".dropdown__option");
      if (li && items.indexOf(li) !== active) setActive(li);
    });
    panel.addEventListener("keydown", (e) => {
      const vis = visible();
      const pos = vis.indexOf(items[active]);
      if (e.key === "ArrowDown") { e.preventDefault(); setActive(vis[Math.min(vis.length - 1, pos + 1)] || vis[0]); }
      else if (e.key === "ArrowUp") { e.preventDefault(); setActive(vis[Math.max(0, pos - 1)] || vis[0]); }
      else if (e.key === "Home" && host === list) { e.preventDefault(); setActive(vis[0]); }
      else if (e.key === "End" && host === list) { e.preventDefault(); setActive(vis[vis.length - 1]); }
      else if (e.key === "Enter") { e.preventDefault(); if (items[active] && !items[active].hidden) choose(items[active]); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(true); }
    });
    // закрывается, когда фокус ушёл за пределы списка (Tab с последнего элемента, клик снаружи)
    root.addEventListener("focusout", (e) => { if (!root.contains(e.relatedTarget)) close(false); });
    document.addEventListener("click", (e) => { if (!root.contains(e.target)) close(false); });
    native.form?.addEventListener("reset", () => requestAnimationFrame(render));
  });
}

return { initSelects };
})();

/* ---- components/video.js ---- */
const __m_components_video = (function () {
const { $$ } = __m_utils_helpers;

/* ---------- Видео о центре: кнопка ▶ открывает окно с родным плеером ---------- */
function initVideo() {
  $$("[data-video-open]").forEach((button) => {
    const dialog = document.getElementById(button.dataset.videoOpen);
    const video = dialog?.querySelector("video");
    if (!dialog || !video) return;
    const close = () => { video.pause(); dialog.close(); };
    button.addEventListener("click", () => {
      if (video.dataset.poster && !video.getAttribute("poster")) video.poster = video.dataset.poster; // постер — только при открытии
      dialog.showModal();
      video.play().catch(() => {});
    });
    dialog.querySelector("[data-video-close]")?.addEventListener("click", close);
    dialog.addEventListener("click", (e) => { if (e.target === dialog) close(); }); // клик по затемнению
    dialog.addEventListener("cancel", (event) => { event.preventDefault(); close(); });
    dialog.addEventListener("close", () => video.pause());
  });
}

return { initVideo };
})();

/* ---- validate/form-validation.js ---- */
const __m_validate_form_validation = (function () {
const { $$ } = __m_utils_helpers;

/* ---------- Формы: маска телефона, валидация, отправка ---------- */
const MESSAGES = {
  valueMissing: "Заполните поле",
  typeMismatch: "Проверьте формат e-mail",
  tooShort: "Введите номер полностью",
  consent: "Нужно согласие на обработку персональных данных",
  privacy: "Примите Политику конфиденциальности",
};

function formatPhone(value) {
  let digits = value.replace(/\D/g, "");
  if (!digits) return "";
  if (digits[0] === "8") digits = "7" + digits.slice(1);
  if (digits[0] !== "7") digits = "7" + digits;
  const p = digits.slice(1, 11);
  let out = "+7";
  if (p.length) out += " (" + p.slice(0, 3);
  if (p.length >= 3) out += ")";
  if (p.length > 3) out += " " + p.slice(3, 6);
  if (p.length > 6) out += "-" + p.slice(6, 8);
  if (p.length > 8) out += "-" + p.slice(8, 10);
  return out;
}

function fieldError(field) {
  if (field.type === "checkbox") return field.checked ? "" : (field.name === "privacy_consent" ? MESSAGES.privacy : MESSAGES.consent);
  if (field.validity.valueMissing) return MESSAGES.valueMissing;
  if (field.validity.typeMismatch) return MESSAGES.typeMismatch;
  if ("phoneMask" in field.dataset && field.value && field.value.replace(/\D/g, "").length < 11) return MESSAGES.tooShort;
  return "";
}

function showError(field, message) {
  const wrapper = field.closest(".field, .checkbox");
  const error = document.getElementById(`${field.id}-error`);
  wrapper.classList.toggle(field.type === "checkbox" ? "checkbox--invalid" : "field--invalid", Boolean(message));
  field.setAttribute("aria-invalid", String(Boolean(message)));
  if (error) {
    error.textContent = message;
    error.hidden = !message;
  }
}

function initForms() {
  $$("[data-phone-mask]").forEach((input) => input.addEventListener("input", () => (input.value = formatPhone(input.value))));

  $$("[data-form]").forEach((form) => {
    const fields = $$("input[required], textarea[required], input[data-phone-mask]", form);
    const submit = form.querySelector('[type="submit"]');
    const formError = form.querySelector("[data-form-error]");

    fields.forEach((field) => {
      field.addEventListener("blur", () => {
        if (field.value || field.type === "checkbox") showError(field, fieldError(field));
      });
      field.addEventListener(field.type === "checkbox" ? "change" : "input", () => {
        if (field.getAttribute("aria-invalid") === "true") showError(field, fieldError(field));
      });
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (submit.getAttribute("aria-busy") === "true") return;
      let firstInvalid = null;
      fields.forEach((field) => {
        const message = fieldError(field);
        showError(field, message);
        if (message && !firstInvalid) firstInvalid = field;
      });
      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      submit.setAttribute("aria-busy", "true");
      formError.hidden = true;
      // Ловушка для ботов: скрытое поле cem_hp заполняют только роботы — показываем «успех», ничего не отправляя.
      // Сервер обязан повторить эту проверку и валидацию полей: клиентская — только для удобства.
      const isBot = Boolean(form.elements.cem_hp && form.elements.cem_hp.value);
      try {
        if (isBot) throw new Error("Не удалось принять заявку.");
        const response = await fetch(form.action, { method: "POST", body: new FormData(form), credentials: "same-origin", headers: { Accept: "application/json" } });
        const result = await response.json();
        if (!response.ok || result.ok !== true) throw new Error(result.message || "Не удалось сохранить заявку.");
        const success = document.getElementById("form-success").content.firstElementChild.cloneNode(true);
        // Плашка ложится поверх формы, а форма остаётся в раскладке (содержимое скрыто, form.css .form--sent):
        // место, внешние отступы, ячейка сетки и высота — как у формы на любой ширине, в том числе после поворота
        // экрана; страница под ней не сдвигается (проверка — tools/interactions.cjs)
        form.classList.add("form--sent");
        form.append(success);
        success.focus({ preventScroll: true });
        // сообщение целиком на экране: сначала кнопка, потом знак (знак важнее); на mobile — не под таб-баром
        // (scroll-padding у страницы и листа); в низком листе (телефон в альбомной ориентации) — не пустое поле плашки
        success.querySelector("[data-form-again]")?.scrollIntoView({ block: "nearest", behavior: "instant" });
        [...success.children].find((el) => el.getClientRects().length)?.scrollIntoView({ block: "nearest", behavior: "instant" }); // знак (на очень низком экране он скрыт — тогда заголовок)
        success.querySelector("[data-form-again]")?.addEventListener("click", () => {
          form.reset();
          $$(".field--invalid, .checkbox--invalid", form).forEach((w) => w.classList.remove("field--invalid", "checkbox--invalid"));
          $$("[aria-invalid]", form).forEach((f) => f.removeAttribute("aria-invalid"));
          $$(".field__error", form).forEach((e) => (e.hidden = true));
          success.remove();
          form.classList.remove("form--sent");
          form.querySelector("input:not([type=hidden]):not([tabindex='-1'])")?.focus();
        });
      } catch (error) {
        formError.textContent = error.message || "Не удалось отправить. Проверьте соединение и попробуйте ещё раз.";
        formError.hidden = false;
      } finally {
        submit.removeAttribute("aria-busy");
      }
    });
  });
}

return { initForms };
})();

/* ---- components/sticky-header.js ---- */
const __m_components_sticky_header = (function () {
/* ---------- Тень шапки при прокрутке (mobile) ---------- */
function initHeader() {
  const header = document.querySelector(".header");
  if (!header) return;
  const sentinel = document.createElement("div");
  sentinel.setAttribute("aria-hidden", "true");
  sentinel.style.cssText = "position:absolute;top:0;height:1px;width:1px";
  document.body.prepend(sentinel);
  new IntersectionObserver(([entry]) => header.classList.toggle("is-scrolled", !entry.isIntersecting)).observe(sentinel);
}

return { initHeader };
})();

/* ---- script.js ---- */
const { initSidebar } = __m_components_sidebar;
/**
 * Главная ЦЭМ — поведение. Vanilla JS, без зависимостей, прогрессивное улучшение:
 * без JS страница читается и работает (ленты листаются, FAQ раскрывается нативным <details>, ссылки ведут по якорям).
 * Каждый модуль — функция init*, срабатывает только при наличии своей разметки.
 */
const { initUnderlineGrid } = __m_components_underline_grid;
const { initRailFocus } = __m_components_rail_focus;
const { initInfraTitle } = __m_components_infra_title;
const { initSheets } = __m_components_modal;
const { initDisclosures } = __m_components_disclosures;
const { initDropdowns } = __m_components_dropdown_menu;
const { initDirections } = __m_components_directions;
const { initCarousels } = __m_slider_carousels;
const { initInfrastructure } = __m_components_infrastructure;
const { initFacts } = __m_components_facts;
const { initBodyMap } = __m_components_body_map;
const { initFaq } = __m_components_faq;
const { initSelects } = __m_components_select;
const { initVideo } = __m_components_video;
const { initForms } = __m_validate_form_validation;
const { initHeader } = __m_components_sticky_header;

function initApp() {
  initUnderlineGrid();
  initRailFocus();
  initInfraTitle();
  initSheets();
  initDisclosures();
  initDropdowns();
  initDirections();
  initCarousels();
  initInfrastructure();
  initFacts();
  initBodyMap();
  initFaq();
  initSelects();
  initVideo();
  initForms();
  initHeader();
  initSidebar();
}

initApp();


})();
