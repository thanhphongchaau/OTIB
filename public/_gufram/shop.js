import { localeFor, locales, sections, translation } from './catalog-model.js';

const language = {
  vi: {
    buy: 'Mua hàng', quote: 'Yêu cầu báo giá', name: 'Họ tên', country: 'Quốc gia nhận hàng',
    quantity: 'Số lượng', notes: 'Ghi chú', consent: 'Tôi đồng ý cho sử dụng thông tin để phản hồi yêu cầu này.',
    send: 'Gửi yêu cầu', received: 'Đã nhận yêu cầu.', failure: 'Gửi thất bại. Vui lòng thử lại.',
    sku: 'Biến thể', stock: 'Còn hàng', sold: 'Hết hàng', spec: 'Tải tài liệu kỹ thuật PDF',
    material: 'Vật liệu', size: 'Kích thước',
  },
  en: {
    buy: 'Purchase', quote: 'Request a quote', name: 'Name', country: 'Destination country',
    quantity: 'Quantity', notes: 'Notes', consent: 'I agree to the use of my details to answer this request.',
    send: 'Submit request', received: 'Request received.', failure: 'Unable to submit. Please try again.',
    sku: 'Variant', stock: 'In stock', sold: 'Out of stock', spec: 'Download technical PDF',
    material: 'Materials', size: 'Dimensions',
  },
};

let snapshot;

export function shopSnapshot() {
  snapshot ??= fetch('/api/storefront/', { signal: AbortSignal.timeout(3500) })
    .then((response) => response.ok ? response.json() : null)
    .catch(() => null);
  return snapshot;
}

const node = (tag, cls, content) => {
  const result = document.createElement(tag);
  if (cls) result.className = cls;
  if (content) result.textContent = content;
  return result;
};

function useStyles() {
  if (document.querySelector('link[href="/_gufram/commerce.css"]')) return;
  const style = node('link');
  style.rel = 'stylesheet';
  style.href = '/_gufram/commerce.css';
  document.head.append(style);
}

function photo(src, title = '') {
  const image = node('img');
  image.src = src;
  image.alt = title;
  image.loading = 'lazy';
  return image;
}

function applyBrand(settings, path) {
  const locale = localeFor(path);
  const site = translation(settings, locale);
  const home = path === '/' || path === '/en/';
  if (site.title) {
    if (home) document.title = site.title;
    const siteName = document.querySelector('meta[property="og:site_name"]');
    if (siteName) siteName.content = site.title;
  }
  if (site.description && home) {
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = node('meta');
      meta.name = 'description';
      document.head.append(meta);
    }
    meta.content = site.description;
  }
  if (settings.logo) {
    useStyles();
    for (const target of document.querySelectorAll('.g-header__logo > span:first-child, .g-preloader__logo')) {
      if (target.querySelector('.otib-site-logo')) continue;
      target.classList.add('otib-brand-slot');
      target.querySelector('svg')?.setAttribute('aria-hidden', 'true');
      const image = photo(settings.logo, site.title || 'OTIB');
      image.className = 'otib-site-logo';
      image.loading = 'eager';
      target.append(image);
    }
  }
  if (settings.favicon) {
    const icons = document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]');
    for (const icon of icons) {
      icon.href = settings.favicon;
      icon.removeAttribute('type');
      icon.removeAttribute('sizes');
    }
  }
  const links = document.querySelectorAll('.g-header__menu-main a span[data-text]');
  sections.forEach((key, i) => {
    const label = site.nav?.[key];
    if (label && links[i]) {
      links[i].dataset.text = label;
      links[i].textContent = label;
    }
  });
  const policy = document.querySelector('.g-header__policy a');
  if (policy && site.privacy) policy.href = site.privacy;
  if (policy && site.privacyLabel) policy.textContent = site.privacyLabel;
  const newsletter = site.newsletter ?? {};
  for (const [selector, value] of [
    ['.g-header__menu-tabs button[js-nl-btn] span:nth-child(2)', newsletter.title],
    ['.g-header__logo > span:nth-child(3)', newsletter.title],
    ['.g-header__nl-form label[for="g-privacy"]', newsletter.consent],
    ['.g-header__nl-form button span', newsletter.submit],
  ]) {
    const item = document.querySelector(selector);
    if (item && value) item.textContent = value;
  }
  for (const [name, value] of [['MERGE3', newsletter.first], ['MERGE2', newsletter.last], ['MERGE0', newsletter.email]]) {
    const input = document.querySelector(`.g-header__nl-form input[name="${name}"]`);
    if (input && value) input.placeholder = value;
  }
  if (path === '/lien-he/' || path === '/en/contact/') {
    for (const [selector, value, link] of [
      ['a[href^="mailto:"]', settings.email, settings.email ? 'mailto:' + settings.email : ''],
      ['a[href^="tel:"]', settings.phone, settings.phone ? 'tel:' + settings.phone.replace(/\s/g, '') : ''],
      ['a[href^="https://www.google.com/maps/"]', site.address, site.address ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(site.address) : ''],
    ]) {
      if (!value) continue;
      const contact = document.querySelector('[data-pjax="container"] ' + selector);
      if (contact) { contact.textContent = value; contact.href = link; }
    }
  }
  if (site.footer || site.address || settings.email || settings.phone) {
    const contact = document.querySelector('.g-header__copy');
    if (contact) {
      contact.replaceChildren(node('span', '', site.footer || site.address || site.title || 'OTIB'));
      for (const [scheme, value] of [['mailto:', settings.email], ['tel:', settings.phone]]) {
        if (!value) continue;
        const link = node('a', '', value);
        link.href = scheme + value.replace(scheme === 'tel:' ? /\s/g : /\r|\n/g, '');
        contact.append(node('br'), link);
      }
    }
  }
}

