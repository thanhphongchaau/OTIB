const discard = new Set(['script', 'style', 'svg', 'noscript', 'template', 'input', 'textarea', 'video', 'audio']);
const blockTypes = new Set(['section', 'article', 'p', 'figure', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
const knownRegions = [
  ['.g-sidebar', 'Nội dung chính'],
  ['.g-pdp__products', 'Ảnh và biến thể'],
  ['.g-pop-sidebar-wrapper', 'Bảng chi tiết'],
  ['.g-grid', 'Lưới'],
  ['.g-flow', 'Không gian'],
  ['section, article', 'Phần nội dung'],
];

const clean = (value) => value?.replace(/\s+/g, ' ').trim() ?? '';
const preview = (value) => clean(value).slice(0, 92);
export const fieldIdPattern = /^(?:t:[0-9.]+:\d+|(?:img|alt|link|hide):[0-9.]+)$/;

function region(element) {
  for (const [selector, title] of knownRegions) {
    const group = element.closest(selector);
    if (!group) continue;
    if (group.matches('.g-pop-sidebar-wrapper')) return preview(group.querySelector('.g-pop-sidebar__title')?.textContent) || title;
    if (group.matches('section, article') && !group.matches('[data-pjax="container"]')) return preview(group.querySelector('h2, h3, h4')?.textContent) || title;
    return title;
  }
  return 'Nội dung trang';
}

export function describeFields(root) {
  const fields = [];
  if (!root) return fields;

  function visit(element, path) {
    const tag = element.localName?.toLowerCase();
    if (!tag || discard.has(tag)) return;
    const group = region(element);
    const row = (type, value, label, apply) => fields.push({ id: `${type}:${path}`, type, group, value, label, apply });

    if (tag === 'img') {
      const lazy = element.getAttribute('data-src');
      const src = lazy || element.getAttribute('src');
      if (src && !src.startsWith('data:')) {
        row('img', src, preview(element.alt) || 'Đường dẫn ảnh', (next) => {
          element.setAttribute('src', next);
          if (lazy) element.setAttribute('data-src', next);
          element.removeAttribute('srcset');
          element.removeAttribute('data-srcset');
        });
        row('alt', element.alt, 'Mô tả thay thế của ảnh', (next) => { element.alt = next; });
      }
    }

    const link = tag === 'a' ? element.getAttribute('href') : null;
    if (link) row('link', link, preview(element.textContent || element.querySelector('img')?.alt) || 'Đích liên kết', (next) => {
      element.setAttribute('href', next);
      if (element.hasAttribute('data-url')) element.setAttribute('data-url', next);
    });

    if (path !== '0' && (blockTypes.has(tag) || element.matches('[js-grid-item], [js-flow-card], .g-pop-sidebar-wrapper'))) {
      const values = preview(element.getAttribute('data-title') || element.textContent || element.querySelector('img')?.alt);
      if (values) row('hide', false, values, (hide) => element.toggleAttribute('data-cms-hidden', Boolean(hide)));
    }

    // Element indexes are independent of formatting whitespace nodes. Text addresses keep the original inline structure.
    let childIndex = 0;
    for (const [index, child] of [...element.childNodes].entries()) {
      if (child.nodeType === 1) visit(child, `${path}.${childIndex++}`);
      if (child.nodeType !== 3 || !clean(child.nodeValue) || element.closest('[aria-hidden="true"]')) continue;
      const original = child.nodeValue;
      fields.push({
        id: `t:${path}:${index}`, type: 't', group, value: clean(original),
        label: /^h[1-6]$/.test(tag) ? `Tiêu đề ${tag.toUpperCase()}` : tag === 'figcaption' ? 'Chú thích' : 'Văn bản',
        apply(next) {
          const target = child.parentNode === element ? child : [...element.childNodes].find((n) => n.nodeType === 3);
          if (target) target.nodeValue = original.match(/^\s*/)[0] + next + original.match(/\s*$/)[0];
        },
      });
    }
  }

  visit(root, '0');
  return fields;
}

function ensureStyles() {
  if (document.querySelector('link[href="/_gufram/page-content.css"]')) return;
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = '/_gufram/page-content.css';
  document.head.append(css);
}

const node = (tag, text) => {
  const item = document.createElement(tag);
  if (text) item.textContent = text;
  return item;
};
function addSections(container, blocks, path) {
  if (!blocks?.length) return;
  const sidebar = container.querySelector('.g-sidebar__ul');
  const floating = !sidebar && Boolean(container.querySelector('.g-grid, .g-flow'));
  const wrapper = node(sidebar ? 'li' : floating ? 'details' : 'section');
  wrapper.className = 'cms-extra' + (floating ? ' cms-extra-floating' : '');
  if (floating) wrapper.append(node('summary', path.startsWith('/en/') ? 'More information' : 'Thông tin bổ sung'));
  const body = node('div');
  body.className = 'cms-extra-body';
  body.setAttribute('data-lenis-prevent','');
  for (const block of blocks) {
    const part = node('section');
    if (block.title) part.append(node('h2', block.title));
    if (block.text) part.append(node('p', block.text));
    if (block.type === 'image' && block.url) {
      const image = node('img');
      image.src = block.url;
      image.alt = block.label || block.title;
      image.loading = 'lazy';
      part.append(image);
    }
    if (block.type === 'link' && block.url) {
      const link = node('a', block.label || block.url);
      link.href = block.url;
      link.className = 'no-pjax';
      part.append(link);
    }
    body.append(part);
  }
  wrapper.append(body);
  (sidebar ?? container).append(wrapper);
}

function setMeta(selector, attribute, value) {
  if (!value) return;
  let tag = document.head.querySelector(`meta[${selector}="${attribute}"]`);
  if (!tag) {
    tag = node('meta');
    tag.setAttribute(selector, attribute);
    document.head.append(tag);
  }
  tag.content = value;
}

export function displayDocument(container, path, doc, boundFields = describeFields(container)) {
  if (!doc) return;
  if (doc.seo?.title) {
    document.title = doc.seo.title;
    setMeta('property', 'og:title', doc.seo.title);
  }
  setMeta('name', 'description', doc.seo?.description);
  setMeta('property', 'og:description', doc.seo?.description);
  setMeta('property', 'og:image', doc.seo?.image ? new URL(doc.seo.image, location.origin).href : '');
  if (!Object.keys(doc.edits ?? {}).length && !doc.blocks?.length) return;
  ensureStyles();
  for (const field of boundFields) {
    if (Object.hasOwn(doc.edits ?? {}, field.id)) field.apply(doc.edits[field.id]);
  }
  addSections(container, doc.blocks, path);
}
