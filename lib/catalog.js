import archive from './archive-products.json' with { type: 'json' };
import pages from '../public/_gufram/pages.json' with { type: 'json' };
import { currencies, locales, routeFor, sections, translation } from '../public/_gufram/catalog-model.js';
import { read, write, WriteConflict } from './copy-store.js';

export const catalogKey = 'shop/catalog.json';
const source = new Map(archive.map((record) => [record.id, record]));
const archivedPaths = new Set(archive.flatMap(({ routes }) => Object.values(routes)));

export class CatalogError extends Error {}

const text = (value, limit = 160) => {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string' || value.length > limit) throw new CatalogError(`Một trường vượt giới hạn ${limit} ký tự.`);
  return value.trim();
};

export function external(value) {
  const input = text(value, 800);
  if (!input) return '';
  try {
    const url = new URL(input);
    if (url.protocol === 'https:' && url.hostname && !url.username && !url.password) return url.href;
  } catch {
    // Invalid absolute address.
  }
  throw new CatalogError('Địa chỉ bên ngoài phải là URL HTTPS hợp lệ.');
}

const blobMedia = /^\/api\/media\/\?file=[a-f0-9]{32}_[a-z0-9-]{1,60}\.(png|jpg|webp|avif|pdf)$/;
const archiveMedia = /^\/wp-content\/uploads\/\d{4}\/\d{2}\/[\w%+().@, ~-]+\.(png|jpe?g|webp|avif|pdf)$/i;
function asset(value, document = false) {
  const input = text(value, 550);
  if (!input) return '';
  if (!(blobMedia.test(input) || archiveMedia.test(input)) || input.includes('..') ||
      (document !== input.toLowerCase().endsWith('.pdf'))) {
    throw new CatalogError(document ? 'Tài liệu phải là PDF trong thư viện.' : 'Ảnh phải có đường dẫn từ thư viện OTIB.');
  }
  return input;
}

const perLocale = (values, format) => Object.fromEntries(locales.map((locale) => [locale, format(values?.[locale] ?? {})]));

export function settingsFrom(input) {
  const email = text(input.email, 180);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new CatalogError('Email liên hệ không hợp lệ.');
  return {
    logo: asset(input.logo),
    favicon: asset(input.favicon),
    email,
    phone: text(input.phone, 40),
    currency: currencies.includes(input.currency) ? input.currency : 'EUR',
    i18n: perLocale(input.i18n, (value) => ({
      title: text(value.title, 100),
      description: text(value.description, 320),
      address: text(value.address, 500),
      privacy: external(value.privacy),
      privacyLabel: text(value.privacyLabel, 100),
      footer: text(value.footer, 500),
      newsletter: {
        title: text(value.newsletter?.title, 50), first: text(value.newsletter?.first, 65),
        last: text(value.newsletter?.last, 65), email: text(value.newsletter?.email, 65),
        consent: text(value.newsletter?.consent, 1200), submit: text(value.newsletter?.submit, 50),
      },
      nav: Object.fromEntries(sections.map((key) => [key, text(value.nav?.[key], 36)])),
    })),
  };
}

function variantsFrom(rows) {
  if (!Array.isArray(rows) || rows.length > 40) throw new CatalogError('Mỗi sản phẩm có tối đa 40 biến thể.');
  const seen = new Set();
  return rows.map((row) => {
    const sku = text(row.sku, 60);
    if (!sku || seen.has(sku.toUpperCase())) throw new CatalogError('Mỗi biến thể cần một SKU riêng.');
    seen.add(sku.toUpperCase());
    const stock = row.stock === null || row.stock === '' || row.stock === undefined ? null : Number(row.stock);
    if (stock !== null && (!Number.isInteger(stock) || stock < 0 || stock > 999999)) throw new CatalogError('Tồn kho phải là số nguyên từ 0 đến 999.999.');
    const prices = Object.fromEntries(Object.entries(row.prices ?? {}).flatMap(([currency, value]) => {
      if (!currencies.includes(currency) || value === '' || value == null) return [];
      const price = String(value).trim();
      const digits = ['JPY', 'VND'].includes(currency) ? /^\d{1,10}$/ : /^\d{1,10}(?:\.\d{1,2})?$/;
      if (!digits.test(price)) throw new CatalogError(`Giá ${currency} không hợp lệ.`);
      return [[currency, price]];
    }));
    return { sku, label: text(row.label, 100), stock, prices, image: asset(row.image) };
  });
}