function homeCard(product, locale, kind) {
  const item = translation(product, locale);
  const card = node('a', kind === 'grid' ? 'g-grid__card -type-products' : 'g-flow__card position-c2');
  card.href = product.routes[locale];
  card.setAttribute('js-transition-trigger', '');
  if (kind === 'grid') {
    const shell = node('div', 'g-grid__item');
    shell.setAttribute('js-grid-item', '');
    shell.dataset.title = item.title;
    shell.dataset.author = product.author;
    const imageGallery = node('div', 'g-grid__gallery');
    const frame = node('div', '-active');
    frame.append(photo(product.gallery[0], item.title));
    imageGallery.append(frame);
    const picture = node('div');
    picture.append(imageGallery);
    card.append(picture);
    const info = node('div', 'g-grid__info');
    info.setAttribute('js-grid-item-info', '');
    info.append(node('span', '', item.title));
    if (product.author) info.append(node('strong', '', product.author));
    shell.append(card, info);
    return shell;
  }
  const panel = node('div', 'g-flow__panel -h');
  panel.setAttribute('js-flow-item', '');
  card.setAttribute('js-flow-card', '');
  card.classList.add('otib-flow-card');
  const mask = node('div', 'g-flow__mask');
  mask.setAttribute('js-flow-mask', '');
  mask.dataset.title = item.title;
  mask.dataset.author = product.author;
  mask.append(photo(product.gallery[0], item.title));
  card.append(mask);
  panel.append(card);
  return panel;
}

function applyHome(container, products, locale) {
  const grid = container.querySelector('[js-grid]');
  const flow = container.querySelector('[js-flow]');
  if (!grid || !flow) return;
  const live = products.filter((product) => product.routes[locale]);
  const map = new Map(live.map((product) => [product.routes[locale], product]));
  for (const anchor of [...grid.querySelectorAll('a'), ...flow.querySelectorAll('a')]) {
    const product = map.get(anchor.pathname);
    if (!product?.archived) continue;
    const item = translation(product, locale);
    const info = anchor.closest('[js-grid-item]');
    const mask = anchor.querySelector('[js-flow-mask]');
    if (info || mask) (info ?? mask).dataset.title = item.title;
    const caption = info?.querySelector('.g-grid__info span');
    if (caption) caption.textContent = item.title;
    if (product.gallery[0]) {
      const first = anchor.querySelector('img');
      if (first) {
        first.src = product.gallery[0];
        if (first.dataset.src) first.dataset.src = product.gallery[0];
        first.alt = item.title;
      }
    }
  }
  const additions = live.filter((product) => !product.archived && product.gallery.length).reverse();
  grid.prepend(...additions.map((product) => homeCard(product, locale, 'grid')));
  flow.prepend(...additions.map((product) => homeCard(product, locale, 'flow')));
  if (!additions.length) return;
  useStyles();
  flow.querySelectorAll('[js-flow-item]').forEach((panel, i) => { panel.dataset.panelIndex = i + 1; });
  const lines = grid.querySelector('.g-grid__lines-h');
  if (lines) {
    for (let i = 0; i < Math.ceil(additions.length / 2); i++) lines.append(node('span'));
  }
}

