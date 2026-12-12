import { currencies, locales, sections, requestStatuses, translation } from '/_gufram/catalog-model.js';
import { navigation, normalize } from './navigation.js';

const $ = (id) => document.getElementById(id);
const localeLabels = { vi: 'Tiếng Việt', en: 'Tiếng Anh' };
const newsletterFields = { title: 'Nhãn bản tin', first: 'Nhãn tên', last: 'Nhãn họ', email: 'Nhãn email', consent: 'Nội dung đồng ý', submit: 'Nút gửi' };
const navLabels = ['Sản phẩm', 'Lịch sử', 'Tác giả', 'Triển lãm', 'Tin tức', 'Liên hệ'];
const statuses = { new: 'Mới', reviewing: 'Đang xử lý', closed: 'Đã đóng' };

function elt(tag, cls, content = '') {
  const element = document.createElement(tag);
  if (cls) element.className = cls;
  element.textContent = content;
  return element;
}

function control(label, input) {
  const wrapper = elt('label', '', label);
  wrapper.append(input);
  return wrapper;
}

const currencyOptions = () => currencies.map((code) => `<option value="${code}">${code}</option>`).join('');
const fileURL = (path) => /^\/(?:wp-content\/uploads\/|api\/media\/\?file=)[^/\\].*/.test(path) ? path : '';
const urlLast = (path) => path.split('/').at(-1);

export async function request(path, options) {
  const response = await fetch(path, options);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Không xử lý được yêu cầu.');
  return result;
}

export const operation = (path, body) => request(path, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});

export function upload(file) {
  const data = new FormData();
  data.append('file', file);
  return request('/api/media/', { method: 'POST', body: data }).then(({ file }) => file);
}

function localeForms() {
  $('brand-locales').innerHTML = locales.map((locale) => `
    <fieldset class="locale-fields" data-brand-fields="${locale}" ${locale === 'en' ? 'hidden' : ''}>
      <legend>${localeLabels[locale]}</legend>
      <label>Tiêu đề website<input name="${locale}-title" maxlength="100" placeholder="OTIB"></label>
      <label>Mô tả SEO<textarea name="${locale}-description" maxlength="320" rows="2"></textarea></label>
      <label>Địa chỉ công ty<input name="${locale}-address" maxlength="500"></label>
      <label>URL chính sách bảo mật<input name="${locale}-privacy" type="url" maxlength="800"></label>
      <label>Nhãn quyền riêng tư<input name="${locale}-privacyLabel" maxlength="100"></label>
      <label>Dòng thông tin cuối menu<textarea name="${locale}-footer" maxlength="500" rows="2"></textarea></label>
      <details><summary>Biểu mẫu bản tin</summary>
        ${Object.entries(newsletterFields).map(([key, label]) => `<label>${label}${key === 'consent' ? `<textarea name="${locale}-nl-${key}" maxlength="1200" rows="3"></textarea>` : `<input name="${locale}-nl-${key}" maxlength="65">`}</label>`).join('')}
      </details>
      <details><summary>Nhãn menu</summary>
        ${sections.map((key, i) => `<label>${navLabels[i]}<input name="${locale}-${key}" maxlength="36"></label>`).join('')}
      </details>
    </fieldset>`).join('');

  $('product-locales').innerHTML = locales.map((locale) => `
    <fieldset class="locale-fields product-copy" data-product-fields="${locale}" ${locale === 'en' ? 'hidden' : ''}>
      <legend class="sr-only">${localeLabels[locale]}</legend>
      <label>Tên sản phẩm<input name="${locale}-title" maxlength="160"></label>
      <label>Đoạn giới thiệu<textarea name="${locale}-lead" maxlength="1000" rows="3"></textarea></label>
      <label>Mô tả chi tiết<textarea name="${locale}-description" maxlength="10000" rows="6"></textarea></label>
      <label>URL mua hàng tại cửa hàng đối tác<input name="${locale}-shopUrl" type="url" maxlength="800"></label>
      <details><summary>SEO của sản phẩm</summary>
        <label>Tiêu đề SEO<input name="${locale}-seoTitle" maxlength="100"></label>
        <label>Mô tả SEO<textarea name="${locale}-seoDescription" maxlength="320" rows="2"></textarea></label>
      </details>
    </fieldset>`).join('');
}

