export const listingPages = [
  ['/storia/', 'Storia'], ['/autori/', 'Autori'], ['/mostre/', 'Mostre'],
  ['/archivio/', 'News'], ['/contatti/', 'Contatti'],
  ['/en/history/', 'History'], ['/en/authors/', 'Authors'], ['/en/exhibitions/', 'Exhibitions'],
  ['/en/archive/', 'News'], ['/en/contact/', 'Contacts'],
];

export function fields(container) {
  return {
    title: container?.querySelector('h1'),
    lead: container?.querySelector('.g-sidebar__inline p') ?? container?.querySelector('#description p') ?? container?.querySelector('p'),
  };
}

export function pageCopy() {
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
      if (path === '/' || path === '/en/') return;
      const copy = await load(path);
      const elements = fields(container);
      for (const name of ['title', 'lead']) {
        if (copy[name] && elements[name]) elements[name].textContent = copy[name];
      }
      if (copy.title) {
        const pageName = container.getAttribute('data-page-name');
        if (pageName && pageName !== 'false') container.setAttribute('data-page-name', copy.title);
      }
    },
  };
}