function quoteForm(locale, path, selected) {
  const labels = language[locale];
  const group = node('details', 'otib-quote');
  group.append(node('summary', 'otib-buy', labels.quote));
  const form = node('form');
  const input = (label, name, type, limit) => {
    const wrapper = node('label', '', label);
    const field = node('input');
    field.type = type;
    field.name = name;
    field.required = true;
    if (type === 'number') { field.min = 1; field.max = 999; field.value = 1; }
    else field.maxLength = limit;
    wrapper.append(field);
    return wrapper;
  };
  form.append(input(labels.name, 'name', 'text', 100), input('Email', 'email', 'email', 180),
    input(labels.country, 'country', 'text', 80), input(labels.quantity, 'quantity', 'number'));
  const notes = node('label', '', labels.notes);
  const textarea = node('textarea');
  textarea.name = 'notes';
  textarea.maxLength = 2000;
  notes.append(textarea);
  const honey = node('input', 'otib-trap');
  honey.name = 'website';
  honey.tabIndex = -1;
  honey.autocomplete = 'off';
  honey.setAttribute('aria-hidden', 'true');
  const agree = node('label', 'otib-consent');
  const checkbox = node('input');
  checkbox.type = 'checkbox';
  checkbox.name = 'consent';
  checkbox.required = true;
  agree.append(checkbox, node('span', '', labels.consent));
  const message = node('p', 'otib-message');
  message.setAttribute('role', 'status');
  const send = node('button', 'otib-buy', labels.send);
  send.type = 'submit';
  form.append(notes, honey, agree, send, message);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    send.disabled = true;
    try {
      const data = Object.fromEntries(new FormData(form));
      const result = await fetch('/api/quotes/', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, path, consent: checkbox.checked, sku: selected()?.sku ?? '' }),
      });
      if (!result.ok) throw new Error();
      form.reset();
      message.textContent = labels.received;
    } catch {
      message.textContent = labels.failure;
    } finally { send.disabled = false; }
  });
  group.append(form);
  return group;
}

function renderOffer(host, product, locale, path, currency) {
  const labels = language[locale];
  const item = translation(product, locale);
  const choice = node('select');
  const active = () => product.variants[Number(choice.value)];
  if (product.variants.length) {
    const label = node('label', 'otib-variant', labels.sku);
    product.variants.forEach((variant, i) => {
      const option = node('option', '', [variant.label, variant.sku].filter(Boolean).join(' · '));
      option.value = i;
      choice.append(option);
    });
    label.append(choice);
    const info = node('p', 'otib-price');
    function variantDetails() {
      const selected = active();
      if (!selected) return;
      const prices = Object.entries(selected.prices).sort(([a], [b]) => (a === currency ? -1 : b === currency ? 1 : 0))
        .map(([code, value]) => new Intl.NumberFormat(locale, { style: 'currency', currency: code }).format(Number(value)));
      if (selected.stock !== null) prices.push(selected.stock ? labels.stock : labels.sold);
      info.textContent = prices.join(' · ');
      if (selected.image) updateHero(host.closest('[data-pjax="container"]'), selected.image);
    }
    choice.addEventListener('change', variantDetails);
    host.append(label, info);
    variantDetails();
  }
  for (const [label, value] of [[labels.material, product.materials], [labels.size, product.dimensions]]) {
    if (value) host.append(node('p', 'otib-product-fact', `${label} · ${value}`));
  }
  if (product.spec) {
    const link = node('a', 'otib-spec no-pjax', labels.spec);
    link.href = product.spec;
    link.target = '_blank';
    link.rel = 'noopener';
    host.append(link);
  }
  if (product.offerMode === 'link' && item.shopUrl) {
    const link = node('a', 'otib-buy no-pjax', labels.buy);
    link.href = item.shopUrl;
    link.target = '_blank';
    link.rel = 'noopener';
    host.append(link);
  } else if (product.offerMode === 'quote') host.append(quoteForm(locale, path, active));
}

