import { applyShop, shopSnapshot } from './shop.js';

import { describeFields, displayDocument } from './page-fields.js';

export function fields(container) {
  return {
    title: container?.querySelector('h1'),
    lead: container?.querySelector('.g-sidebar__inline p') ?? container?.querySelector('#description p') ?? container?.querySelector('p'),
  };
}

export function pageCopy() {
  shopSnapshot();
  const requested = new Map();
  function load(path) {
    if (!requested.has(path)) {
      const query = new URLSearchParams({ path });
      requested.set(path, fetch(`/api/content/?${query}`, {
        signal: AbortSignal.timeout(1100),
      }).then((response) => response.ok ? response.json() : {}).catch(() => ({})));
    }
    return requested.get(path);
  }
  return {
    load,
    async apply(container, path) {
      await shopSnapshot();
      const copy = await load(path);
      const boundFields = copy.document ? describeFields(container) : undefined;
      const elements = fields(container);
      for (const name of ['title', 'lead']) {
        if (copy[name] && elements[name]) elements[name].textContent = copy[name];
      }
      if (copy.title) {
        const pageName = container.getAttribute('data-page-name');
        if (pageName && pageName !== 'false') container.setAttribute('data-page-name', copy.title);
      }
      await applyShop(container, path);
      displayDocument(container, path, copy.document, boundFields);
    },
  };
}