function priceRow(currency, price, changed) {
  const row = elt('div', 'price-row');
  const select = elt('select');
  select.dataset.code = '';
  select.innerHTML = currencyOptions();
  select.value = currency;
  const amount = elt('input');
  amount.dataset.amount = '';
  amount.inputMode = 'decimal';
  amount.value = price;
  const remove = elt('button', 'secondary', 'Bỏ giá');
  remove.type = 'button';
  remove.addEventListener('click', () => { row.remove(); changed(); });
  row.append(control('Tiền tệ', select), control('Giá niêm yết', amount), remove);
  return row;
}

function variantRow(variant, changed) {
  const row = elt('fieldset', 'variant-row');
  const heading = elt('legend', '', variant.sku ? `SKU ${variant.sku}` : 'Biến thể mới');
  const input = (tag, value = '', type = 'text') => {
    const field = elt('input');
    field.dataset[tag] = '';
    field.value = value;
    field.type = type;
    return field;
  };
  const code = input('sku', variant.sku);
  code.required = true;
  code.maxLength = 60;
  code.addEventListener('input', () => {
    heading.textContent = code.value.trim() ? `SKU ${code.value.trim()}` : 'Biến thể mới';
  });
  const stock = input('stock', variant.stock ?? '', 'number');
  stock.min = 0;
  stock.max = 999999;
  const label = input('label', variant.label);
  label.maxLength = 100;
  const image = input('image', variant.image);
  const fields = elt('div', 'form-grid');
  fields.append(control('SKU', code), control('Tên màu / chất liệu', label), control('Tồn kho', stock), control('URL ảnh biến thể', image));
  const prices = elt('div');
  for (const [currency, amount] of Object.entries(variant.prices ?? {})) prices.append(priceRow(currency, amount, changed));
  const actions = elt('div', 'button-row');
  const add = elt('button', 'secondary', 'Thêm giá theo tiền tệ');
  add.type = 'button';
  add.addEventListener('click', () => {
    const used = new Set([...prices.querySelectorAll('select')].map(({ value }) => value));
    const next = currencies.find((currency) => !used.has(currency));
    if (next) {
      const price = priceRow(next, '', changed);
      prices.append(price);
      price.querySelector('[data-amount]').focus();
      changed();
    }
  });
  const remove = elt('button', 'secondary', 'Bỏ biến thể');
  remove.type = 'button';
  remove.addEventListener('click', () => {
    row.remove();
    changed();
    $('add-variant').focus();
  });
  actions.append(add, remove);
  row.append(heading, fields, prices, actions);
  return row;
}

function getVariants() {
  return [...$('variants').children].map((row) => {
    const get = (tag) => row.querySelector(`[data-${tag}]`).value;
    const prices = {};
    for (const price of row.querySelectorAll('.price-row')) {
      const value = price.querySelector('[data-amount]').value.trim();
      const currency = price.querySelector('[data-code]').value;
      if (!value) continue;
      if (Object.hasOwn(prices, currency)) throw new Error(`Mỗi biến thể chỉ có một giá ${currency}.`);
      prices[currency] = value;
    }
    return { sku: get('sku'), label: get('label'), stock: get('stock'), image: get('image'), prices };
  });
}

function showLocale(group, locale) {
  for (const panel of document.querySelectorAll(`[data-${group}-fields]`)) {
    panel.hidden = panel.getAttribute(`data-${group}-fields`) !== locale;
  }
  for (const tab of document.querySelectorAll(`[data-${group}-locale]`)) {
    tab.setAttribute('aria-pressed', tab.getAttribute(`data-${group}-locale`) === locale);
  }
}