function updateHero(container, src) {
  const image = container.querySelector('[data-shop-hero], .g-pdp__slide[data-initial] .g-pdp__card img');
  if (!image || !src) return;
  image.src = src;
  if (image.dataset.src) image.dataset.src = src;
}

function applyProduct(container, product, locale, path, currency) {
  useStyles();
  const item = translation(product, locale);
  let host = container.querySelector('[data-shop-offer]');
  const managed = container.hasAttribute('data-shop-product');
  if (managed) {
    const thumbButtons = [...container.querySelectorAll('[data-shop-image]')];
    thumbButtons.forEach((button) => button.addEventListener('click', () => {
      updateHero(container, button.dataset.shopImage);
      thumbButtons.forEach((control) => control.setAttribute('aria-pressed', control === button));
    }));
  } else {
    const heading = container.querySelector('h1');
    if (heading && item.title) heading.textContent = item.title;
    const lead = container.querySelector('.g-sidebar__inline p');
    if (lead && item.lead) lead.textContent = item.lead;
    const credits = container.querySelectorAll('.g-sidebar__author span');
    if (credits[0] && product.author) credits[0].textContent = product.author;
    if (credits[1] && product.year) credits[1].textContent = product.year;
    if (product.gallery[0]) updateHero(container, product.gallery[0]);
    const sidebar = container.querySelector('.g-sidebar__ul');
    if (!sidebar) return;
    const buy = sidebar.querySelector('a[href^="https://www.italianradical.design/"]');
    if (buy) buy.closest('li')?.setAttribute('hidden', '');
    host = node('li');
    sidebar.append(host);
    if (item.description) {
      const detail = node('section', 'otib-product-details');
      for (const line of item.description.split(/\n+/).filter(Boolean)) detail.append(node('p', '', line));
      host.append(detail);
    }
  }
  if (item.seoTitle) document.title = item.seoTitle;
  else if (!managed && item.title) document.title = item.title;
  host.classList.add('otib-commercial');
  if (managed) host.replaceChildren();
  renderOffer(host, product, locale, path, currency);
}

export async function applyShop(container, path) {
  if (!path || !container) return;
  const store = await shopSnapshot();
  const locale = localeFor(path);
  const { settings, products } = store ?? { settings: {}, products: [] };
  applyBrand(settings, path);
  if (path === '/' || path === '/en/') applyHome(container, products, locale);
  const embedded = container.querySelector('[data-shop-document]');
  const product = products.find((entry) => entry.routes[locale] === path) ?? (embedded ? JSON.parse(embedded.textContent) : null);
  if (product) {
    applyProduct(container, product, locale, path, settings.currency);
    const alternateLocale = locales.find((candidate) => candidate !== locale);
    const switcher = document.querySelector('.g-header__menu-tabs.-top a.no-pjax');
    if (switcher && product.routes[alternateLocale]) switcher.href = product.routes[alternateLocale];
  }
}

export async function augmentSearch(entries, locale) {
  const store = await shopSnapshot();
  if (!store?.products.length) return entries;
  const managed = new Map(store.products.filter((record) => record.routes[locale]).map((record) => {
    const item = translation(record, locale);
    const link = record.routes[locale];
    return [link, { title: item.title, text: item.lead, link }];
  }));
  return [...managed.values(), ...entries.filter(({ link }) => !managed.has(link))];
}
