#!/usr/bin/env python3
"""AKIOTOO — переносит данные из js/config.js в статический HTML.

Запуск из корня проекта:   python3 tools/build.py

Что делает:
  * canonical, og:url, og:image, twitter:image — от siteUrl (смена домена = правка siteUrl + запуск);
  * JSON-LD: TattooParlor (адрес, координаты, телефон, соцсети, часы, цены) и FAQPage (из блока «Вопросы»);
  * ссылки WhatsApp / Telegram / Instagram / эскизы / телефон / 2GIS и адрес прямо в разметке;
  * «выставку» работ на главной, сетку на «Все работы», слайды отзывов;
  * цену «от» в ответе FAQ, скрытие блока «Манифест» (manifest: false);
  * sitemap.xml и robots.txt.
Только стандартная библиотека Python 3.
"""
import datetime
import html
import json
import re
import sys
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent.parent


# ---------- чтение config.js ----------
def load_config():
    src = (ROOT / 'js' / 'config.js').read_text(encoding='utf-8')
    src = re.sub(r'/\*.*?\*/', '', src, flags=re.S)          # блочные комментарии
    src = re.sub(r'(?m)(^|[\s,{\[])//.*$', r'\1', src)        # строчные (не трогает https://)

    def s(key, default=''):
        m = re.search(r'\b' + key + r"\s*:\s*'((?:[^'\\]|\\.)*)'", src)
        return m.group(1).replace("\\'", "'") if m else default

    def num(key):
        m = re.search(r'\b' + key + r'\s*:\s*(-?[0-9.]+)', src)
        return float(m.group(1)) if m else None

    def boolean(key, default=True):
        m = re.search(r'\b' + key + r'\s*:\s*(true|false)', src)
        return default if not m else m.group(1) == 'true'

    cfg = {k: s(k) for k in [
        'siteUrl', 'whatsappNumber', 'phoneDisplay', 'whatsappText', 'telegram', 'instagram',
        'sketchInstagram', 'sketchHandle', 'address', 'street', 'city', 'region', 'addressNote',
        'openingHours', 'priceRange', 'priceFrom', 'link', 'booking', 'postalCode',
        'reviewsLink', 'rating', 'ratingCount']}
    cfg['lat'], cfg['lon'] = num('lat'), num('lon')
    cfg['manifest'] = boolean('manifest', True)
    cfg['works'] = re.findall(r"\{\s*id:\s*'([^']+)'\s*,\s*alt:\s*'([^']*)'\s*\}", src)
    # отзывы: { name: '…', date: '…', text: '…' } — апостроф внутри текста не используйте
    cfg['reviews'] = re.findall(r"\{\s*name:\s*'([^']*)'\s*,\s*date:\s*'([^']*)'\s*,\s*text:\s*'([^']*)'\s*\}", src)
    if not cfg['siteUrl'].endswith('/'):
        cfg['siteUrl'] += '/'
    return cfg


# ---------- помощники ----------
def put(text, name, content):
    """Заменить содержимое между <!--build:name--> и <!--/build:name-->."""
    pat = re.compile(r'(<!--build:' + name + r'-->).*?(<!--/build:' + name + r'-->)', re.S)
    if not pat.search(text):
        return text
    return pat.sub(lambda m: m.group(1) + content + m.group(2), text)


def set_href(text, attr, url):
    return re.sub(r'(<a\b[^>]*\b' + attr + r'\b[^>]*\bhref=")[^"]*(")',
                  lambda m: m.group(1) + html.escape(url, quote=True) + m.group(2), text)


def set_text(text, attr, value):
    return re.sub(r'(<(\w+)\b[^>]*\b' + attr + r'\b[^>]*>)[^<]*(</\2>)',
                  lambda m: m.group(1) + html.escape(value) + m.group(3), text)


def strip_tags(s):
    s = re.sub(r'<!--.*?-->', '', s, flags=re.S)
    s = re.sub(r'<svg\b.*?</svg>', '', s, flags=re.S)
    s = re.sub(r'<[^>]+>', '', s)
    return re.sub(r'\s+', ' ', html.unescape(s)).strip()


def is_set(v):
    return bool(v) and v.rstrip('/') not in ('https://instagram.com', 'https://t.me', 'https://www.instagram.com')


# ---------- блоки разметки ----------
def picture(base, alt, sizes, lazy=True, w=600, h=750):
    a = html.escape(alt, quote=True)
    load = ' loading="lazy"' if lazy else ''
    return (f'<picture>'
            f'<source type="image/avif" srcset="{base}-600.avif 600w, {base}-900.avif 900w, {base}-1200.avif 1200w" sizes="{sizes}">'
            f'<img src="{base}-600.webp" srcset="{base}-600.webp 600w, {base}-900.webp 900w, {base}-1200.webp 1200w" sizes="{sizes}" '
            f'width="{w}" height="{h}" alt="{a}"{load} decoding="async"></picture>')


