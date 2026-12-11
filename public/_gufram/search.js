(() => {
  const normalize = (value) => value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Mark}/gu, '');

  const escapeHtml = (value) => value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);

  let searchIndex;

  async function query(phrase, language) {
    const words = normalize(phrase).split(/\s+/).filter(Boolean);
    if (!words.length) return [];

    searchIndex ??= fetch('/_gufram/search-index.json').then((response) => {
      if (!response.ok) throw new Error('Unable to load the search index');
      return response.json();
    }).catch((error) => {
      searchIndex = undefined;
      throw error;
    });

    const locale = language.toLowerCase().startsWith('en') ? 'en' : 'it';
    const { augmentSearch } = await import('/_gufram/shop.js');
    const entries = await augmentSearch((await searchIndex)[locale], locale);
    return entries
      .map((entry) => {
        const title = normalize(entry.title);
        const text = normalize(entry.text);
        let score = 0;
        for (const word of words) {
          if (title.includes(word)) score += 2;
          else if (text.includes(word)) score += 1;
          else return undefined;
        }
        return { entry, score };
      })
      .filter(Boolean)
      .sort((left, right) => right.score - left.score)
      .slice(0, 5)
      .map(({ entry }) => ({ title: escapeHtml(entry.title), link: escapeHtml(entry.link) }));
  }

  window.guframSearch = { query };
})();

window.otibCopy = import('/_gufram/content.js').then(({ pageCopy }) => {
  const copy = pageCopy();
  if (location.pathname !== '/' && location.pathname !== '/en/') copy.load(location.pathname);
  return copy;
});
