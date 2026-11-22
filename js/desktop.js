/* AKIOTOO — эффекты ПК (GSAP + ScrollTrigger, нативный скролл).
   Подгружается из main.js только на ПК без prefers-reduced-motion.
   Анимируются только transform и opacity. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function init() {
    var gsap = window.gsap, ScrollTrigger = window.ScrollTrigger;
    if (!gsap || !ScrollTrigger) return;
    gsap.registerPlugin(ScrollTrigger);
    var root = document.documentElement;

    gsap.matchMedia().add('(min-width: 1024px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)', function () {
      root.classList.add('fx');
      var undo = [hero(gsap, ScrollTrigger, root)];
      works(gsap);
      expo(gsap);
      about(gsap);
      depth(gsap);

      var refresh = function () { ScrollTrigger.refresh(); };
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);

      return function () {
        undo.forEach(function (fn) { if (fn) fn(); });
        root.classList.remove('fx', 'has-flying-logo');
      };
    });
  }

  /* ---------- 1. Hero: баннер и логотип с разной скоростью, логотип уходит в шапку ---------- */
  function hero(gsap, ScrollTrigger, root) {
    var heroEl = $('.hero');
    if (!heroEl) return null;

    // баннер медленнее страницы и медленно наезжает на глаз волка, сцена темнеет
    var heroST = function () { return { trigger: heroEl, start: 'top top', end: 'bottom top', scrub: true, invalidateOnRefresh: true }; };
    $$('.hero__media[data-speed]', heroEl).forEach(function (m) {
      gsap.to(m, {
        y: function () { return heroEl.offsetHeight * (parseFloat(m.dataset.speed) || 0); },
        scale: 1.22,
        ease: 'none',
        scrollTrigger: heroST()
      });
    });
    var dim = $('.hero__dim', heroEl);
    if (dim) gsap.to(dim, { opacity: 0.92, ease: 'power1.in', scrollTrigger: heroST() });

    // подпись и кнопка уходят чуть быстрее и гаснут
    gsap.to('.hero__h1, .hero__bottom', {
      y: -60, opacity: 0, ease: 'none',
      scrollTrigger: { trigger: heroEl, start: 'top top', end: '45% top', scrub: true }
    });

    // логотип: фиксированный слой, стартует на своём месте в hero и уменьшается до логотипа в шапке
    var logo = $('[data-flying-logo]', heroEl);
    var box = $('.hero__logo-box', heroEl);
    var slot = $('.header__logo img');
    if (!logo || !box || !slot) return null;

    root.classList.add('has-flying-logo');
    var place = function () {
      gsap.set(logo, { clearProps: 'transform' });
      var r = box.getBoundingClientRect();
      logo.style.left = r.left + 'px';
      logo.style.top = (r.top + window.scrollY) + 'px';
      logo.style.width = r.width + 'px';
    };
    place();
    ScrollTrigger.addEventListener('refreshInit', place);
    gsap.set(logo, { transformOrigin: '0 0' });

    var target = function () {
      var s = slot.getBoundingClientRect();
      return { x: s.left - logo.offsetLeft, y: s.top - logo.offsetTop, scale: s.width / logo.offsetWidth };
    };
    gsap.fromTo(logo, { x: 0, y: 0, scale: 1 }, {
      x: function () { return target().x; },
      y: function () { return target().y; },
      scale: function () { return target().scale; },
      ease: 'power2.inOut',
      scrollTrigger: {
        start: 0,
        end: function () { return window.innerHeight * 0.75; },
        scrub: 0.6,
        invalidateOnRefresh: true
      }
    });

    return function () {
      ScrollTrigger.removeEventListener('refreshInit', place);
      logo.removeAttribute('style');
    };
  }

  /* ---------- 2. Портфолио: фото крупнее рамки и сдвигается внутри неё ---------- */
  function works(gsap) {
    $$('.work img').forEach(function (img) {
      gsap.fromTo(img, { yPercent: -7, scale: 1.15 }, {
        yPercent: 7, scale: 1.15, ease: 'none',
        scrollTrigger: { trigger: img.closest('.work'), start: 'top bottom', end: 'bottom top', scrub: true }
      });
    });
  }

  /* ---------- Глубина: элементы с data-depth движутся со своей скоростью; узор фона — медленнее страницы ---------- */
  function depth(gsap) {
    $$('[data-depth]').forEach(function (el) {
      var d = parseFloat(el.dataset.depth) || 0.3;
      gsap.fromTo(el, { y: 90 * d }, {
        y: -90 * d, ease: 'none',
        scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true }
      });
    });
    var pat = $('.bg-pattern');
    if (pat) gsap.to(pat, { yPercent: -6, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: true } });
    // подписи разделов чуть отстают от заголовков
    $$('.section-head .kicker, .expo__head .h2, .final__title').forEach(function (el) {
      gsap.fromTo(el, { y: 24 }, { y: -24, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
  }

  /* ---------- Выставка: работа наезжает (1.08 → 1), предыдущая уходит в темноту ---------- */
  function expo(gsap) {
    var frames = $$('.expo__frame');
    frames.forEach(function (f, i) {
      var img = $('img', f);
      if (img) {
        gsap.fromTo(img, { scale: 1.08 }, {
          scale: 1, ease: 'none',
          scrollTrigger: { trigger: f, start: 'top bottom', end: 'top top', scrub: true }
        });
      }
      var next = frames[i + 1], shade = $('.expo__shade', f);
      if (next && shade) {
        gsap.fromTo(shade, { opacity: 0 }, {
          opacity: 0.75, ease: 'none',
          scrollTrigger: { trigger: next, start: 'top bottom', end: 'top top', scrub: true }
        });
      }
    });
  }

  /* ---------- 3. О мастере: фото медленнее страницы, слово едет навстречу ---------- */
  function about(gsap) {
    var sec = $('.about-section');
    if (!sec) return;
    var st = function () { return { trigger: sec, start: 'top bottom', end: 'bottom top', scrub: true }; };
    var photo = $('[data-parallax-photo]', sec);
    if (photo) gsap.fromTo(photo, { y: -60 }, { y: 60, ease: 'none', scrollTrigger: st() });
    var word = $('.about__word span', sec);
    if (word) gsap.fromTo(word, { xPercent: 0 }, { xPercent: -30, ease: 'none', scrollTrigger: st() });
  }

  window.AKIOTOO_FX = { init: init };
})();
