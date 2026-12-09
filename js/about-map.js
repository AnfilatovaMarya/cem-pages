/* ЦЭМ — интерактивная 3D-схема здания (страница «О центре»).
   Чистый JS без зависимостей, рисует изометрическую линейную карту в <svg data-map-svg>.
   Данные этажей — ниже (FLOORS, PLACES). Координаты — в системе плана (ось y вниз), общий контур здания BUILDING.
   Управление: перетаскивание — поворот, колесо/кнопки — масштаб, 2D/3D, «Все этажи», фильтр, поиск, клик по объекту. */
(function () {
  "use strict";

  var root = document.querySelector("[data-about-map]");
  if (!root) return;

  /* ---------- Геометрия здания (по поэтажным планам, упрощённо) ---------- */
  var ARC = [[718, 262], [700, 282], [640, 288], [585, 300], [535, 322], [495, 355], [462, 395], [440, 430], [425, 465], [412, 500]];
  var BUILDING = [[75, 66], [700, 66], [718, 84]].concat(ARC).concat([[458, 640], [450, 665], [262, 705], [245, 698], [66, 100]]);
  var CORE = [
    [[290, 66], [400, 66], [400, 282], [330, 300], [290, 300]],
    [[240, 300], [330, 300], [300, 410], [240, 410]]
  ];
  var TL = [[75, 66], [290, 66], [290, 300], [127, 300], [66, 100]];
  var LW = [[136, 330], [240, 330], [240, 410], [300, 410], [320, 500], [412, 500], [458, 640], [450, 665], [262, 705], [245, 698]];
  var MID_TR = [[400, 66], [700, 66], [718, 84]].concat(ARC).concat([[320, 500], [300, 410], [330, 300], [400, 282]]);

  /* ---------- Категории ---------- */
  var CATS = {
    clinic: { name: "Клиники", color: "#607ed8" },
    diag: { name: "Диагностика и анализы", color: "#3fb6c6" },
    pharm: { name: "Аптека и оптика", color: "#3ea86f" },
    food: { name: "Кафе и отдых", color: "#f0915f" },
    kids: { name: "Детям", color: "#d77ad0" },
    office: { name: "Офисы и сервис", color: "#8c93a8" },
    infra: { name: "Навигация", color: "#3c549e" }
  };

  var FLOORS = [
    { id: "-1", title: "−1 этаж", sub: "Паркинг" },
    { id: "1", title: "1 этаж", sub: "Анализы, МРТ, аптека, кафе" },
    { id: "2", title: "2 этаж", sub: "Офтальмология, косметология, психотерапия" },
    { id: "3", title: "3 этаж", sub: "Стоматология для взрослых и детей" },
    { id: "4", title: "4 этаж", sub: "Многопрофильная семейная клиника" },
    { id: "5", title: "5 этаж", sub: "Реабилитация, ВРТ, детская зона" }
  ];

  /* Объекты. poly — контур зоны на плане, pin — точка метки (если нет контура или нужна своя). Помещения — номера по плану. */
  var PLACES = [
    // −1
    { f: "-1", cat: "infra", name: "Подземный паркинг", label: "Паркинг", desc: "Отапливаемый паркинг для пациентов, выход к лифтам центра.", poly: [[136, 330], [240, 330], [240, 410], [300, 410], [330, 300], [400, 282], [555, 282], [535, 322], [495, 355], [462, 395], [440, 430], [425, 465], [412, 500], [458, 640], [450, 665], [262, 705], [245, 698]] },
    { f: "-1", cat: "office", name: "Служебные помещения", label: "Служебная зона", desc: "Технические помещения и службы управляющей компании. Вход только для персонала.", poly: [[75, 66], [700, 66], [718, 84], [718, 262], [700, 282], [555, 282], [400, 282], [330, 300], [127, 300], [66, 100]] },
    { f: "-1", cat: "infra", name: "Пост охраны", label: "Охрана", desc: "Пост охраны и видеонаблюдения.", pin: [150, 250] },
    // 1
    { f: "1", cat: "diag", name: "Пункт забора анализов «Инвитро»", label: "Анализы", rooms: "1.06", desc: "Забор анализов в отдельной зоне без очередей, результаты — в личном кабинете.", poly: [[75, 66], [180, 66], [180, 235], [108, 235], [66, 100]] },
    { f: "1", cat: "pharm", name: "Салон оптики «Зрение»", label: "Оптика", rooms: "1.07", desc: "Оптика и медицинская техника.", poly: [[180, 66], [290, 66], [290, 200], [180, 200]] },
    { f: "1", cat: "pharm", name: "Аптека «Фармсервис»", label: "Аптека", rooms: "1.08", desc: "Рецептурные и безрецептурные препараты рядом с кабинетами врачей.", poly: [[400, 66], [555, 66], [555, 282], [400, 282]] },
    { f: "1", cat: "food", name: "Кафе для посетителей", label: "Кафе", rooms: "1.09", desc: "Кофе и перекус между приёмами.", poly: [[555, 66], [700, 66], [718, 84], [718, 262], [700, 282], [640, 288], [585, 300], [555, 312]] },
    { f: "1", cat: "infra", name: "Холл, ресепшн и гардероб", label: "Холл · гардероб", desc: "Встреча пациентов, навигация по центру, гардероб для посетителей.", pin: [372, 345], poly: [[400, 282], [555, 282], [555, 312], [535, 322], [495, 355], [462, 395], [440, 430], [425, 465], [412, 500], [320, 500], [300, 410], [330, 300]] },
    { f: "1", cat: "diag", name: "Центр рентгенологии «МРТ-Эксперт»", label: "МРТ-Эксперт", rooms: "1.10–1.12", desc: "МРТ 1,5 Тл и 3 Тл, рентгенологическая диагностика.", poly: LW },
    { f: "1", cat: "infra", name: "Главный вход", label: "Вход", desc: "Вход в центр со стороны площади.", pin: [462, 440], entrance: true },
    // 2
    { f: "2", cat: "clinic", name: "Клиника офтальмологии «Зрение»", label: "Офтальмология", rooms: "2.06–2.07", desc: "Амбулаторная офтальмология широкого профиля.", poly: TL },
    { f: "2", cat: "office", name: "Офисы", label: "Офисы", rooms: "2.08", desc: "Офисные помещения.", poly: [[400, 66], [480, 66], [480, 180], [400, 180]] },
    { f: "2", cat: "clinic", name: "LifeMed — превентивная медицина", label: "LifeMed", rooms: "2.10", desc: "Превентивная медицина и программы снижения веса.", poly: [[480, 66], [700, 66], [718, 84], [718, 180], [480, 180]] },
    { f: "2", cat: "clinic", name: "Клиника косметологии", label: "Косметология", rooms: "2.11–2.12", desc: "Аппаратные, инъекционные и уходовые методики.", poly: [[400, 180], [718, 180], [718, 262], [700, 282], [640, 288], [585, 300], [535, 322], [495, 355], [462, 395], [440, 430], [428, 452], [360, 430], [330, 300], [400, 282]] },
    { f: "2", cat: "clinic", name: "Клиника психотерапии «Династия»", label: "Психотерапия", rooms: "2.01, 2.13–2.14", desc: "Психотерапия, психиатрия и психология.", poly: [[136, 330], [240, 330], [240, 410], [300, 410], [360, 430], [428, 452], [425, 465], [412, 500], [458, 640], [450, 665], [262, 705], [245, 698]] },
    // 3
    { f: "3", cat: "office", name: "Управляющая компания и офисы «Три поколения»", label: "Офисы", rooms: "3.06–3.07", desc: "Администрация центра.", poly: TL },
    { f: "3", cat: "clinic", name: "Стоматология «Три поколения»", label: "Стоматология", rooms: "3.08–3.10, 3.18", desc: "Стоматологическая клиника и зуботехническая лаборатория.", poly: MID_TR },
    { f: "3", cat: "kids", name: "Клиника детской стоматологии", label: "Детская стоматология", rooms: "3.11", desc: "Детская стоматология, в том числе по ОМС.", poly: [[136, 330], [240, 330], [240, 410], [300, 410], [320, 500], [412, 500], [458, 640], [450, 665], [262, 705], [245, 698]] },
    // 4
    { f: "4", cat: "clinic", name: "«Три поколения» — многопрофильная семейная клиника", label: "Три поколения", rooms: "4.06–4.20", desc: "Приём взрослых и детей, малая хирургия и эндоскопия. Весь этаж.", poly: BUILDING },
    // 5
    { f: "5", cat: "clinic", name: "Клиника реабилитации", label: "Реабилитация", desc: "Восстановление после травм, операций и заболеваний.", poly: TL },
    { f: "5", cat: "kids", name: "Детская игровая зона", label: "Детская зона", desc: "Игровая зона для детей, пока родители на приёме.", poly: [[400, 66], [560, 66], [560, 170], [400, 170]] },
    { f: "5", cat: "office", name: "Офис компании «Онлог»", label: "Офис «Онлог»", desc: "Офисные помещения.", poly: [[560, 66], [700, 66], [718, 84], [718, 170], [560, 170]] },
    { f: "5", cat: "clinic", name: "Клиника ВРТ", label: "Клиника ВРТ", desc: "Вспомогательные репродуктивные технологии.", poly: [[400, 170], [718, 170], [718, 262], [700, 282], [640, 288], [585, 300], [535, 322], [495, 355], [462, 395], [440, 430], [400, 420], [330, 300], [400, 282]] },
    { f: "5", cat: "clinic", name: "Клиника трихологии", label: "Трихология", desc: "Диагностика и лечение волос и кожи головы.", poly: [[300, 410], [400, 420], [440, 430], [425, 465], [412, 500], [458, 640], [450, 665], [340, 686], [300, 500]] },
    { f: "5", cat: "clinic", name: "Кабинеты парамедицины", label: "Парамедицина", desc: "Кабинеты специалистов смежных направлений.", poly: [[136, 330], [240, 330], [240, 410], [300, 410], [300, 500], [318, 600], [214, 600]] },
    { f: "5", cat: "office", name: "Офис компании «МРТ-Эксперт»", label: "Офис МРТ-Эксперт", desc: "Офисные помещения.", poly: [[214, 600], [318, 600], [340, 686], [262, 705], [245, 698]] }
  ];
  // Лифты и санузлы — на каждом этаже
  FLOORS.forEach(function (fl) {
    PLACES.push({ f: fl.id, cat: "infra", name: "Лифты и лестница", label: "Лифты", desc: "Лифты и лестница на все этажи центра, в том числе на паркинг.", pin: [345, 175], small: true });
    if (fl.id !== "-1") PLACES.push({ f: fl.id, cat: "infra", name: "Санузлы", label: "WC", desc: "Санузлы, в том числе для маломобильных посетителей.", pin: [272, 360], small: true });
  });
  PLACES.forEach(function (p, i) { p.id = "p" + i; });

  /* ---------- Состояние ---------- */
  var state = {
    floor: "1", stack: false, angle: -0.35, target: -0.35, tilt: 0.56, tiltTarget: 0.56,
    zoom: 1, zoomTarget: 1, sel: null, hover: null, cats: {}, q: "", appear: 1
  };
  Object.keys(CATS).forEach(function (k) { state.cats[k] = true; });

  var svg = root.querySelector("[data-map-svg]");
  var U = 1, OX = 0, BASE = 1, W = 1000, H = 720, C = [392, 386], NS = "http://www.w3.org/2000/svg";
  /* viewBox повторяет пропорции сцены — без полей по бокам на телефоне */
  function fit() {
    var w = svg.clientWidth || 1000, h = svg.clientHeight || 720;
    W = Math.round(H * w / h);
    U = Math.max(1, (W / w) / 1.1); // метки и подписи — одного экранного размера на любом экране
    /* масштаб «по размеру»: здание целиком влезает в сцену при любом повороте */
    var r = 0;
    BUILDING.forEach(function (p) { r = Math.max(r, Math.hypot(p[0] - C[0], p[1] - C[1])); });
    BASE = Math.min((W * (W < 800 ? 1.12 : 0.98)) / (2 * r), (H * 0.98) / (2 * r * 0.56 + 50));
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
  }
  fit();
  if (window.ResizeObserver) new ResizeObserver(function () { fit(); update(); }).observe(svg);

  /* ---------- Проекция ---------- */
  function proj(x, y, z, k, oy) {
    var dx = x - C[0], dy = y - C[1];
    var c = Math.cos(state.angle), s = Math.sin(state.angle);
    var rx = dx * c - dy * s, ry = dx * s + dy * c;
    k = k || 1;
    var S = BASE * state.zoom * k;
    return [W / 2 + OX + rx * S, H / 2 + 10 + (ry * state.tilt - z) * S + (oy || 0)];
  }
  function pts(poly, z, k, oy) {
    return poly.map(function (p) { return proj(p[0], p[1], z, k, oy).map(function (v) { return v.toFixed(1); }).join(","); }).join(" ");
  }
  function planArea(poly) {
    var a = 0;
    for (var i = 0; i < poly.length; i++) { var p = poly[i], q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; }
    return a / 2;
  }
  function centroid(poly) {
    var a = 0, cx = 0, cy = 0;
    for (var i = 0; i < poly.length; i++) {
      var p = poly[i], q = poly[(i + 1) % poly.length], f = p[0] * q[1] - q[0] * p[1];
      a += f; cx += (p[0] + q[0]) * f; cy += (p[1] + q[1]) * f;
    }
    a /= 2;
    return [cx / (6 * a), cy / (6 * a)];
  }
  /* Боковые стенки призмы: только обращённые к зрителю, от дальних к ближним */
  function walls(poly, z0, z1, k, oy) {
    var sgn = planArea(poly) > 0 ? 1 : -1, out = [];
    var c = Math.cos(state.angle), s = Math.sin(state.angle);
    for (var i = 0; i < poly.length; i++) {
      var p = poly[i], q = poly[(i + 1) % poly.length];
      var ex = q[0] - p[0], ey = q[1] - p[1];
      var nx = ey * sgn, ny = -ex * sgn; // внешняя нормаль (ось y вниз)
      var vy = nx * s + ny * c;
      if (vy <= 0.0001 || state.tilt > 0.98) continue;
      var a = proj(p[0], p[1], z1, k, oy), b = proj(q[0], q[1], z1, k, oy), b0 = proj(q[0], q[1], z0, k, oy), a0 = proj(p[0], p[1], z0, k, oy);
      out.push({ d: [a, b, b0, a0].map(function (v) { return v[0].toFixed(1) + "," + v[1].toFixed(1); }).join(" "), depth: (a[1] + b[1]) / 2, shade: Math.min(1, vy / Math.hypot(ex, ey)) });
    }
    return out.sort(function (m, n) { return m.depth - n.depth; });
  }

  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  function visible(p) {
    if (!state.cats[p.cat]) return false;
    if (state.q && (p.name + " " + p.label + " " + (p.desc || "")).toLowerCase().indexOf(state.q) < 0) return false;
    return true;
  }

  var ICONS = {
    clinic: "M-1.6-5h3.2v3.4H5v3.2H1.6V5h-3.2V1.6H-5v-3.2h3.4z",
    diag: "M-5 0h2.4l1.6-3.6 2.4 7.2L2.8 0H5",
    pharm: "M-3.6 1.4l5-5a2.5 2.5 0 0 1 3.6 3.6l-5 5a2.5 2.5 0 0 1-3.6-3.6zM-1.1-1.1l3.6 3.6",
    food: "M-4-3h6.5v3.5a3.2 3.2 0 0 1-6.5 0zM2.5-2h1.2a1.6 1.6 0 0 1 0 3.2H2.3M-4.5 4.5h7.5",
    kids: "M0-5l1.5 3.1 3.4.5-2.5 2.4.6 3.4L0 2.8l-3 1.6.6-3.4-2.5-2.4 3.4-.5z",
    office: "M-5-1.5h10v6h-10zM-2-1.5v-2h4v2M-5 1.2h10",
    infra: "M0-5v10M-3.5-1.5L0-5l3.5 3.5"
  };

  /* ---------- Отрисовка ---------- */
  function render() {
    svg.textContent = "";
    var defs = el("defs", {}, svg);
    var g = el("linearGradient", { id: "am-slab", x1: "0", y1: "0", x2: "1", y2: "1" }, defs);
    el("stop", { offset: "0", "stop-color": "#ffffff" }, g);
    el("stop", { offset: "1", "stop-color": "#f2f4f8" }, g);
    var flt = el("filter", { id: "am-shadow", x: "-20%", y: "-20%", width: "140%", height: "160%" }, defs);
    el("feDropShadow", { dx: "0", dy: "18", stdDeviation: "18", "flood-color": "#3c549e", "flood-opacity": "0.16" }, flt);

    /* центрируем здание по горизонтали при любом повороте */
    OX = 0;
    var xs = BUILDING.map(function (p) { return proj(p[0], p[1], 0)[0]; });
    OX = state.stack ? 0 : W / 2 - (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2;
    if (state.stack) return renderStack();

    var fl = state.floor, a = state.appear, oy = (1 - a) * -40;
    var scene = el("g", { opacity: (0.25 + 0.75 * a).toFixed(2) }, svg);

    // плита этажа
    var slab = el("g", { filter: "url(#am-shadow)" }, scene);
    walls(BUILDING, -16, 0, 1, oy).forEach(function (w) {
      el("polygon", { points: w.d, fill: "rgb(" + Math.round(214 + 26 * w.shade) + "," + Math.round(221 + 20 * w.shade) + "," + Math.round(238 + 12 * w.shade) + ")", stroke: "#b9c4e6", "stroke-width": "1", "stroke-linejoin": "round" }, slab);
    });
    el("polygon", { points: pts(BUILDING, 0, 1, oy), fill: "url(#am-slab)", stroke: "#9ab0f3", "stroke-width": "1.5", "stroke-linejoin": "round" }, slab);

    // сетка колонн — «линейный» характер чертежа
    var grid = el("g", { stroke: "#dfe5f5", "stroke-width": "1" }, scene);
    for (var gx = 120; gx <= 700; gx += 58) for (var gy = 90; gy <= 690; gy += 58) {
      if (!inside([gx, gy], BUILDING)) continue;
      var p = proj(gx, gy, 0.2, 1, oy);
      el("circle", { cx: p[0].toFixed(1), cy: p[1].toFixed(1), r: "1.4", fill: "#d3dbf2", stroke: "none" }, grid);
    }

    var places = PLACES.filter(function (p) { return p.f === fl; });
    // зоны
    places.forEach(function (p) {
      if (!p.poly) return;
      var on = visible(p), col = CATS[p.cat].color, active = state.sel === p.id || state.hover === p.id;
      var zg = el("g", { class: "am-zone" + (on ? "" : " is-dim"), "data-id": p.id }, scene);
      el("polygon", { points: pts(p.poly, 0.5, 1, oy), fill: col, "fill-opacity": on ? (active ? 0.34 : 0.16) : 0.04, stroke: col, "stroke-opacity": on ? 0.9 : 0.25, "stroke-width": active ? 2.2 : 1.3, "stroke-linejoin": "round" }, zg);
    });
    // выбранная зона «поднимается»
    var selP = places.filter(function (p) { return p.poly && (state.sel === p.id) && visible(p); })[0];
    if (selP) {
      var col = CATS[selP.cat].color, h = 22;
      var up = el("g", { class: "am-zone", "data-id": selP.id }, scene);
      walls(selP.poly, 0.5, h, 1, oy).forEach(function (w) {
        el("polygon", { points: w.d, fill: col, "fill-opacity": (0.18 + 0.22 * w.shade).toFixed(2), stroke: col, "stroke-width": "1", "stroke-linejoin": "round" }, up);
      });
      el("polygon", { points: pts(selP.poly, h, 1, oy), fill: col, "fill-opacity": "0.42", stroke: col, "stroke-width": "2", "stroke-linejoin": "round" }, up);
    }

    // ядро: лифты и лестницы
    CORE.slice().sort(function (m, n) { return depth(centroid(m)) - depth(centroid(n)); }).forEach(function (core) {
      var cg = el("g", {}, scene);
      walls(core, 0, 26, 1, oy).forEach(function (w) {
        el("polygon", { points: w.d, fill: "rgb(" + Math.round(226 + 22 * w.shade) + "," + Math.round(231 + 18 * w.shade) + ",246)", stroke: "#b9c4e6", "stroke-width": "1", "stroke-linejoin": "round" }, cg);
      });
      el("polygon", { points: pts(core, 26, 1, oy), fill: "#ffffff", stroke: "#b9c4e6", "stroke-width": "1.2", "stroke-linejoin": "round" }, cg);
    });

    // метки
    var pins = places.filter(visible).map(function (p) {
      var c = p.pin || centroid(p.poly);
      var base = state.sel === p.id && p.poly ? 22 : (p.small ? 26 : 0.5);
      return { p: p, base: proj(c[0], c[1], base, 1, oy), head: proj(c[0], c[1], base + (p.small ? 18 : 46), 1, oy) };
    }).sort(function (m, n) { return m.base[1] - n.base[1]; });
    var pinLayer = el("g", {}, svg);
    pins.forEach(function (it) {
      var p = it.p, col = CATS[p.cat].color, act = state.sel === p.id || state.hover === p.id;
      var pg = el("g", { class: "am-pin" + (act ? " is-active" : "") + (p.small ? " is-small" : ""), "data-id": p.id, tabindex: "-1" }, pinLayer);
      el("line", { x1: it.base[0], y1: it.base[1], x2: it.head[0], y2: it.head[1], stroke: col, "stroke-width": "1.5", "stroke-dasharray": p.small ? "none" : "3 3" }, pg);
      el("ellipse", { cx: it.base[0], cy: it.base[1], rx: "6", ry: (6 * state.tilt).toFixed(1), fill: col, "fill-opacity": "0.25" }, pg);
      var r = p.small ? 11 : (act ? 17 : 15);
      var hg = el("g", { transform: "translate(" + it.head[0].toFixed(1) + "," + it.head[1].toFixed(1) + ") scale(" + U.toFixed(3) + ")" }, pg);
      el("circle", { r: r + 4, fill: col, "fill-opacity": act ? "0.22" : "0.12" }, hg);
      el("circle", { r: r, fill: act ? col : "#fff", stroke: col, "stroke-width": "2" }, hg);
      var icon = p.entrance ? "M-4 4V-4h5l3 3v5M-1 0h5" : (p.label === "WC" ? null : (p.label === "Лифты" ? "M-3-1L0-4l3 3M-3 1L0 4l3-3" : ICONS[p.cat]));
      if (icon) el("path", { d: icon, transform: "scale(" + (p.small ? 1 : 1.25) + ")", fill: "none", stroke: act ? "#fff" : col, "stroke-width": "1.6", "stroke-linecap": "round", "stroke-linejoin": "round" }, hg);
      else { var t0 = el("text", { y: 3.5, "text-anchor": "middle", class: "am-pin__wc", fill: act ? "#fff" : col }, hg); t0.textContent = "WC"; }
      if (!p.small || act) {
        var t = el("text", { x: r + 8, y: 4, class: "am-pin__label" + (act ? " is-active" : "") }, hg);
        t.textContent = p.label;
      }
    });
  }

  function depth(pt) { return proj(pt[0], pt[1], 0)[1]; }
  function inside(pt, poly) {
    var x = pt[0], y = pt[1], ins = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins;
    }
    return ins;
  }

  /* «Все этажи»: этажи стопкой, клик — открыть этаж */
  function renderStack() {
    var k = 0.38, gap = 96, n = FLOORS.length;
    FLOORS.forEach(function (fl, i) {
      var oy = ((n - 1) / 2 - i) * gap - 10;
      var cur = fl.id === state.floor;
      var fg = el("g", { class: "am-slab" + (cur ? " is-current" : ""), "data-floor": fl.id, tabindex: "-1" }, svg);
      walls(BUILDING, -10, 0, k, oy).forEach(function (w) {
        el("polygon", { points: w.d, fill: cur ? "#c9d4f5" : "#eef1f9", stroke: cur ? "#607ed8" : "#d3daf0", "stroke-width": "1" }, fg);
      });
      el("polygon", { points: pts(BUILDING, 0, k, oy), fill: cur ? "#f3f6fe" : "#ffffff", stroke: cur ? "#607ed8" : "#c3cdea", "stroke-width": cur ? "2" : "1.2", "stroke-linejoin": "round" }, fg);
      PLACES.filter(function (p) { return p.f === fl.id && p.poly; }).forEach(function (p) {
        el("polygon", { points: pts(p.poly, 0.3, k, oy), fill: CATS[p.cat].color, "fill-opacity": cur ? 0.28 : 0.14, stroke: CATS[p.cat].color, "stroke-opacity": "0.6", "stroke-width": "1" }, fg);
      });
      var lp = proj(700, 84, 0, k, oy);
      var t = el("text", { x: lp[0] + 26, y: lp[1] + 6, class: "am-stack__label" + (cur ? " is-current" : "") }, fg);
      t.textContent = fl.title;
      var t2 = el("text", { x: lp[0] + 26, y: lp[1] + 24, class: "am-stack__sub" }, fg);
      t2.textContent = fl.sub;
    });
  }

  /* ---------- Анимация ---------- */
  var raf = 0;
  function tick() {
    raf = 0;
    var d = state.target - state.angle, dt = state.tiltTarget - state.tilt, dz = state.zoomTarget - state.zoom;
    var moving = Math.abs(d) > 0.001 || Math.abs(dt) > 0.002 || Math.abs(dz) > 0.002 || state.appear < 1;
    state.angle += d * 0.18; state.tilt += dt * 0.18; state.zoom += dz * 0.2;
    if (state.appear < 1) state.appear = Math.min(1, state.appear + 0.08);
    render();
    if (moving) raf = requestAnimationFrame(tick);
  }
  function update() { if (!raf) raf = requestAnimationFrame(tick); }
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- Панель ---------- */
  var floorBtns = root.querySelectorAll("[data-map-floor]");
  var list = root.querySelector("[data-map-list]");
  var card = root.querySelector("[data-map-card]");
  var floorTitle = root.querySelector("[data-map-floor-title]");
  var stackBtn = root.querySelector("[data-map-stack]");

  function setFloor(id, keepSel) {
    state.floor = id; state.stack = false;
    if (!keepSel) state.sel = null;
    state.appear = reduce.matches ? 1 : 0;
    floorBtns.forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.mapFloor === id)); });
    if (stackBtn) stackBtn.setAttribute("aria-pressed", "false");
    var fl = FLOORS.filter(function (f) { return f.id === id; })[0];
    if (floorTitle) floorTitle.textContent = fl.title + " · " + fl.sub;
    renderList(); renderCard(); update();
  }

  function renderList() {
    if (!list) return;
    list.textContent = "";
    var items = state.q ? PLACES.filter(visible) : PLACES.filter(function (p) { return p.f === state.floor && visible(p) && !p.small; });
    if (!items.length) {
      var li0 = document.createElement("li"); li0.className = "am-list__empty"; li0.textContent = "Ничего не найдено"; list.appendChild(li0); return;
    }
    items.forEach(function (p) {
      var li = document.createElement("li");
      var b = document.createElement("button");
      b.type = "button"; b.className = "am-list__item" + (state.sel === p.id ? " is-active" : ""); b.dataset.id = p.id;
      b.style.setProperty("--am-c", CATS[p.cat].color);
      b.innerHTML = '<span class="am-list__dot" aria-hidden="true"></span><span class="am-list__name"></span><span class="am-list__floor"></span>';
      b.querySelector(".am-list__name").textContent = p.name;
      b.querySelector(".am-list__floor").textContent = p.f === "-1" ? "−1" : p.f;
      b.setAttribute("aria-label", p.name + ", " + (p.f === "-1" ? "минус первый" : p.f) + " этаж");
      li.appendChild(b); list.appendChild(li);
    });
  }

  function renderCard() {
    if (!card) return;
    var p = PLACES.filter(function (x) { return x.id === state.sel; })[0];
    card.hidden = !p;
    if (!p) return;
    card.style.setProperty("--am-c", CATS[p.cat].color);
    card.querySelector("[data-card-cat]").textContent = CATS[p.cat].name;
    card.querySelector("[data-card-title]").textContent = p.name;
    card.querySelector("[data-card-text]").textContent = p.desc || "";
    card.querySelector("[data-card-meta]").textContent = (p.f === "-1" ? "−1 этаж" : p.f + " этаж") + (p.rooms ? " · помещения " + p.rooms : "");
    var book = card.querySelector("[data-card-book]");
    if (book) book.hidden = !(p.cat === "clinic" || p.cat === "diag" || p.cat === "kids");
  }

  function select(id) {
    var p = PLACES.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    state.sel = state.sel === id ? null : id;
    if (p.f !== state.floor || state.stack) setFloor(p.f, true);
    renderList(); renderCard(); update();
  }

  floorBtns.forEach(function (b) { b.addEventListener("click", function () { setFloor(b.dataset.mapFloor); }); });
  if (stackBtn) stackBtn.addEventListener("click", function () {
    state.stack = !state.stack; stackBtn.setAttribute("aria-pressed", String(state.stack));
    if (state.stack) { state.sel = null; renderList(); renderCard(); }
    if (floorTitle) floorTitle.textContent = state.stack ? "Все этажи · нажмите на этаж, чтобы открыть" : floorTitle.textContent;
    state.zoomTarget = 1; update();
  });
  root.querySelectorAll("[data-map-cat]").forEach(function (b) {
    b.addEventListener("click", function () {
      var c = b.dataset.mapCat; state.cats[c] = !state.cats[c];
      b.setAttribute("aria-pressed", String(state.cats[c]));
      renderList(); update();
    });
  });
  var search = root.querySelector("[data-map-search]");
  if (search) search.addEventListener("input", function () {
    state.q = search.value.trim().toLowerCase();
    var hit = state.q && PLACES.filter(visible)[0];
    if (hit && hit.f !== state.floor) setFloor(hit.f, true);
    renderList(); update();
  });
  if (list) list.addEventListener("click", function (e) { var b = e.target.closest("[data-id]"); if (b) select(b.dataset.id); });
  if (card) card.querySelector("[data-card-close]").addEventListener("click", function () { state.sel = null; renderList(); renderCard(); update(); });

  root.querySelectorAll("[data-map-act]").forEach(function (b) {
    b.addEventListener("click", function () {
      var a = b.dataset.mapAct;
      if (a === "left") state.target -= Math.PI / 4;
      if (a === "right") state.target += Math.PI / 4;
      if (a === "in") state.zoomTarget = Math.min(2.2, state.zoomTarget + 0.2);
      if (a === "out") state.zoomTarget = Math.max(0.6, state.zoomTarget - 0.2);
      if (a === "reset") { state.target = -0.35; state.zoomTarget = 1; state.tiltTarget = 0.56; set2d(false); }
      if (a === "2d") set2d(state.tiltTarget > 0.9 ? false : true);
      update();
    });
  });
  function set2d(on) {
    state.tiltTarget = on ? 1 : 0.56;
    var b = root.querySelector('[data-map-act="2d"]');
    if (b) { b.setAttribute("aria-pressed", String(on)); b.textContent = on ? "3D" : "2D"; }
  }

  /* мышь / палец: поворот перетаскиванием, клик по зоне или метке */
  var drag = null;
  svg.addEventListener("pointerdown", function (e) { drag = { x: e.clientX, a: state.target, moved: false }; svg.setPointerCapture(e.pointerId); });
  svg.addEventListener("pointermove", function (e) {
    if (drag) {
      var dx = e.clientX - drag.x;
      if (Math.abs(dx) > 4) drag.moved = true;
      if (drag.moved && !state.stack) { state.target = drag.a + dx * 0.008; state.angle = state.target; update(); }
      return;
    }
    var t = e.target.closest("[data-id]"), id = t ? t.dataset.id : null;
    if (id !== state.hover) { state.hover = id; svg.style.cursor = id ? "pointer" : "grab"; update(); }
  });
  svg.addEventListener("pointerup", function (e) {
    var wasDrag = drag && drag.moved; drag = null;
    if (wasDrag) return;
    var slab = e.target.closest("[data-floor]");
    if (slab) { setFloor(slab.dataset.floor); return; }
    var t = e.target.closest("[data-id]");
    if (t) select(t.dataset.id); else if (state.sel) { state.sel = null; renderList(); renderCard(); update(); }
  });
  svg.addEventListener("pointerleave", function () { if (state.hover) { state.hover = null; update(); } });
  svg.addEventListener("wheel", function (e) {
    if (!e.ctrlKey && !e.metaKey) return; // обычная прокрутка страницы не перехватывается
    e.preventDefault();
    state.zoomTarget = Math.max(0.6, Math.min(2.2, state.zoomTarget - e.deltaY * 0.002)); update();
  }, { passive: false });
  svg.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft") { state.target -= 0.2; update(); }
    if (e.key === "ArrowRight") { state.target += 0.2; update(); }
  });

  setFloor("1");
})();
