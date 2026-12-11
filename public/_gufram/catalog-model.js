export const locales = ['it', 'en'];
export const currencies = ['EUR', 'USD', 'GBP', 'CHF', 'CAD', 'AUD', 'JPY', 'VND'];
export const sections = ['products', 'history', 'authors', 'exhibitions', 'news', 'contact'];
export const requestStatuses = ['new', 'reviewing', 'closed'];
export const routeFor = (slug, locale) => locale === 'en' ? `/en/products/${slug}/` : `/prodotti/${slug}/`;
export const localeFor = (path) => path.startsWith('/en/') ? 'en' : 'it';
export const translation = (record, locale) => {
  const active = record.i18n?.[locale] ?? {};
  const fallback = record.i18n?.[locale === 'it' ? 'en' : 'it'] ?? {};
  return Object.fromEntries(Object.keys({ ...fallback, ...active }).map((key) => [key, active[key] || fallback[key] || '']));
};
