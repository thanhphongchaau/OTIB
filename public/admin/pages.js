import { describeFields } from '/_gufram/page-fields.js';
import { fields as legacyFields } from '/_gufram/content.js';
import { translation } from '/_gufram/catalog-model.js';
import { operation, request, upload } from './workspace.js';
import { normalize } from './navigation.js';

const $ = (id) => document.getElementById(id);
const modeByType = { t: 'text', img: 'media', alt: 'media', link: 'link', hide: 'layout' };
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
  let section = '';
  let listPage = 1;
  const pageSize = 20;
  const filter = $('editor-filter');
  const tree = $('editor-tree');
  const directory = $('page-directory');
  const editor = $('page-editor-section');
  const buttons = ['doc-draft', 'doc-publish', 'doc-reset'].map($);

  function currentLocale() { return $('editor-locale').value; }

  function pageRow(page, locale) {
    const row = node('tr');
    const cell = node('td');
    const action = button('', () => page.productId ? openProduct(page.productId, page.locale) : select(page), 'resource-link');
    const copy = node('span', '', 'resource-item-copy');
    copy.append(node('strong', page.title || page.path), node('small', page.path, 'muted'));
    if (cached.get(page.path)?.dirty) copy.append(node('small', 'Có thay đổi chưa lưu', 'unsaved'));
    action.append(copy);
    action.title = page.path;
    cell.append(action);
    const type = node('td');
    type.append(node('span', page.parent ? 'Trang con' : 'Trang chính', 'state-badge'));
    row.append(cell, node('td', registry.sections[page.section].label[locale], 'wide-column'), type);
    return row;
  }

  function renderDirectory() {
    if (!registry) return;
    const locale = currentLocale();
    const pages = [...registry.pages, ...products].filter((page) => page.locale === locale);
    const term = normalize(filter.value);
    const kind = $('editor-kind').value;
    const matches = pages.filter((page) => {
      if (section && page.section !== section) return false;
      if (kind && kind !== (page.parent ? 'child' : 'main')) return false;
      const group = registry.sections[page.section].label[locale];
      return normalize(`${page.title ?? ''} ${page.path} ${group}`).includes(term);
    }).sort((a, b) => Number(Boolean(a.parent)) - Number(Boolean(b.parent)));
    const groups = [['', 'Tất cả trang'], ...Object.entries(registry.sections).map(([key, value]) => [key, value.label[locale]])];
    if (!tree.childElementCount) {
      tree.replaceChildren(...groups.map(([key]) => {
        const control = button('', () => {
          section = key;
          listPage = 1;
          renderDirectory();
        }, 'group-link');
        control.dataset.section = key;
        control.append(node('span'), node('span', '', 'group-count'));
        return control;
      }));
    }
    for (const [index, [key, label]] of groups.entries()) {
      const control = tree.children[index];
      control.firstChild.textContent = label;
      control.lastChild.textContent = key ? pages.filter((page) => page.section === key).length : pages.length;
      control.setAttribute('aria-pressed', String(section === key));
    }
    $('page-list-heading').textContent = section ? registry.sections[section].label[locale] : 'Trang';
    const total = Math.max(1, Math.ceil(matches.length / pageSize));
    listPage = Math.max(1, Math.min(listPage, total));
    const start = (listPage - 1) * pageSize;
    $('editor-count').textContent = matches.length ? `${start + 1}–${Math.min(start + pageSize, matches.length)} / ${matches.length} trang` : '0 trang';
    $('editor-count-position').textContent = `${listPage} / ${total}`;
    $('editor-count-prev').disabled = listPage === 1;
    $('editor-count-next').disabled = listPage === total;
    $('page-empty').hidden = Boolean(matches.length);
    $('page-list').replaceChildren(...matches.slice(start, start + pageSize).map((page) => pageRow(page, locale)));
  }

  function showDirectory(focus = false) {
    transition = null;
    const lastPath = active?.page.path;
    active = null;
    editor.hidden = true;
    directory.hidden = false;
    renderDirectory();
    if (focus) {
      window.scrollTo(0, 0);
      const lastButton = [...$('page-list').querySelectorAll('button')].find((control) => control.title === lastPath);
      (lastButton ?? filter).focus();
    }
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
          page, fields, draft, live: saved.live, version: saved.version, previous: saved.previous,
          hasSavedDraft: Boolean(saved.version && JSON.stringify(saved.draft) !== JSON.stringify(saved.live)),
          dirty: false, saving: false, uploads: 0,
          seo: { title: [...parsed.querySelectorAll('title')].at(-1)?.textContent ?? '', description: metaValue(parsed, 'meta[name="description"]'), image: metaValue(parsed, 'meta[property="og:image"]') },
        };
        if (requestId !== transition) return;
        cached.set(page.path, entry);
      }
      if (requestId !== transition) return;
      active = entry;
      directory.hidden = true;
      editor.hidden = false;
      $('doc-title').textContent = page.title;
      $('doc-crumb').textContent = registry.sections[page.section].label[page.locale];
      $('doc-path').textContent = page.path;
      $('doc-locale').textContent = page.locale === 'en' ? 'Tiếng Anh' : 'Tiếng Việt';
      const preview = openLink('Xem trang ↗', page.path);
      preview.className = 'action-link';
      $('doc-links').replaceChildren(preview);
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
      renderStatus();
      window.scrollTo(0, 0);
      $('doc-title').focus({ preventScroll: true });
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
    const published = Boolean(active.live || active.previous);
    $('doc-status').textContent = active.hasSavedDraft ? 'Có bản nháp' : published ? 'Đã xuất bản' : 'Nội dung gốc';
    $('doc-status').classList.toggle('is-live', published);
    $('doc-version-state').textContent = published
      ? 'Website đang hiển thị nội dung đã xuất bản.'
      : 'Website đang hiển thị nội dung gốc.';
    $('doc-unsaved').hidden = !active.dirty;
    const busy = active.saving || active.uploads > 0;
    editor.setAttribute('aria-busy', String(busy));
    for (const control of buttons) control.disabled = busy;
    $('doc-reset').disabled = busy || !published;
    editor.querySelector('.doc-edit-panel').inert = active.saving;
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
    $('doc-only-edited').checked = false;
    for (const tab of document.querySelectorAll('[data-doc-mode]')) tab.setAttribute('aria-pressed', String(tab.dataset.docMode === next));
    draw();
  }

  function fieldCard(field) {
    const entry = active;
    const value = Object.hasOwn(entry.draft.edits, field.id) ? entry.draft.edits[field.id] : field.value;
    const card = node('div', '', 'doc-field');
    const head = node('div', '', 'doc-field-head');
    const label = node('div', '', 'doc-field-label');
    label.append(node('strong', field.label), node('small', field.group, 'muted'));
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
      const entry = active;
      if (!entry || entry.saving) return;
      entry.uploads++;
      renderStatus();
      input.disabled = true;
      try {
        setStatus('Đang tải lên thư viện…');
        const media = await upload(file);
        if (cached.get(entry.page.path) === entry) callback(media.url);
        setStatus('Đã chọn tệp. Lưu nháp hoặc xuất bản để áp dụng.');
      } catch (error) { setStatus(error.message, true); }
      finally {
        input.disabled = false;
        input.value = '';
        entry.uploads--;
        if (entry === active) renderStatus();
      }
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
    const counts = { text: 0, media: 0, link: 0, layout: 0, blocks: active.draft.blocks.length, seo: null };
    for (const { type } of active.fields) counts[modeByType[type]]++;
    for (const tab of document.querySelectorAll('[data-doc-mode]')) {
      tab.querySelector('span').textContent = counts[tab.dataset.docMode] ?? '';
    }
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
    const editedOnly = $('doc-only-edited').checked;
    const matches = active.fields.filter((field) => modeByType[field.type] === mode && (!group || field.group === group) &&
      (!editedOnly || Object.hasOwn(active.draft.edits, field.id)) &&
      normalize(`${field.label} ${field.value} ${active.draft.edits[field.id] ?? ''}`).includes(term));
    editor.append(node('p', matches.length ? `${matches.length} trường` : 'Không tìm thấy trường phù hợp.', 'muted'));
    editor.append(...matches.slice(0, limit).map(fieldCard));
    $('doc-more').hidden = limit >= matches.length;
  }

  async function save(action) {
    if (!active || active.saving || active.uploads) return;
    const entry = active;
    if (action === 'restore') {
      if (entry.dirty) {
        setStatus('Hãy lưu bản nháp trước khi khôi phục nội dung gốc.', true);
        return;
      }
      if (!confirm('Hiển thị lại nội dung gốc trên website? Bản nháp đã lưu vẫn có thể xuất bản lại.')) return;
    }
    entry.saving = true;
    renderStatus();
    setStatus(action === 'publish' ? 'Đang xuất bản trang…' : 'Đang lưu nội dung…');
    try {
      const saved = await operation('/api/pages/', { path: entry.page.path, action, version: entry.version, doc: entry.draft });
      Object.assign(entry, saved, {
        dirty: false, previous: null, hasSavedDraft: JSON.stringify(saved.draft) !== JSON.stringify(saved.live),
      });
      if (active === entry) {
        draw();
        renderStatus();
      }
      setStatus(action === 'publish' ? 'Đã xuất bản trang.' : action === 'restore' ? 'Đã khôi phục bản gốc trên website. Có thể xuất bản lại bản nháp.' : 'Đã lưu bản nháp.');
    } catch (error) { setStatus(error.message, true); }
    finally { entry.saving = false; if (entry === active) renderStatus(); }
  }

  function resetListPage() { listPage = 1; renderDirectory(); }
  filter.addEventListener('input', resetListPage);
  $('editor-locale').addEventListener('change', resetListPage);
  $('editor-kind').addEventListener('change', resetListPage);
  for (const [direction, delta] of [['prev', -1], ['next', 1]]) {
    $(`editor-count-${direction}`).addEventListener('click', () => {
      listPage += delta;
      renderDirectory();
      $('page-list').querySelector('button')?.focus();
    });
  }
  $('doc-back').addEventListener('click', () => showDirectory(true));
  $('doc-region').addEventListener('change', () => { limit = 32; draw(); });
  $('doc-filter').addEventListener('input', () => { limit = 32; draw(); });
  $('doc-only-edited').addEventListener('change', () => { limit = 32; draw(); });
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
      renderDirectory();
    },
    async load() {
      registry ??= await request('/_gufram/pages.json');
      renderDirectory();
    },
    hasUnsavedChanges: () => [...cached.values()].some((entry) => entry.dirty),
    reset() {
      cached.clear();
      products = [];
      section = '';
      listPage = 1;
      filter.value = '';
      $('editor-locale').value = 'vi';
      $('editor-kind').value = '';
      $('doc-title').textContent = '';
      $('doc-editor').replaceChildren();
      $('doc-links').replaceChildren();
      showDirectory();
    },
  };
}