def expo(cfg):
    out = []
    for wid, alt in cfg['works']:
        base = 'assets/works/' + wid
        out.append('        <figure class="expo__frame">\n'
                   '          <div class="expo__media">' + picture(base, alt, '(min-width: 1024px) 72vh, calc(100vw - 32px)', w=1200, h=1500) + '</div>\n'
                   '          <div class="expo__shade" aria-hidden="true"></div>\n'
                   '        </figure>')
    return '\n' + '\n'.join(out) + '\n'


def grid(cfg):
    out = []
    for wid, alt in cfg['works']:
        base = 'assets/works/' + wid
        a = html.escape(alt, quote=True)
        out.append(f'        <a class="work" href="{base}-full.webp" data-full-avif="{base}-full.avif" '
                   f'data-full-webp="{base}-full.webp" aria-label="Открыть: {a}">'
                   + picture(base, alt, '(min-width: 1320px) 302px, (min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw')
                   + '</a>')
    return '\n' + '\n'.join(out) + '\n'


def reviews(cfg):
    out = []
    for name, date, text in cfg['reviews']:
        out.append('            <figure class="review">\n'
                   f'              <blockquote class="review__text"><p>{html.escape(text)}</p></blockquote>\n'
                   f'              <figcaption class="review__meta"><span class="review__name">{html.escape(name)}</span>'
                   f'<span class="review__date">{html.escape(date)}</span><span class="review__src">2GIS</span></figcaption>\n'
                   '            </figure>')
    return '\n' + '\n'.join(out) + '\n'


def wa_url(cfg):
    return 'https://wa.me/' + re.sub(r'\D', '', cfg['whatsappNumber']) + '?text=' + quote(cfg['whatsappText'])


def head(cfg, page):
    url = cfg['siteUrl'] + ('' if page == 'index.html' else page)
    img = cfg['siteUrl'] + 'assets/img/og.jpg'
    return ('\n  <link rel="canonical" href="' + url + '">\n'
            '  <meta property="og:url" content="' + url + '">\n'
            '  <meta property="og:image" content="' + img + '">\n'
            '  <meta name="twitter:image" content="' + img + '">\n  ')


def jsonld(cfg, page_html):
    site = cfg['siteUrl']
    parlor = {
        '@context': 'https://schema.org',
        '@type': 'TattooParlor',
        '@id': site + '#studio',
        'name': 'AKIOTOO',
        'alternateName': ['Тату-студия AKIOTOO', 'AKIOTOO тату Костанай'],
        'description': 'Тату-студия в Костанае. Мастер Pavel Ghost (Павел Гоуст): индивидуальные эскизы, '
                       'blackwork, графика, дарк-арт, леттеринг. Бесплатная консультация.',
        'url': site,
        'image': [site + 'assets/img/og.jpg', site + 'assets/img/hero-1600.webp'],
        'logo': site + 'assets/img/logo-700.webp',
        'address': {
            '@type': 'PostalAddress',
            'streetAddress': cfg['street'],
            'addressLocality': cfg['city'],
            'addressRegion': cfg['region'],
            'addressCountry': 'KZ',
            'postalCode': cfg['postalCode'],
        },
        'areaServed': {'@type': 'City', 'name': cfg['city']},
        'employee': {'@type': 'Person', 'name': 'Pavel Ghost', 'alternateName': 'Павел Гоуст', 'jobTitle': 'Тату-мастер'},
    }
    if cfg['lat'] and cfg['lon']:
        parlor['geo'] = {'@type': 'GeoCoordinates', 'latitude': cfg['lat'], 'longitude': cfg['lon']}
    digits = re.sub(r'\D', '', cfg['whatsappNumber'])
    if digits and set(digits[1:]) != {'0'}:
        parlor['telephone'] = '+' + digits
    gis = cfg['link'] if cfg['link'] and '/search/' not in cfg['link'] else ''  # поиск — не карточка студии
    same = [u for u in (cfg['instagram'], cfg['telegram'], cfg['sketchInstagram'], gis) if is_set(u)]
    if same:
        parlor['sameAs'] = same
    if gis:
        parlor['hasMap'] = gis
    if cfg['openingHours']:
        parlor['openingHours'] = cfg['openingHours']
    if cfg['priceRange']:
        parlor['priceRange'] = cfg['priceRange']

    qa = []
    for item in re.findall(r'<details\b[^>]*\bdata-faq\b[^>]*>(.*?)</details>', page_html, re.S):
        q = re.search(r'<summary[^>]*>(.*?)</summary>', item, re.S)
        a = re.search(r'<div class="faq__a">(.*?)</div>', item, re.S)
        if q and a:
            qa.append({'@type': 'Question', 'name': strip_tags(q.group(1)),
                       'acceptedAnswer': {'@type': 'Answer', 'text': strip_tags(a.group(1))}})
    blocks = [parlor]
    if qa:
        blocks.append({'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': qa})
    return ''.join('\n  <script type="application/ld+json">' + json.dumps(b, ensure_ascii=False, indent=2)
                   .replace('\n', '\n  ') + '</script>' for b in blocks) + '\n  '


