import { describeFields } from '/_gufram/page-fields.js';
import { fields as legacyFields } from '/_gufram/content.js';
import { translation } from '/_gufram/catalog-model.js';
import { operation, request, upload } from './workspace.js';

const $ = (id) => document.getElementById(id);
const modeByType = { t: 'text', img: 'media', alt: 'media', link: 'link', hide: 'layout' };
const normalize = (value) => value.toLocaleLowerCase().normalize('NFD').replace(/\p{Mark}/gu, '').replaceAll('đ', 'd');
const empty = () => ({ edits: {}, blocks: [], seo: {} });
const node = (tag, text, className) => {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
};
function button(name, click, className = 'secondary') {
  const element = node('button', name, className);
  element.type = 'button';
  element.addEventListener('click', click);
  return element;
}
function fieldLabel(title, input) {
  const label = node('label', title);
  label.append(input);
  return label;
}
function openLink(title, path) {
  const link = node('a', title);
  link.href = path;
  link.target = '_blank';
  link.rel = 'noopener';
  return link;
}

export function pagesEditor(setStatus, openProduct, openBrandContent) {
  let registry;
  let products = [];
  let active;
  let mode = 'text';
  let limit = 32;
  let transition;
  const cached = new Map();
  const expanded = new Set();
  const visibleChildren = new Map();
  const filter = $('editor-filter');
  const tree = $('editor-tree');
  const buttons = ['doc-draft', 'doc-publish', 'doc-reset'].map($);

  function currentLocale() { return $('editor-locale').value; }

  function pageButton(page) {
    const title = page.title || page.path;
    const element = button(title, () => page.productId ? openProduct(page.productId, page.locale) : select(page));
    element.title = page.path;
    if (active?.page.path === page.path) element.setAttribute('aria-current', 'page');
    return element;
  }

  function renderTree() {
    if (!registry) return;
    const locale = currentLocale();
    const pages = [...registry.pages, ...products].filter((page) => page.locale === locale);
    const term = normalize(filter.value.trim());
    if (term) {
      const found = pages.filter((page) => normalize(page.title + ' ' + page.path + ' ' + registry.sections[page.section].label[locale]).includes(term));
      const list = node('ul', '', 'editorial-results');
      for (const page of found.slice(0, 80)) {
        const line = node('li');
        line.append(pageButton(page));
        list.append(line);
      }
      $('editor-count').textContent = found.length > 80 ? `80 / ${found.length} kết quả, nhập thêm để thu hẹp` : `${found.length} kết quả`;
      tree.replaceChildren(list);
      return;
    }
    $('editor-count').textContent = `${pages.length} trang · 6 mục menu`;
    const nav = node('nav');
    nav.setAttribute('aria-label', 'Danh sách theo mục menu');
    for (const [id, section] of Object.entries(registry.sections)) {
      const root = pages.find((page) => page.path === section[locale]);
      const children = pages.filter((page) => page.parent === root?.path);
      const branch = node('details', '', 'editorial-branch');
      branch.open = expanded.has(id) || active?.page.section === id;
      branch.addEventListener('toggle', () => {
        if (branch.open) expanded.add(id);
        else expanded.delete(id);
      });
      const summary = node('summary', section.label[locale] + ' ');
      summary.append(node('small', `· ${children.length} trang con`));
      branch.append(summary);
      const list = node('ul');
      if (root) {
        const first = node('li');
        const main = pageButton({ ...root, title: 'Trang chính · ' + root.title });
        first.append(main);
        list.append(first);
      }
      const amount = visibleChildren.get(id) ?? 18;
      for (const child of children.slice(0, amount)) {
        const line = node('li');
        line.append(pageButton(child));
        list.append(line);
      }
      if (children.length > amount) {
        const more = node('li');
        more.append(button(`Hiện thêm ${children.length - amount} trang`, () => {
          visibleChildren.set(id, amount + 30);
          renderTree();
        }));
        list.append(more);
      }
      branch.append(list);
      nav.append(branch);
    }
    tree.replaceChildren(nav);
  }

  function metaValue(doc, selector) {
    return doc.querySelector(selector)?.getAttribute('content') ?? '';
  }

  async function select(page) {
    const requestId = Symbol();
    transition = requestId;
    setStatus('Đang đọc cấu trúc trang…');
    try {
      let entry = cached.get(page.path);
      if (!entry) {
        const [saved, raw] = await Promise.all([
          request('/api/pages/?' + new URLSearchParams({ path: page.path })),
          fetch(page.path).then((response) => {
            if (!response.ok) throw new Error('Không tải được bản gốc của trang.');
            return response.text();
          }),
        ]);
        const parsed = new DOMParser().parseFromString(raw, 'text/html');
        const root = parsed.querySelector('[data-pjax="container"]');
        const fields = describeFields(root);
        const draft = structuredClone(saved.draft ?? empty());
        if (saved.previous) {
          const legacy = legacyFields(root);
          for (const key of ['title', 'lead']) {
            const field = legacy[key] && fields.find(({ type, id }) => type === 't' && id === textAddress(root, legacy[key]));
            if (field && saved.previous[key]) draft.edits[field.id] = saved.previous[key];
          }
        }
        entry = {
          page, fields, draft, live: saved.live, version: saved.version, dirty: false,
          seo: { title: [...parsed.querySelectorAll('title')].at(-1)?.textContent ?? '', description: metaValue(parsed, 'meta[name="description"]'), image: metaValue(parsed, 'meta[property="og:image"]') },
        };
        cached.set(page.path, entry);
      }
      if (requestId !== transition) return;
      active = entry;
      expanded.add(page.section);
      $('doc-controls').hidden = false;
      $('doc-title').textContent = page.title;
      $('editor-crumb').textContent = registry.sections[page.section].label[page.locale] + '  /  ' + page.path;
      $('doc-links').replaceChildren(openLink('Xem trang ↗', page.path));
      const other = registry.pages.find((item) => item.path === page.alternate);
      if (other) $('doc-links').append(button(other.locale === 'en' ? 'Sửa bản EN' : 'Sửa bản VI', () => {
        $('editor-locale').value = other.locale;
        select(other);
      }));
      const related = (page.related ?? []).map((path) => registry.pages.find((item) => item.path === path)).filter(Boolean);
      if (related.length) {
        const group = node('details', '', 'editorial-related');
        group.append(node('summary', `Trang biến thể cùng nhóm (${related.length})`));
        const list = node('div', '', 'button-row');
        for (const item of related) list.append(button(item.title, () => select(item)));
        group.append(list);
        $('doc-links').append(group);
      }
      fillRegions();
      setMode('text');
      renderTree();
      renderStatus();
      $('doc-title').focus();
      setStatus('');
    } catch (error) {
      if (transition === requestId) setStatus(error.message, true);
    }
  }

  function textAddress(root, element) {
    const path = [];
    for (let current = element; current && current !== root; current = current.parentElement) {
      if (!current.parentElement) return '';
      path.unshift([...current.parentElement.children].indexOf(current));
    }
    const n = [...element.childNodes].findIndex((child) => child.nodeType === 3 && child.nodeValue.trim());
    return n < 0 ? '' : `t:0.${path.join('.')}:${n}`;
  }

  function fillRegions() {
    const names = [...new Set(active.fields.map((field) => field.group))];
    $('doc-region').replaceChildren(new Option('Tất cả các vùng',''), ...names.map((name) => new Option(name,name)));
  }

  function renderStatus() {
    if (!active) return;
    $('doc-status').textContent = [
      active.page.parent ? 'Trang con' : 'Trang chính',
      active.dirty ? 'Có thay đổi chưa lưu' : active.live ? 'Có bản đã xuất bản' : active.version ? 'Có bản lưu' : 'Đang dùng nội dung gốc',
    ].join(' · ');
  }

  function dirty(entry = active) {
    entry.dirty = true;
    if (entry === active) renderStatus();
  }
  function setMode(next) {
    mode = next;
    limit = 32;
    $('doc-filter').value = '';
    $('doc-region').value = '';
    for (const tab of document.querySelectorAll('[data-doc-mode]')) tab.setAttribute('aria-pressed', tab.dataset.docMode === next);
    draw();
  }

  function fieldCard(field) {
    const entry = active;
    const value = Object.hasOwn(entry.draft.edits, field.id) ? entry.draft.edits[field.id] : field.value;
    const card = node('div', '', 'doc-field');
    const head = node('div', '', 'doc-field-head');
    const label = node('small', field.group + ' · ' + field.label);
    head.append(label);
    if (Object.hasOwn(entry.draft.edits, field.id)) {
      head.append(button('Trả về gốc', () => {
        delete entry.draft.edits[field.id];
        dirty(entry);
        draw();
      }));
    }
    card.append(head);
    const edit = (next) => {
      if (next === field.value) delete entry.draft.edits[field.id];
      else entry.draft.edits[field.id] = next;
      dirty(entry);
    };
    if (field.type === 'hide') {
      const checkbox = node('input');
      checkbox.type = 'checkbox';
      checkbox.checked = Boolean(value);
      checkbox.addEventListener('change', () => edit(checkbox.checked));
      const wrapper = node('label', '', 'doc-hide');
      wrapper.append(checkbox, node('span', 'Ẩn khối này'));
      card.append(wrapper);
      return card;
    }
    const editable = node(field.type === 't' ? 'textarea' : 'input');
    editable.value = value;
    editable.setAttribute('aria-label', field.label);
    if (field.type === 't') editable.rows = Math.min(7, Math.ceil(String(value).length / 95) || 1);
    editable.addEventListener('input', () => edit(editable.value));
    card.append(editable);
    if (field.type === 'img' && safeImage(value)) {
      const image = node('img');
      image.src = value;
      image.alt = '';
      image.loading = 'lazy';
      card.append(image);
    }
    if (field.type === 'img' || (field.type === 'link' && /\.pdf(?:$|[?#])/i.test(value))) {
      card.append(uploadField(field.type === 'img' ? 'Thay ảnh' : 'Thay PDF', field.type === 'img' ? 'image/png,image/jpeg,image/webp,image/avif' : 'application/pdf', (url) => {
        edit(url);
        if (entry === active) draw();
      }));
    }
    return card;
  }

  function safeImage(value) {
    return /^\/(?![\/\\])/.test(value) || /^https:\/\//.test(value);
  }

  function uploadField(label, accept, callback) {
    const wrapper = node('label', label, 'upload-button');
    const input = node('input');
    input.type = 'file';
    input.accept = accept;
    wrapper.append(input);
    input.addEventListener('change', async () => {
      const file = input.files[0];
      if (!file) return;
      input.disabled = true;
      try {
        setStatus('Đang tải lên thư viện…');
        const media = await upload(file);
        callback(media.url);
        setStatus('Đã chọn tệp. Lưu nháp hoặc xuất bản để áp dụng.');
      } catch (error) { setStatus(error.message, true); }
      finally { input.disabled = false; input.value = ''; }
    });
    return wrapper;
  }

  function textField(label, value, apply, { long = false, placeholder = '' } = {}) {
    const input = node(long ? 'textarea' : 'input');
    input.value = value ?? '';
    input.placeholder = placeholder;
    input.addEventListener('input', () => { apply(input.value); dirty(); });
    return fieldLabel(label, input);
  }

  function blockCards() {
    const main = $('doc-editor');
    const entry = active;
    main.append(button('Thêm khối', () => {
      entry.draft.blocks.push({ type: 'text', title: '', text: '', url: '', label: '' });
      dirty(entry);
      draw();
    }));
    entry.draft.blocks.forEach((block, index) => {
      const card = node('fieldset', '', 'locale-fields');
      card.append(node('legend', `Khối ${index + 1}`));
      const choice = node('select');
      choice.replaceChildren(new Option('Văn bản', 'text'), new Option('Ảnh', 'image'), new Option('Liên kết hoặc tài liệu', 'link'));
      choice.value = block.type;
      choice.addEventListener('change', () => { block.type = choice.value; dirty(entry); draw(); });
      card.append(fieldLabel('Loại khối', choice), textField('Tiêu đề khối', block.title, (value) => { block.title = value; }),
        textField('Nội dung', block.text, (value) => { block.text = value; }, { long: true }));
      if (block.type !== 'text') {
        card.append(textField('Đường dẫn', block.url, (value) => { block.url = value; }),
          textField('Nhãn liên kết / mô tả ảnh', block.label, (value) => { block.label = value; }),
          uploadField('Chọn tệp', block.type === 'image' ? 'image/png,image/jpeg,image/webp,image/avif' : 'image/png,image/jpeg,image/webp,image/avif,application/pdf', (url) => { block.url = url; dirty(entry); if (entry === active) draw(); }));
      }
      const controls = node('div', '', 'button-row');
      const move = (by) => {
        const target = index + by;
        if (target < 0 || target >= entry.draft.blocks.length) return;
        [entry.draft.blocks[target], entry.draft.blocks[index]] = [entry.draft.blocks[index], entry.draft.blocks[target]];
        dirty(entry);
        draw();
      };
      if (index) controls.append(button('Chuyển lên', () => move(-1)));
      if (index < entry.draft.blocks.length - 1) controls.append(button('Chuyển xuống', () => move(1)));
      controls.append(button('Bỏ khối', () => { entry.draft.blocks.splice(index, 1); dirty(entry); draw(); }));
      card.append(controls);
      main.append(card);
    });
  }

  function draw() {
    if (!active) return;
    const editor = $('doc-editor');
    editor.replaceChildren();
    const specialized = mode === 'blocks' || mode === 'seo';
    $('doc-filter-row').hidden = specialized;
    $('doc-more').hidden = true;
    if (mode === 'blocks') { blockCards(); return; }
    if (mode === 'seo') {
      const entry = active;
      for (const [key, label] of [['title', 'Tiêu đề SEO'], ['description', 'Mô tả SEO'], ['image', 'Ảnh chia sẻ']]) {
        editor.append(textField(label, entry.draft.seo[key], (value) => { entry.draft.seo[key] = value; }, { long: key === 'description', placeholder: entry.seo[key] }));
      }
      editor.append(uploadField('Chọn ảnh chia sẻ', 'image/png,image/jpeg,image/webp,image/avif', (url) => { entry.draft.seo.image = url; dirty(entry); if (entry === active) draw(); }));
      return;
    }
    const term = normalize($('doc-filter').value.trim());
    const group = $('doc-region').value;
    const matches = active.fields.filter((field) => modeByType[field.type] === mode && (!group || field.group === group) &&
      normalize(`${field.label} ${field.value} ${active.draft.edits[field.id] ?? ''}`).includes(term));
    editor.append(node('p', `${matches.length} trường`, 'muted'));
    editor.append(...matches.slice(0, limit).map(fieldCard));
    $('doc-more').hidden = limit >= matches.length;
  }

  async function save(action) {
    if (!active) return;
    const entry = active;
    buttons.forEach((control) => { control.disabled = true; });
    setStatus(action === 'publish' ? 'Đang xuất bản trang…' : 'Đang lưu nội dung…');
    try {
      const saved = await operation('/api/pages/', { path: entry.page.path, action, version: entry.version, doc: entry.draft });
      Object.assign(entry, saved, { dirty: false });
      if (active === entry) {
        draw();
        renderStatus();
      }
      setStatus(action === 'publish' ? 'Đã xuất bản trang.' : action === 'restore' ? 'Đã khôi phục bản gốc trên website. Có thể xuất bản lại bản nháp.' : 'Đã lưu bản nháp.');
    } catch (error) { setStatus(error.message, true); }
    finally { buttons.forEach((control) => { control.disabled = false; }); }
  }

  filter.addEventListener('input', renderTree);
  $('editor-locale').addEventListener('change', renderTree);
  $('doc-region').addEventListener('change', () => { limit = 32; draw(); });
  $('doc-filter').addEventListener('input', () => { limit = 32; draw(); });
  $('doc-more').addEventListener('click', () => { limit += 32; draw(); });
  $('doc-draft').addEventListener('click', () => save('save'));
  $('doc-publish').addEventListener('click', () => save('publish'));
  $('doc-reset').addEventListener('click', () => save('restore'));
  $('shared-content-settings').addEventListener('click', () => openBrandContent(currentLocale()));
  for (const tab of document.querySelectorAll('[data-doc-mode]')) tab.addEventListener('click', () => setMode(tab.dataset.docMode));

  return {
    setProducts(records) {
      products = Object.values(records).flatMap(({ draft, live }) => {
        if (!draft?.id.startsWith('product:')) return [];
        return ['vi', 'en'].filter((locale) => draft.routes[locale]).map((locale) => ({
          locale, productId: draft.id, path: draft.routes[locale], section: 'products',
          parent: locale === 'vi' ? '/' : '/en/',
          title: (translation(draft, locale).title || draft.slug) + (live ? '' : ' · Nháp'),
        }));
      });
      renderTree();
    },
    async load() {
      registry ??= await request('/_gufram/pages.json');
      renderTree();
    },
    reset() {
      active = null;
      transition = null;
      cached.clear();
      products = [];
      $('doc-controls').hidden = true;
      $('doc-title').textContent = 'Chọn một trang để chỉnh sửa';
      $('editor-crumb').textContent = '';
      $('doc-status').textContent = '';
      $('doc-links').replaceChildren();
    },
  };
}