function productFrom(input, publish, baseline, prior) {
  const slug = baseline?.slug ?? text(input.slug, 90).toLowerCase();
  if (!baseline && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new CatalogError('Slug chỉ gồm chữ thường, số và dấu gạch ngang.');
  const routes = baseline?.routes ?? Object.fromEntries(locales.map((locale) => [locale, routeFor(slug, locale)]));
  if (!baseline && Object.values(routes).some((path) => archivedPaths.has(path))) throw new CatalogError('Đường dẫn này đã có trong catalog gốc.');
  if (prior && slug !== prior.slug) throw new CatalogError('Slug đã được dùng. Giữ slug hiện tại để bảo toàn đường dẫn.');
  const gallery = input.gallery ?? [];
  if (!Array.isArray(gallery) || gallery.length > 16) throw new CatalogError('Một sản phẩm dùng tối đa 16 ảnh.');
  const i18n = perLocale(input.i18n, (entry) => ({
    title: text(entry.title, 160), lead: text(entry.lead, 1000), description: text(entry.description, 10000),
    seoTitle: text(entry.seoTitle, 100), seoDescription: text(entry.seoDescription, 320), shopUrl: external(entry.shopUrl),
  }));
  const product = {
    id: baseline?.id ?? `product:${slug}`, slug, routes, i18n,
    category: text(input.category, 90), author: text(input.author), year: text(input.year, 12),
    materials: text(input.materials, 300), dimensions: text(input.dimensions, 300),
    gallery: [...new Set(gallery.map((item) => asset(item)).filter(Boolean))],
    spec: asset(input.spec, true),
    variants: variantsFrom(input.variants ?? []),
    offerMode: ['link', 'quote', 'off'].includes(input.offerMode) ? input.offerMode : 'off',
  };
  if (publish && (!locales.some((locale) => i18n[locale].title) || (!baseline && !product.gallery.length))) {
    throw new CatalogError('Để xuất bản, hãy nhập tên sản phẩm và thêm ít nhất một ảnh cho sản phẩm mới.');
  }
  if (publish && product.offerMode === 'link' && !locales.some((locale) => i18n[locale].shopUrl)) {
    throw new CatalogError('Hãy nhập liên kết mua hàng để bật nút Mua.');
  }
  return product;
}

function migrateProduct(product) {
  if (!product || (product.routes?.vi && product.i18n?.vi)) return product;
  const oldPath = product.routes?.it;
  const en = product.i18n?.en ?? {};
  return {
    ...product,
    routes: { vi: pages.legacy[oldPath] ?? routeFor(product.slug, 'vi'), en: product.routes?.en ?? routeFor(product.slug, 'en') },
    i18n: { vi: product.i18n?.vi ?? {
      title: en.title || product.i18n?.it?.title || '',
      shopUrl: en.shopUrl || product.i18n?.it?.shopUrl || '',
    }, en },
    ...(product.i18n?.it && { legacyItalian: product.i18n.it }),
  };
}

export async function catalog() {
  const { value, version } = await read(catalogKey);
  const oldSettings = value?.settings ?? {};
  const settings = oldSettings.i18n?.it ? {
    ...oldSettings,
    legacyItalian: oldSettings.i18n.it,
    i18n: { vi: oldSettings.i18n.vi ?? {}, en: oldSettings.i18n.en ?? {} },
  } : oldSettings;
  const products = Object.fromEntries(Object.entries(value?.products ?? {}).map(([id, record]) =>
    [id, { ...record, draft: migrateProduct(record.draft), live: migrateProduct(record.live) }]));
  return { version, settings, products };
}

export async function shopAdmin() {
  return { ...await catalog(), archive };
}

export function publicCatalog(store) {
  const products = Object.values(store.products).flatMap((entry) => {
    if (!entry.live) return [];
    const { legacyItalian, ...live } = entry.live;
    return [{ ...live, archived: source.has(live.id) }];
  });
  const { legacyItalian, ...settings } = store.settings;
  return { settings, products };
}

export async function updateCatalog(body) {
  const current = await catalog();
  if (current.version !== body.version) throw new WriteConflict();
  const { settings, products } = current;
  let record;
  let activeSettings = settings;
  if (body.action === 'settings') activeSettings = {
    ...settingsFrom(body.settings ?? {}),
    ...(settings.legacyItalian && { legacyItalian: settings.legacyItalian }),
  };
  else if (body.action === 'product-save' || body.action === 'product-publish') {
    const { id } = body;
    const baseline = source.get(id);
    const prior = typeof id === 'string' && Object.hasOwn(products, id) ? products[id] : null;
    if (id && !baseline && !prior) throw new CatalogError('Không tìm thấy sản phẩm cần chỉnh sửa.');
    const product = productFrom(body.product ?? {}, body.action === 'product-publish', baseline, prior?.draft);
    if (prior?.draft?.legacyItalian) product.legacyItalian = prior.draft.legacyItalian;
    if (!id && Object.hasOwn(products, product.id)) throw new CatalogError('Slug đã tồn tại.');
    for (const [key, other] of Object.entries(products)) {
      if (key === product.id) continue;
      const used = new Set([...(other.draft?.variants ?? []), ...(other.live?.variants ?? [])].map(({ sku }) => sku.toUpperCase()));
      if (product.variants.some(({ sku }) => used.has(sku.toUpperCase()))) throw new CatalogError('SKU đã được dùng trên một sản phẩm khác.');
    }
    record = { draft: product, live: body.action === 'product-publish' ? product : prior?.live ?? null, updatedAt: new Date().toISOString() };
    products[product.id] = record;
  } else if (body.action === 'product-unpublish') {
    if (!Object.hasOwn(products, body.id)) throw new CatalogError('Sản phẩm chưa có bản lưu trong admin.');
    record = { ...products[body.id], live: null, updatedAt: new Date().toISOString() };
    products[body.id] = record;
  }
  const payload = { settings: activeSettings, products };
  if (Buffer.byteLength(JSON.stringify(payload)) > 2_800_000) throw new CatalogError('Catalog vượt dung lượng. Rút ngắn mô tả hoặc tách bớt ảnh.');
  const version = await write(catalogKey, payload, current.version);
  return { version, settings: activeSettings, record };
}

export function findLiveProduct(store, path) {
  return Object.values(store.products).find(({ live }) => live && Object.values(live.routes).includes(path))?.live ?? null;
}

export const productSummary = (record, locale) => {
  const entry = translation(record, locale);
  return { title: entry.title, text: entry.lead, link: record.routes[locale] };
};
