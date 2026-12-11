import { catalog, publicCatalog } from '../lib/catalog.js';
import { json } from '../lib/copy-store.js';

export async function GET() {
  try {
    return json(publicCatalog(await catalog()));
  } catch (error) {
    console.error('OTIB storefront catalog unavailable', error.name);
    return json({ settings: {}, products: [] }, 503);
  }
}
