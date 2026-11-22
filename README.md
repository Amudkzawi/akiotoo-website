# AKIOTOO — сайт тату-студии (Костанай)

Статический сайт: HTML + CSS + один JS-файл без библиотек. Хостинг — GitHub Pages, сборка не нужна.

## Что где менять

| Что | Где |
|---|---|
| WhatsApp, Instagram, Telegram, адрес, 2GIS, координаты | `js/config.js` (незаполненное помечено `TODO`) |
| Фото работ | `assets/works/work-NN-600 / -1200 / -full` в `.avif` и `.webp` (4:5); порядок и подписи — `works` в `js/config.js` |
| Добавить работу | 6 файлов `work-09-*` + строка `{ id: 'work-09', alt: '…' }`, либо одной картинкой: `{ src: 'assets/works/foto.webp', alt: '…' }` |
| Сколько работ на главной | `homeWorks` / `homeWorksMobile` в `js/config.js` |
| Тексты | `index.html` |
| Цвета, размеры шрифтов, отступы | начало `css/style.css` (`:root`) |
| Тема | по умолчанию светлая; тёмная — по ссылке `?theme=dark`. Сменить тему по умолчанию: `DEFAULT` в скрипте в `<head>` обоих HTML |

## Устройство

```
index.html, works.html
css/style.css        mobile-first; 768px — планшет; 1024px — ПК; сетка 12 колонок, контейнер 1280px
js/config.js         данные
js/main.js           ссылки, работы, лайтбокс, карта, появление блоков, счётчики, загрузка эффектов ПК
js/desktop.js        эффекты ПК (GSAP ScrollTrigger)
js/vendor/           GSAP 3.12.5 + ScrollTrigger
assets/fonts/        Manrope (текст) и Cormorant Garamond (заголовки), woff2, кириллица+латиница
assets/img/          AVIF + WebP: hero 800/1200 (телефон, 4:5) и 1600/2000 (ПК), лого, фото мастера
assets/works/        фото работ: 600 / 1200 / full, AVIF + WebP
assets/source/       оригиналы заказчика
```

- Рукописные «Запись» и «в Костанае» — SVG-контуры (шрифт Amatic SC), отдельный маркерный шрифт не грузится.
- Карта: Leaflet + тайлы 2GIS, грузится только при подходе к блоку (старый iframe-виджет 2GIS не работает, новый требует API-ключ).
- Анимации (только transform/opacity, нативный скролл):
  - все устройства: появление блоков (opacity + 20px, 0.6s, один раз), счёт цифр от нуля;
  - только ПК (`js/desktop.js` + свои копии GSAP/ScrollTrigger в `js/vendor/`, грузятся после загрузки страницы):
    параллакс баннера, логотип уменьшается и уезжает в шапку, фото работ двигаются внутри рамок,
    фото мастера отстаёт от страницы, контурное «PAVEL GHOST» едет навстречу.
  - `prefers-reduced-motion` — всё отключено.
- Параллакс hero: слой `.hero__media` с `data-speed`. Новые слои (например, рука на прозрачном фоне) — ещё один `.hero__media` со своим `data-speed`.
