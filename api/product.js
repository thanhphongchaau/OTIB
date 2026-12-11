import { catalog, findLiveProduct, publicCatalog } from '../lib/catalog.js';
import { renderProduct } from '../lib/product-html.js';
import { routeFor } from '../public/_gufram/catalog-model.js';

const routeSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export async function GET(request) {
  const url = new URL(request.url);
  const site = await catalog().catch((error) => {
    console.error('OTIB product storage unavailable', error.name);
    return null;
  });
  if (!site) return new Response('Service temporarily unavailable.', { status: 503 });
  if (url.searchParams.get('format') === 'sitemap') {
    const routes = publicCatalog(site).products.filter((product) => !product.archived).flatMap(({ routes }) => Object.values(routes));
    const sitemap = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${routes.map((route) => `<url><loc>${url.origin}${route}</loc></url>`).join('')}</urlset>`;
    return new Response(sitemap, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
  }
  const slug = url.searchParams.get('slug') ?? '';
  const locale = url.searchParams.get('locale') === 'en' ? 'en' : 'vi';
  const record = routeSlug.test(slug) ? findLiveProduct(site, routeFor(slug, locale)) : null;
  if (!record) return new Response(locale === 'en' ? 'Product not found.' : 'Không tìm thấy sản phẩm.', { status: 404 });
  const { legacyItalian, ...published } = record;
  return new Response(await renderProduct(published, site.settings, locale, url.origin), {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' },
  });
}
