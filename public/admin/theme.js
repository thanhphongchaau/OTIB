(() => {
  const key = 'otib-admin-theme';
  const root = document.documentElement;
  const preference = matchMedia('(prefers-color-scheme: dark)');
  let choice;
  try {
    const saved = localStorage.getItem(key);
    if (saved === 'light' || saved === 'dark') choice = saved;
  } catch { /* The selected theme still applies for this visit. */ }

  function update() {
    const theme = choice ?? (preference.matches ? 'dark' : 'light');
    root.dataset.theme = theme;
    for (const button of document.querySelectorAll('[data-theme-toggle]')) {
      button.setAttribute('aria-pressed', String(theme === 'dark'));
    }
  }

  update();
  document.addEventListener('DOMContentLoaded', update, { once: true });
  preference.addEventListener('change', update);
  document.addEventListener('click', (event) => {
    if (!event.target.closest('[data-theme-toggle]')) return;
    choice = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(key, choice); } catch { /* Storage may be unavailable. */ }
    update();
  });
})();
