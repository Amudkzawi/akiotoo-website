/* AKIOTOO — основной скрипт (все устройства, без библиотек).
   Ссылки из config.js, лайтбокс, карта 2GIS (Leaflet по требованию), появление блоков,
   счётчики, манифест, слайдер отзывов, точка «отъезда» баннера.
   Эффекты ПК (GSAP) — в js/desktop.js, грузятся только на ПК после загрузки страницы. */
(function () {
  'use strict';

  var cfg = window.AKIOTOO_CONFIG || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;

  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = rej;
      document.head.appendChild(s);
    });
  }

  /* ---------- Ссылки и контакты (дублируют то, что вписал tools/build.py) ---------- */
  var digits = String(cfg.whatsappNumber || '').replace(/\D/g, '');
  function setLink(selector, url) {
    if (!url) return;
    $$(selector).forEach(function (a) { a.href = url; a.target = '_blank'; a.rel = 'noopener'; });
  }
  if (digits) setLink('[data-wa]', 'https://wa.me/' + digits + '?text=' + encodeURIComponent(cfg.whatsappText || 'Здравствуйте, хочу записаться на тату'));
  // кнопки записи: Telegram по умолчанию, 'whatsapp' в cfg.booking — WhatsApp
  if (cfg.booking === 'whatsapp' && digits) setLink('[data-book]', 'https://wa.me/' + digits + '?text=' + encodeURIComponent(cfg.whatsappText || ''));
  else setLink('[data-book]', cfg.telegram);
  setLink('[data-ig]', cfg.instagram);
  setLink('[data-tg]', cfg.telegram);
  setLink('[data-sketch]', cfg.sketchInstagram);
  setLink('[data-2gis]', cfg.twoGis && cfg.twoGis.link);
  if (digits) $$('[data-phone]').forEach(function (a) { a.href = 'tel:+' + digits; });
  if (cfg.address) $$('[data-address]').forEach(function (el) { el.textContent = cfg.address; });
  if (cfg.addressNote) $$('[data-address-note]').forEach(function (el) { el.textContent = cfg.addressNote; });
  $$('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });

  /* ---------- Точка «отъезда»/наезда баннера — глаз волка ---------- */
  var zoom = $('.hero__zoom');
  if (zoom) {
    var setEye = function () {
      var img = $('img', zoom);
      var mobile = window.matchMedia('(max-width: 1023px)').matches;
      var eye = (zoom.getAttribute(mobile ? 'data-eye-mobile' : 'data-eye-desktop') || '0.5,0.5').split(',').map(parseFloat);
      var bw = zoom.offsetWidth, bh = zoom.offsetHeight;
      var nw = img.naturalWidth || (mobile ? 800 : 1600), nh = img.naturalHeight || (mobile ? 1000 : 920);
      var s = Math.max(bw / nw, bh / nh), rw = nw * s, rh = nh * s;
      var pos = getComputedStyle(img).objectPosition.split(' ').map(parseFloat); // проценты
      var x = (bw - rw) * (pos[0] / 100) + eye[0] * rw;
      var y = (bh - rh) * (pos[1] / 100) + eye[1] * rh;
      var media = zoom.parentElement;
      [zoom, media].forEach(function (el) { el.style.setProperty('--eye-x', x + 'px'); el.style.setProperty('--eye-y', (y + zoom.offsetTop) + 'px'); });
      zoom.style.setProperty('--eye-y', y + 'px');
    };
    setEye();
    var heroImg = $('img', zoom);
    if (!heroImg.complete) heroImg.addEventListener('load', setEye);
    window.addEventListener('resize', setEye);
  }

  /* ---------- Манифест: выключатель и «загорание» слов при скролле ---------- */
  var manifest = $('[data-block="manifest"]');
  if (manifest && cfg.manifest === false) manifest.hidden = true;
  var words = $('[data-words]');
  if (words && !manifest.hidden && !reduceMotion) {
    words.innerHTML = words.textContent.trim().split(/\s+/).map(function (w) {
      return '<span class="w">' + w.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span>';
    }).join(' ');
    var ws = $$('.w', words), lit = -1, wTick = false;
    var paint = function () {
      wTick = false;
      var r = words.getBoundingClientRect(), vh = window.innerHeight;
      // от «верх текста на 85% экрана» до «низ текста на 45% экрана»
      var p = (vh * 0.85 - r.top) / (vh * 0.4 + r.height);
      var n = Math.max(0, Math.min(ws.length, Math.round(p * ws.length)));
      if (n === lit) return;
      lit = n;
      ws.forEach(function (w, i) { w.classList.toggle('is-lit', i < n); });
    };
    window.addEventListener('scroll', function () { if (!wTick) { wTick = true; requestAnimationFrame(paint); } }, { passive: true });
    paint();
  }

  /* ---------- Лайтбокс (страница «Все работы») ---------- */
  var cards = $$('.work[data-full-webp]');
  var lb, lbImg, lbSrc, lbCount, lbIndex = 0, lastFocus = null;
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M14 6l6 6-6 6" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var cross = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>';

  function buildLightbox() {
    lb = document.createElement('div');
    lb.className = 'lightbox';
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-modal', 'true');
    lb.setAttribute('aria-label', 'Просмотр работы');
    lb.innerHTML =
      '<span class="lightbox__count"></span>' +
      '<figure class="lightbox__figure"><picture><source type="image/avif"><img class="lightbox__img" alt=""></picture></figure>' +
      '<button class="lightbox__btn lightbox__close" type="button" aria-label="Закрыть">' + cross + '</button>' +
      '<button class="lightbox__btn lightbox__prev" type="button" aria-label="Предыдущая">' + arrow + '</button>' +
      '<button class="lightbox__btn lightbox__next" type="button" aria-label="Следующая">' + arrow + '</button>';
    document.body.appendChild(lb);
    lbImg = $('.lightbox__img', lb);
    lbSrc = $('source', lb);
    lbCount = $('.lightbox__count', lb);
    $('.lightbox__close', lb).addEventListener('click', closeLightbox);
    $('.lightbox__prev', lb).addEventListener('click', function () { show(lbIndex - 1); });
    $('.lightbox__next', lb).addEventListener('click', function () { show(lbIndex + 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb || e.target.classList.contains('lightbox__figure')) closeLightbox(); });
    var x0 = null;
    lb.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 50) show(lbIndex + (dx < 0 ? 1 : -1));
      x0 = null;
    });
  }

  function show(i) {
    lbIndex = (i + cards.length) % cards.length;
    var c = cards[lbIndex];
    lbImg.style.opacity = 0;
    lbImg.onload = function () { lbImg.style.opacity = 1; };
    if (c.dataset.fullAvif) lbSrc.srcset = c.dataset.fullAvif; else lbSrc.removeAttribute('srcset');
    lbImg.src = c.dataset.fullWebp;
    lbImg.alt = ($('img', c) || {}).alt || '';
    lbCount.textContent = pad(lbIndex + 1) + ' / ' + pad(cards.length);
  }

  function openLightbox(i) {
    if (!lb) buildLightbox();
    lastFocus = document.activeElement;
    show(i);
    lb.classList.add('is-open');
    document.body.classList.add('lb-open');
    $('.lightbox__close', lb).focus();
  }

  function closeLightbox() {
    if (!lb || !lb.classList.contains('is-open')) return;
    lb.classList.remove('is-open');
    document.body.classList.remove('lb-open');
    if (lastFocus) lastFocus.focus();
  }

  if (cards.length) {
    cards.forEach(function (c, i) {
      c.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey) return;
        e.preventDefault();
        openLightbox(i);
      });
    });
    document.addEventListener('keydown', function (e) {
      if (!lb || !lb.classList.contains('is-open')) return;
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowRight') show(lbIndex + 1);
      else if (e.key === 'ArrowLeft') show(lbIndex - 1);
      else if (e.key === 'Tab') {
        var f = $$('button', lb), first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  /* ---------- Слайдер отзывов (нативная прокрутка со scroll-snap + кнопки) ---------- */
  var track = $('[data-slider]');
  if (track) {
    $$('[data-slide]').forEach(function (b) {
      b.addEventListener('click', function () {
        var card = track.firstElementChild;
        var step = card ? card.getBoundingClientRect().width + 12 : track.clientWidth;
        track.scrollBy({ left: step * parseInt(b.dataset.slide, 10), behavior: reduceMotion ? 'auto' : 'smooth' });
      });
    });
  }

  /* ---------- Карта 2GIS (Leaflet + тайлы 2GIS, грузится при подходе) ---------- */
  var map = $('[data-map]');
  if (map) {
    var g = cfg.twoGis || {};
    var mapLoaded = false;
    var loadMap = function () {
      if (mapLoaded) return;
      mapLoaded = true;
      var css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css';
      document.head.appendChild(css);
      loadScript('https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js').then(function () {
        var L = window.L;
        var touch = window.matchMedia('(hover: none)').matches;
        var m = L.map(map, { center: [g.lat, g.lon], zoom: g.zoom || 17, scrollWheelZoom: false, dragging: !touch, tap: false, zoomControl: !touch });
        m.attributionControl.setPrefix(false);
        L.tileLayer('https://tile{s}.maps.2gis.com/tiles?x={x}&y={y}&z={z}&v=1', {
          subdomains: '0123', maxZoom: 18,
          attribution: '<a href="https://2gis.kz" target="_blank" rel="noopener">© 2GIS</a>'
        }).addTo(m);
        var icon = L.divIcon({ className: 'map-pin', html: '<span></span>', iconSize: [22, 22], iconAnchor: [11, 11] });
        L.marker([g.lat, g.lon], { icon: icon, title: 'AKIOTOO', keyboard: false }).addTo(m)
          .on('click', function () { window.open(g.link || 'https://2gis.kz/kostanay', '_blank', 'noopener'); });
      }).catch(function () { mapLoaded = false; });
    };
    if (hasIO) {
      var mio = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { loadMap(); mio.disconnect(); } }, { rootMargin: '400px' });
      mio.observe(map);
    } else loadMap();
  }

  /* ---------- Появление блоков: один раз, fade + 20px ---------- */
  var reveal = $$('[data-reveal]');
  if (!reduceMotion && hasIO) {
    var rio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); rio.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -10% 0px' });
    reveal.forEach(function (el) { rio.observe(el); });
  } else reveal.forEach(function (el) { el.classList.add('is-in'); });

  /* ---------- Ступенчатое появление: порядковый номер детям ---------- */
  $$('[data-stagger]').forEach(function (list) {
    Array.prototype.forEach.call(list.children, function (el, i) { el.style.setProperty('--i', i); });
  });

  /* ---------- Узор на фоне: проявляется после загрузки страницы (не мешает первому экрану) ---------- */
  var pattern = $('.bg-pattern');
  if (pattern) {
    var showPattern = function () { pattern.classList.add('is-ready'); };
    if (document.readyState === 'complete') showPattern();
    else window.addEventListener('load', showPattern);
  }

  /* ---------- Параллакс баннера на телефоне/планшете (на ПК — GSAP в desktop.js) ---------- */
  var heroEl = $('.hero'), heroMedia = $('.hero__media');
  var deskMQ = window.matchMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine)');
  if (heroEl && heroMedia && !reduceMotion) {
    var hTick = false;
    var heroParallax = function () {
      hTick = false;
      if (deskMQ.matches) return;
      var y = window.scrollY, h = heroEl.offsetTop + heroEl.offsetHeight;
      if (y > h) return;
      heroMedia.style.transform = 'translate3d(0,' + (y * 0.3).toFixed(1) + 'px,0)';
    };
    window.addEventListener('scroll', function () { if (!hTick) { hTick = true; requestAnimationFrame(heroParallax); } }, { passive: true });
    deskMQ.addEventListener && deskMQ.addEventListener('change', function (e) { if (e.matches) heroMedia.style.transform = ''; });
  }

  /* ---------- Цифры считаются от нуля при появлении ---------- */
  var nums = $$('[data-count]');
  var fmt = function (n) { return n >= 1000 ? n.toLocaleString('ru-RU') : String(n); };
  if (nums.length && !reduceMotion && hasIO) {
    var countUp = function (el) {
      var end = parseInt(el.dataset.count, 10) || 0, t0 = null, dur = end > 100 ? 1800 : 1100;
      var step = function (t) {
        if (t0 === null) t0 = t;
        var p = Math.min(1, (t - t0) / dur);
        el.textContent = fmt(Math.round(end * (1 - Math.pow(1 - p, 3))));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { countUp(e.target); cio.unobserve(e.target); } });
    }, { threshold: 0.6 });
    nums.forEach(function (el) {
      el.style.minWidth = el.getBoundingClientRect().width + 'px'; // «+» и подпись не прыгают
      el.textContent = '0';
      cio.observe(el);
    });
  }

  /* ---------- Эффекты ПК: свои GSAP + ScrollTrigger, после загрузки страницы ---------- */
  var desk = window.matchMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine)');
  var fxStarted = false;
  function startFx() {
    if (fxStarted || !desk.matches || reduceMotion) return;
    fxStarted = true;
    loadScript('js/vendor/gsap.min.js')
      .then(function () { return Promise.all([loadScript('js/vendor/ScrollTrigger.min.js'), loadScript('js/desktop.js')]); })
      .then(function () { if (window.AKIOTOO_FX) window.AKIOTOO_FX.init(); })
      .catch(function () { /* без эффектов сайт работает как обычно */ });
  }
  if (document.readyState === 'complete') startFx();
  else window.addEventListener('load', startFx);
  if (desk.addEventListener) desk.addEventListener('change', function () { if (document.readyState === 'complete') startFx(); });
})();