def links(text, cfg):
    text = set_href(text, 'data-wa', wa_url(cfg))
    # кнопки записи — в Telegram или WhatsApp (booking в конфиге)
    tg = cfg['booking'] != 'whatsapp' and is_set(cfg['telegram'])
    text = set_href(text, 'data-book', cfg['telegram'] if tg else wa_url(cfg))
    if is_set(cfg['telegram']):
        text = set_href(text, 'data-tg', cfg['telegram'])
    if is_set(cfg['instagram']):
        text = set_href(text, 'data-ig', cfg['instagram'])
    if is_set(cfg['sketchInstagram']):
        text = set_href(text, 'data-sketch', cfg['sketchInstagram'])
    if cfg['link']:
        text = set_href(text, 'data-2gis', cfg['link'])
    if cfg['reviewsLink']:
        text = set_href(text, 'data-2gis-reviews', cfg['reviewsLink'])
    if cfg['rating']:
        text = set_text(text, 'data-rating', cfg['rating'])
    if cfg['ratingCount']:
        text = set_text(text, 'data-rating-count', cfg['ratingCount'])
    digits = re.sub(r'\D', '', cfg['whatsappNumber'])
    if digits:
        text = set_href(text, 'data-phone', 'tel:+' + digits)
        if cfg['phoneDisplay']:
            text = set_text(text, 'data-phone', cfg['phoneDisplay'])
    if cfg['address']:
        text = set_text(text, 'data-address', cfg['address'])
    if cfg['addressNote']:
        text = set_text(text, 'data-address-note', cfg['addressNote'])
    if cfg['sketchHandle']:
        text = re.sub(r'(Идеи и эскизы → )@[\w.]+', lambda m: m.group(1) + cfg['sketchHandle'], text)
    return text


def main():
    cfg = load_config()
    if not cfg['works']:
        sys.exit('В config.js не найдены работы (works).')

    p = ROOT / 'index.html'
    t = p.read_text(encoding='utf-8')
    t = put(t, 'head', head(cfg, 'index.html'))
    t = put(t, 'expo', expo(cfg))
    t = put(t, 'reviews', reviews(cfg))
    price = f'Небольшие работы — от&nbsp;{html.escape(cfg["priceFrom"])}&nbsp;₸. ' if cfg['priceFrom'] else ''
    t = put(t, 'price', price)
    t = re.sub(r'(<section class="manifest" data-block="manifest")( hidden)?',
               lambda m: m.group(1) + ('' if cfg['manifest'] else ' hidden'), t)
    t = links(t, cfg)
    t = put(t, 'jsonld', jsonld(cfg, t))
    p.write_text(t, encoding='utf-8')

    p = ROOT / 'works.html'
    t = p.read_text(encoding='utf-8')
    t = put(t, 'head', head(cfg, 'works.html'))
    t = put(t, 'grid', grid(cfg))
    t = links(t, cfg)
    p.write_text(t, encoding='utf-8')

    today = datetime.date.today().isoformat()
    site = cfg['siteUrl']
    (ROOT / 'sitemap.xml').write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f'  <url><loc>{site}</loc><lastmod>{today}</lastmod><priority>1.0</priority></url>\n'
        f'  <url><loc>{site}works.html</loc><lastmod>{today}</lastmod><priority>0.8</priority></url>\n'
        '</urlset>\n', encoding='utf-8')
    (ROOT / 'robots.txt').write_text(
        'User-agent: *\nAllow: /\n\nSitemap: ' + site + 'sitemap.xml\n', encoding='utf-8')

    print('Готово:', site, '| работ:', len(cfg['works']), '| отзывов:', len(cfg['reviews']),
          '| манифест:', 'вкл' if cfg['manifest'] else 'выкл')


if __name__ == '__main__':
    main()