export function workspace(setStatus, updatePageProducts) {
  const brandForm = $('brand-form');
  const productForm = $('product-form');
  const directory = $('product-directory');
  const editor = $('product-editor-section');
  const statusTabs = [...document.querySelectorAll('[data-catalog-state]')];
  const collator = new Intl.Collator('vi', { sensitivity: 'base', numeric: true });
  const pageSize = 20;
  const field = (form, name) => form.elements.namedItem(name);
  const productKeys = ['slug', 'category', 'author', 'year', 'materials', 'dimensions', 'spec', 'offerMode'];
  const productText = ['title', 'lead', 'description', 'seoTitle', 'seoDescription', 'shopUrl'];
  let current = null;
  let selected = null;
  let catalogPage = 1;
  let catalogState = '';
  let productDirty = false;
  let productSaving = false;
  let productUploads = 0;
  let mediaCursor;
  let quoteCursor;
  const nav = navigation(view);
  localeForms();
  document.querySelector('[data-currencies]').innerHTML = currencyOptions();

  function renderStats() {
    const records = Object.values(current.products);
    const archived = new Set(current.archive.map(({ id }) => id));
    $('catalog-count').textContent = current.archive.length + records.filter(({ draft }) => !archived.has(draft.id)).length;
    $('live-count').textContent = records.filter(({ live }) => live).length;
    $('draft-count').textContent = records.filter(hasDraft).length;
  }

  function titleOf(product) {
    return translation(product, 'vi').title || translation(product, 'en').title || product.slug;
  }

  function catalogRow(item, authored) {
    const row = elt('tr');
    const cell = elt('td');
    const button = elt('button', 'resource-link');
    button.type = 'button';
    if (selected?.id === item.id) button.setAttribute('aria-current', 'true');
    const thumbnail = elt('span', 'product-thumb');
    if (fileURL(item.gallery[0])) {
      const image = elt('img');
      image.src = item.gallery[0];
      image.alt = '';
      image.loading = 'lazy';
      thumbnail.append(image);
    } else {
      thumbnail.textContent = '—';
      thumbnail.setAttribute('aria-hidden', 'true');
    }
    const copy = elt('span', 'resource-item-copy');
    const sku = item.variants[0]?.sku;
    copy.append(elt('strong', '', titleOf(item)), elt('small', 'muted', [item.author, sku].filter(Boolean).join(' · ') || item.slug));
    button.append(thumbnail, copy);
    button.addEventListener('click', () => selectProduct(item, true));
    cell.append(button);
    const state = !authored ? 'Catalog gốc' : !authored.live ? 'Bản nháp' :
      hasDraft(authored) ? 'Có bản nháp' : 'Đã xuất bản';
    const status = elt('td');
    status.append(elt('span', `state-badge ${authored?.live && !hasDraft(authored) ? 'is-live' : ''}`, state));
    row.append(cell, elt('td', 'wide-column', item.category || '—'),
      elt('td', 'wide-column', item.variants.length ? String(item.variants.length) : '—'), status);
    return row;
  }

  function hasDraft({ draft, live }) {
    return JSON.stringify(draft) !== JSON.stringify(live);
  }

  function productList() {
    if (!current) return;
    const search = normalize($('product-filter').value);
    const categorySelect = $('product-category');
    const sort = $('product-sort').value;
    const items = Object.values(current.products).map(({ draft }) => draft)
      .concat(current.archive.filter(({ id }) => !Object.hasOwn(current.products, id)));
    const categories = [...new Set(items.map(({ category }) => category).filter(Boolean))].sort(collator.compare);
    const chosen = categorySelect.value;
    categorySelect.replaceChildren(new Option('Tất cả danh mục', ''), ...categories.map((name) => new Option(name, name)));
    categorySelect.value = categories.includes(chosen) ? chosen : '';
    const counts = { '': 0, archive: 0, live: 0, draft: 0 };
    const matches = [];
    for (const item of items) {
      if (categorySelect.value && item.category !== categorySelect.value) continue;
      const terms = [item.slug, item.category, item.author, ...locales.map((locale) => translation(item, locale).title),
        ...item.variants.map(({ sku }) => sku)];
      if (!normalize(terms.join(' ')).includes(search)) continue;
      const authored = current.products[item.id];
      const states = [''];
      if (authored?.live) states.push('live');
      if (authored && hasDraft(authored)) states.push('draft');
      if (!authored) states.push('archive');
      for (const state of states) counts[state]++;
      if (states.includes(catalogState)) matches.push(item);
    }
    if (sort === 'recent') matches.sort((a, b) =>
      (current.products[b.id]?.updatedAt ?? '').localeCompare(current.products[a.id]?.updatedAt ?? ''));
    else matches.sort((a, b) => collator.compare(titleOf(a), titleOf(b)) * (sort === 'name' ? 1 : -1));
    for (const tab of statusTabs) {
      const state = tab.dataset.catalogState;
      tab.querySelector('span').textContent = String(counts[state]);
      tab.setAttribute('aria-pressed', String(state === catalogState));
    }
    const pages = Math.max(1, Math.ceil(matches.length / pageSize));
    catalogPage = Math.max(1, Math.min(pages, catalogPage));
    const start = (catalogPage - 1) * pageSize;
    $('product-count').textContent = matches.length ? `${start + 1}–${Math.min(start + pageSize, matches.length)} / ${matches.length} sản phẩm` : '0 sản phẩm';
    $('product-count-position').textContent = `${catalogPage} / ${pages}`;
    $('product-count-prev').disabled = catalogPage === 1;
    $('product-count-next').disabled = catalogPage === pages;
    $('product-empty').hidden = Boolean(matches.length);
    $('product-list').replaceChildren(...matches.slice(start, start + pageSize).map((item) => catalogRow(item, current.products[item.id])));
  }

  function productLocaleValues(source, locale) {
    for (const key of productText) field(productForm, `${locale}-${key}`).value = source.i18n?.[locale]?.[key] ?? '';
  }

  function renderGallery() {
    const gallery = field(productForm, 'gallery');
    const entries = gallery.value.split(/\r?\n/).map((value) => value.trim()).filter(Boolean);
    const grid = $('gallery-preview');
    grid.replaceChildren(...entries.flatMap((path, index) => {
      if (!fileURL(path)) return [];
      const item = elt('div', 'gallery-item');
      const picture = elt('img');
      picture.src = path;
      picture.alt = '';
      picture.loading = 'lazy';
      const actions = elt('div', 'gallery-actions');
      const saveGallery = () => {
        gallery.value = entries.join('\n');
        markProductDirty();
        renderGallery();
        const next = grid.querySelector('.gallery-actions button') ?? $('upload-gallery');
        next.focus();
      };
      if (!index) actions.append(elt('span', 'state-badge', 'Ảnh bìa'));
      else {
        const cover = elt('button', 'text-button', 'Đặt làm bìa');
        cover.type = 'button';
        cover.setAttribute('aria-label', `Đặt ảnh ${index + 1} làm bìa`);
        cover.addEventListener('click', () => {
          entries.unshift(...entries.splice(index, 1));
          saveGallery();
        });
        actions.append(cover);
      }
      const remove = elt('button', 'text-button', 'Bỏ ảnh');
      remove.type = 'button';
      remove.setAttribute('aria-label', `Bỏ ảnh ${index + 1}`);
      remove.addEventListener('click', () => {
        entries.splice(index, 1);
        saveGallery();
      });
      actions.append(remove);
      item.append(picture, actions);
      return [item];
    }));
    if (!grid.childElementCount) grid.append(elt('p', 'muted gallery-empty', 'Chưa có ảnh sản phẩm.'));
  }

  function markProductDirty() {
    productDirty = true;
    $('product-unsaved').hidden = false;
    $('variant-empty').hidden = Boolean($('variants').childElementCount);
  }

  function setProductBusy() {
    const busy = productSaving || productUploads > 0;
    editor.setAttribute('aria-busy', String(busy));
    $('product-fields').inert = productSaving;
    for (const button of productForm.querySelectorAll('[type="submit"], #unpublish')) button.disabled = busy;
  }

  function canLeaveProduct() {
    if (productSaving || productUploads > 0) {
      setStatus('Hãy đợi thao tác sản phẩm hoàn tất.');
      return false;
    }
    return !productDirty || confirm('Bỏ các thay đổi chưa lưu của sản phẩm này?');
  }

  function showProductList(focus = false) {
    directory.hidden = false;
    editor.hidden = true;
    productDirty = false;
    productList();
    if (focus) {
      window.scrollTo(0, 0);
      const selectedRow = $('product-list').querySelector('[aria-current]');
      (selectedRow ?? $('product-filter')).focus();
    }
  }

  function selectProduct(source, focus = false, locale = 'vi') {
    selected = source;
    const record = source ?? {};
    const stored = current.products[record.id];
    $('product-heading').textContent = titleOf(record) || 'Sản phẩm mới';
    $('product-state').textContent = stored?.live
      ? (hasDraft(stored) ? 'Đã xuất bản · Có nháp' : 'Đã xuất bản')
      : stored ? 'Bản nháp' : record.id ? 'Catalog gốc' : 'Chưa lưu';
    $('product-state').classList.toggle('is-live', Boolean(stored?.live));
    $('unpublish').hidden = !stored?.live;
    const routes = (stored?.live ?? (record.id?.startsWith('archive:') ? record : {})).routes ?? {};
    $('product-buttons').replaceChildren(...Object.entries(routes).map(([locale, path]) => {
      const link = elt('a', 'action-link', `Xem bản ${locale.toUpperCase()} ↗`);
      link.href = path;
      link.target = '_blank';
      link.rel = 'noopener';
      return link;
    }));
    for (const key of productKeys) field(productForm, key).value = record[key] ?? (key === 'offerMode' ? 'off' : '');
    field(productForm, 'slug').readOnly = Boolean(record.id);
    field(productForm, 'gallery').value = (record.gallery ?? []).join('\n');
    for (const locale of locales) productLocaleValues(record, locale);
    $('variants').replaceChildren(...(record.variants ?? []).map((variant) => variantRow(variant, markProductDirty)));
    $('variant-empty').hidden = Boolean($('variants').childElementCount);
    showLocale('product', locale);
    directory.hidden = true;
    editor.hidden = false;
    productDirty = false;
    $('product-unsaved').hidden = true;
    renderGallery();
    if (focus) {
      window.scrollTo(0, 0);
      $('product-heading').focus({ preventScroll: true });
    }
  }

  function slugFromTitle() {
    const slug = field(productForm, 'slug');
    if (slug.readOnly || slug.value.trim()) return;
    const title = field(productForm, 'vi-title').value || field(productForm, 'en-title').value;
    slug.value = normalize(title)
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 90).replace(/-$/, '');
  }

  function writeProduct() {
    return {
      ...Object.fromEntries(productKeys.map((key) => [key, field(productForm, key).value])),
      gallery: field(productForm, 'gallery').value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean),
      variants: getVariants(),
      i18n: Object.fromEntries(locales.map((locale) => [locale, Object.fromEntries(productText.map((key) =>
        [key, field(productForm, `${locale}-${key}`).value]))])),
    };
  }

  async function saveProduct(action) {
    if (!current || productSaving || productUploads) return;
    if (action === 'product-unpublish' && (productDirty || !confirm('Gỡ bản sản phẩm đang hiển thị trên website?'))) {
      if (productDirty) setStatus('Hãy lưu bản nháp trước khi gỡ bản xuất bản.', true);
      return;
    }
    const loaded = current;
    const locale = productForm.querySelector('[data-product-locale][aria-pressed="true"]').dataset.productLocale;
    productSaving = true;
    setProductBusy();
    try {
      slugFromTitle();
      const id = selected?.id;
      const body = action === 'product-unpublish' ? {} : { product: writeProduct() };
      const saved = await operation('/api/admin/', { ...body, action, id, version: current.version });
      if (current !== loaded) return;
      current.version = saved.version;
      current.products[saved.record.draft.id] = saved.record;
      updatePageProducts(current.products);
      selectProduct(saved.record.draft, false, locale);
      renderStats();
      setStatus(action === 'product-publish' ? 'Đã xuất bản lên catalog.' : action === 'product-unpublish' ? 'Đã gỡ bản xuất bản.' : 'Đã lưu bản nháp.');
    } catch (error) {
      setStatus(error.message, true);
    } finally {
      productSaving = false;
      setProductBusy();
    }
  }

  function renderBrand() {
    const { settings } = current;
    for (const key of ['logo', 'favicon', 'email', 'phone', 'currency']) field(brandForm, key).value = settings[key] ?? (key === 'currency' ? 'EUR' : '');
    for (const locale of locales) {
      const copy = settings.i18n?.[locale] ?? {};
      for (const key of ['title', 'description', 'address', 'privacy', 'privacyLabel', 'footer']) field(brandForm, `${locale}-${key}`).value = copy[key] ?? '';
      for (const key of Object.keys(newsletterFields)) field(brandForm, `${locale}-nl-${key}`).value = copy.newsletter?.[key] ?? '';
      for (const key of sections) field(brandForm, `${locale}-${key}`).value = copy.nav?.[key] ?? '';
    }
    brandPreview();
  }

  function brandPreview() {
    $('brand-preview').src = fileURL(field(brandForm, 'logo').value.trim()) || '/_brand/otib.svg';
    $('favicon-preview').src = fileURL(field(brandForm, 'favicon').value.trim()) || '/_brand/icon.svg';
  }

  async function saveBrand(event) {
    event.preventDefault();
    const button = brandForm.querySelector('[type="submit"]');
    button.disabled = true;
    try {
      const get = (key) => field(brandForm, key).value;
      const settings = Object.fromEntries(['logo', 'favicon', 'email', 'phone', 'currency'].map((key) => [key, get(key)]));
      settings.i18n = Object.fromEntries(locales.map((locale) => [locale, {
        ...Object.fromEntries(['title', 'description', 'address', 'privacy', 'privacyLabel', 'footer'].map((key) => [key, get(`${locale}-${key}`)])),
        newsletter: Object.fromEntries(Object.keys(newsletterFields).map((key) => [key, get(`${locale}-nl-${key}`)])),
        nav: Object.fromEntries(sections.map((key) => [key, get(`${locale}-${key}`)])),
      }]));
      const result = await operation('/api/admin/', { action: 'settings', version: current.version, settings });
      current.settings = result.settings;
      current.version = result.version;
      renderBrand();
      setStatus('Đã áp dụng cấu hình thương hiệu.');
    } catch (error) { setStatus(error.message, true); }
    finally { button.disabled = false; }
  }

  function bindUpload(id, finished) {
    const input = $(id);
    input.addEventListener('change', async () => {
      const files = [...input.files];
      if (!files.length) return;
      const old = selected;
      const loaded = current;
      const forProduct = input.form === productForm;
      const buttons = forProduct ? [] : [...(input.form?.querySelectorAll('[type="submit"]') ?? [])];
      const stillEditing = () => !forProduct || (current === loaded && old === selected && !editor.hidden);
      if (forProduct) {
        productUploads++;
        setProductBusy();
      }
      buttons.forEach((button) => { button.disabled = true; });
      input.disabled = true;
      setStatus('Đang tải tệp lên…');
      const uploaded = [];
      try {
        for (const file of files.slice(0, 16)) uploaded.push(await upload(file));
        if (stillEditing()) await finished(uploaded);
        setStatus(`Đã tải lên ${uploaded.length} tệp.`);
      } catch (error) {
        if (uploaded.length && stillEditing()) await finished(uploaded);
        setStatus(error.message, true);
      } finally {
        input.value = '';
        input.disabled = false;
        buttons.forEach((button) => { button.disabled = false; });
        if (forProduct) {
          productUploads--;
          setProductBusy();
        }
      }
    });
  }

  function mediaCard(file) {
    const card = elt('article', 'panel media-item');
    if (file.url.endsWith('.pdf')) card.append(elt('div', 'media-placeholder', 'PDF'));
    else {
      const image = elt('img');
      image.src = file.url;
      image.loading = 'lazy';
      image.alt = file.title;
      card.append(image);
    }
    card.append(elt('p', '', file.title));
    const copy = elt('button', 'secondary', 'Sao chép URL');
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(file.url);
        setStatus('Đã sao chép đường dẫn.');
      } catch { setStatus(file.url); }
    });
    card.append(copy);
    return card;
  }

  async function loadMedia(append = false) {
    const query = append && mediaCursor ? '?' + new URLSearchParams({ cursor: mediaCursor }) : '';
    const { files, cursor } = await request('/api/media/' + query);
    mediaCursor = cursor;
    $('more-media').hidden = !cursor;
    if (!append) $('media-list').replaceChildren();
    $('media-list').append(...files.map(mediaCard));
    if (!$('media-list').firstChild) $('media-list').append(elt('p', 'muted', 'Chưa có tệp tải lên.'));
  }

  function quoteRow(quote) {
    const card = elt('article', 'panel quote-row');
    const title = elt('h3', '', quote.product);
    const detail = elt('p', 'muted', [
      quote.name, quote.country, `SL ${quote.quantity}`, quote.sku, new Date(quote.receivedAt).toLocaleString('vi-VN'),
    ].filter(Boolean).join(' · '));
    card.append(title, detail);
    if (quote.notes) card.append(elt('p', '', quote.notes));
    const controls = elt('div', 'button-row');
    const link = elt('a', '', quote.email);
    link.href = 'mailto:' + quote.email;
    const select = elt('select');
    select.setAttribute('aria-label', 'Trạng thái yêu cầu');
    for (const status of requestStatuses) {
      const option = elt('option', '', statuses[status]);
      option.value = status;
      select.append(option);
    }
    select.value = quote.status;
    select.addEventListener('change', async () => {
      select.disabled = true;
      try {
        const result = await operation('/api/quotes/', { action: 'status', key: quote.key, version: quote.version, status: select.value });
        card.replaceWith(quoteRow(result.request));
        setStatus('Đã cập nhật trạng thái.');
      } catch (error) {
        select.value = quote.status;
        setStatus(error.message, true);
      } finally { select.disabled = false; }
    });
    controls.append(link, select);
    card.append(controls);
    return card;
  }

  async function loadQuotes(append = false) {
    const query = append && quoteCursor ? '?' + new URLSearchParams({ cursor: quoteCursor }) : '';
    const result = await request('/api/quotes/' + query);
    quoteCursor = result.cursor;
    $('more-quotes').hidden = !quoteCursor;
    if (!append) $('quote-list').replaceChildren();
    $('quote-list').append(...result.requests.map(quoteRow));
    if (!$('quote-list').firstChild) $('quote-list').append(elt('p', 'muted', 'Chưa nhận được yêu cầu báo giá.'));
  }

  async function view(name) {
    setStatus('');
    const waiting = name === 'media' ? $('media-list') : name === 'quotes' ? $('quote-list') : null;
    if (!waiting) return;
    waiting.replaceChildren(elt('p', 'empty-state', 'Đang tải…'));
    try {
      if (name === 'media') await loadMedia();
      if (name === 'quotes') await loadQuotes();
    } catch (error) {
      waiting.replaceChildren(elt('p', 'empty-state', 'Không tải được dữ liệu.'));
      if (!waiting.closest('[data-view]').hidden) setStatus(error.message, true);
    }
  }

  function onLoad(id, run) {
    $(id).addEventListener('click', () => run().catch((error) => setStatus(error.message, true)));
  }

  for (const link of document.querySelectorAll('[data-open]')) {
    link.addEventListener('click', () => {
      if (link.dataset.open === 'products') {
        if (!canLeaveProduct()) return;
        $('product-filter').value = '';
        $('product-category').value = '';
        catalogState = link.dataset.productFilter ?? '';
        catalogPage = 1;
        showProductList();
      }
      nav.open(link.dataset.open);
    });
  }
  $('quick-product').addEventListener('click', () => {
    if (!current || !canLeaveProduct()) return;
    nav.open('products', { focus: false });
    selectProduct(null, true);
  });
  $('add-product').addEventListener('click', () => { if (current) selectProduct(null, true); });
  $('product-back').addEventListener('click', () => { if (canLeaveProduct()) showProductList(true); });
  for (const tab of statusTabs) {
    tab.addEventListener('click', () => {
      catalogState = tab.dataset.catalogState;
      catalogPage = 1;
      productList();
    });
  }
  for (const key of ['product-filter', 'product-category', 'product-sort']) {
    $(key).addEventListener('input', () => { catalogPage = 1; productList(); });
  }
  for (const [direction, delta] of [['prev', -1], ['next', 1]]) {
    $(`product-count-${direction}`).addEventListener('click', () => {
      catalogPage += delta;
      productList();
      $('product-list').querySelector('button')?.focus();
    });
  }
  $('add-variant').addEventListener('click', () => {
    const variant = variantRow({}, markProductDirty);
    $('variants').append(variant);
    markProductDirty();
    variant.querySelector('[data-sku]').focus();
  });
  for (const [group, form] of [['brand', brandForm], ['product', productForm]]) {
    for (const tab of form.querySelectorAll(`[data-${group}-locale]`)) {
      tab.addEventListener('click', () => showLocale(group, tab.getAttribute(`data-${group}-locale`)));
    }
    form.addEventListener('invalid', (event) => {
      if (event.target !== form.querySelector('input:invalid, textarea:invalid, select:invalid')) return;
      const fields = event.target.closest(`[data-${group}-fields]`);
      if (fields?.hidden) showLocale(group, fields.getAttribute(`data-${group}-fields`));
    }, true);
  }
  field(productForm, 'gallery').addEventListener('input', renderGallery);
  productForm.addEventListener('input', (event) => {
    if (event.target.type === 'file') return;
    markProductDirty();
    if (event.target.name === 'vi-title' || event.target.name === 'en-title') {
      $('product-heading').textContent = field(productForm, 'vi-title').value.trim() ||
        field(productForm, 'en-title').value.trim() || 'Sản phẩm mới';
    }
  });
  productForm.addEventListener('submit', (event) => {
    event.preventDefault();
    saveProduct(event.submitter?.value ?? 'product-save');
  });
  $('unpublish').addEventListener('click', () => saveProduct('product-unpublish'));
  brandForm.addEventListener('submit', saveBrand);
  for (const key of ['logo', 'favicon']) {
    field(brandForm, key).addEventListener('input', brandPreview);
    bindUpload(`upload-${key}`, ([uploaded]) => {
      field(brandForm, key).value = uploaded.url;
      brandPreview();
    });
  }
  bindUpload('upload-gallery', (files) => {
    const gallery = field(productForm, 'gallery');
    gallery.value = [gallery.value.trim(), ...files.map(({ url }) => url)].filter(Boolean).join('\n');
    renderGallery();
    markProductDirty();
  });
  bindUpload('upload-spec', ([file]) => {
    field(productForm, 'spec').value = file.url;
    markProductDirty();
  });
  bindUpload('upload-library', () => loadMedia());
  onLoad('more-media', () => loadMedia(true));
  onLoad('more-quotes', () => loadQuotes(true));
  onLoad('refresh-quotes', loadQuotes);

  return {
    openBrandContent(locale) {
      nav.open('brand', { focus: false });
      showLocale('brand', locale);
      $('brand-content').focus();
    },
    openProduct(id, locale) {
      const record = current?.products[id]?.draft;
      if (!record || (selected?.id !== id && !canLeaveProduct())) return;
      nav.open('products', { focus: false });
      if (selected?.id === id && !editor.hidden) {
        showLocale('product', locale);
        $('product-heading').focus();
      } else selectProduct(record, true, locale);
    },
    hasUnsavedChanges: () => productDirty,
    reset() {
      current = null;
      selected = null;
      productForm.reset();
      catalogState = '';
      catalogPage = 1;
      $('product-filter').value = '';
      $('product-category').value = '';
      $('product-sort').value = 'recent';
      showProductList();
      for (const id of ['product-buttons', 'product-list', 'media-list', 'quote-list']) $(id).replaceChildren();
      for (const id of ['catalog-count', 'live-count', 'draft-count']) $(id).textContent = '—';
    },
    async load(focus) {
      current = await request('/api/admin/?section=shop');
      updatePageProducts(current.products);
      renderStats();
      renderBrand();
      productList();
      await nav.resume(focus);
    },
  };
}
