import { readFile } from 'node:fs/promises';
import { locales, translation } from '../public/_gufram/catalog-model.js';

const shellFiles = {
  vi: new URL('../public/san-pham/cactus/index.html', import.meta.url),
  en: new URL('../public/en/products/cactus/index.html', import.meta.url),
};
const cached = new Map();
const escape = (value = '') => String(value).replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[c]);

async function shell(locale) {
  if (!cached.has(locale)) {
    cached.set(locale, readFile(shellFiles[locale], 'utf8').then((html) => {
      const prefix = html.slice(0, html.indexOf('<div data-pjax="wrapper">'));
      if (!prefix || !prefix.includes('g-header__logo')) throw new Error('Shell missing its site header');
      return prefix
        .replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi, '')
        .replace(/<link\b[^>]*rel="(?:alternate|canonical)"[^>]*>/gi, '')
        .replace(/<meta\b[^>]*(?:name="description"|property="og:[^"]*"|name="twitter:[^"]*"|property="article:[^"]*")[^>]*>/gi, '')
        .replace(/<script\b[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi, '');
    }));
  }
  return cached.get(locale);
}

const labels = {
  en: { back: 'Back to products', gallery: 'Product images', details: 'Details' },
  vi: { back: 'Quay lại sản phẩm', gallery: 'Ảnh sản phẩm', details: 'Chi tiết' },
};

export async function renderProduct(product, settings, locale, origin) {
  const item = translation(product, locale);
  const brand = translation(settings, locale).title || 'OTIB';
  const title = item.seoTitle || `${item.title} – ${brand}`;
  const description = item.seoDescription || item.lead;
  const canonical = origin + product.routes[locale];
  const image = product.gallery[0];
  const t = labels[locale];
  const detailsData = JSON.stringify(product).replaceAll('<', '\\u003c');
  const links = locales.filter((lang) => product.routes[lang]).map((lang) =>
    `<link rel="alternate" hreflang="${lang}" href="${escape(origin + product.routes[lang])}">`).join('');
  const schema = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'Product', name: item.title, description,
    image: product.gallery.map((path) => origin + path), url: canonical, brand: { '@type': 'Brand', name: brand },
  }).replaceAll('<', '\\u003c');
  const meta = `<title>${escape(title)}</title>
    <meta name="description" content="${escape(description)}">
    <meta property="og:type" content="product"><meta property="og:title" content="${escape(title)}">
    <meta property="og:site_name" content="${escape(brand)}">
    <meta property="og:description" content="${escape(description)}"><meta property="og:url" content="${escape(canonical)}">
    <meta property="og:image" content="${escape(origin + image)}">
    <link rel="canonical" href="${escape(canonical)}">${links}
    <link rel="stylesheet" href="/_gufram/commerce.css">
    <script type="application/ld+json">${schema}</script>`;

  let prefix = (await shell(locale)).replace('</head>', meta + '</head>');
  const other = locale === 'en' ? 'vi' : 'en';
  prefix = prefix.replace(/href="[^"]+" class="g-cta no-pjax">(?=\s*<span>\s*<svg)/, (start) =>
    start.replace(/href="[^"]+"/, `href="${escape(product.routes[other] ?? (other === 'en' ? '/en/' : '/'))}"`));
  const metadata = [product.author, product.year].filter(Boolean).map(escape).join(' · ');
  const details = item.description.split(/\n+/).map((paragraph) => paragraph.trim()).filter(Boolean)
    .map((paragraph) => `<p>${escape(paragraph)}</p>`).join('');
  const thumbs = product.gallery.map((src, i) =>
    `<button type="button" data-shop-image="${escape(src)}" aria-label="${escape(t.gallery)} ${i + 1}" aria-pressed="${i === 0}"><img src="${escape(src)}" alt="" loading="lazy"></button>`).join('');
  return `${prefix}
    <div data-pjax="wrapper"><main class="g-container otib-product" data-pjax="container" data-pjax-namespace="detail" data-page-name="false" data-shop-product>
      <div class="otib-product-media">
        <a class="otib-product-back" href="${locale === 'en' ? '/en/' : '/'}">← ${t.back}</a>
        <div class="otib-product-picture" js-transition-target><img data-shop-hero src="${escape(image)}" alt="${escape(item.title)}" fetchpriority="high"></div>
        ${product.gallery.length > 1 ? `<div class="otib-product-thumbnails" aria-label="${t.gallery}">${thumbs}</div>` : ''}
      </div>
      <section class="otib-product-copy">
        <div class="otib-product-kicker">${escape(product.category)}</div>
        <h1 class="-t-title-4" js-split-text>${escape(item.title)}</h1>
        ${metadata ? `<p class="otib-product-byline">${metadata}</p>` : ''}
        ${item.lead ? `<p class="otib-product-lead">${escape(item.lead)}</p>` : ''}
        <div data-shop-offer></div>
        <script type="application/json" data-shop-document>${detailsData}</script>
        ${details ? `<section class="otib-product-details"><h2>${t.details}</h2>${details}</section>` : ''}
      </section>
    </main></div>
    <script src="/_gufram/search.js"></script>
    <script src="/wp-content/themes/gufram/static/js/script.js?v=9.0" async></script>
    </body></html>`;
}
