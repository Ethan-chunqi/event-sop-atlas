(() => {
  'use strict';
  const storageKey = 'event-sop-atlas.books.v1';
  const templateName = '通用模板';
  const nodes = new Map();
  let root, changed, locate, dialog, restoreFocus, updatePanel;
  let storageAvailable = true;
  let books = [], activeId = null;
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  function btn(cls, text, fn) {
    const node = el('button', cls, text);
    node.type = 'button';
    node.addEventListener('click', fn);
    return node;
  }
  function loadBooks() {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) { books = []; activeId = null; return; }
      const state = JSON.parse(raw);
      if (!Array.isArray(state.books)) return;
      books = state.books.filter(b => b && typeof b.id === 'string' && typeof b.name === 'string' && Array.isArray(b.done));
      activeId = books.some(b => b.id === state.activeId) ? state.activeId : null;
    } catch { storageAvailable = false; }
  }
  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ books, activeId }));
      storageAvailable = true;
    } catch { storageAvailable = false; }
    changed();
    if (updatePanel) updatePanel();
  }
  function active() { return books.find(book => book.id === activeId); }
  function projectName() { return active()?.name || templateName; }
  function isDone(stageId, index) { return Boolean(active()?.done.includes(stageId + '/' + index)); }
  function newBook(name) {
    const id = globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
    books.push({ id, name, done: [] });
    activeId = id;
  }
  function nextName(base) {
    let name = base, suffix = 2;
    while (books.some(book => book.name === name)) name = base + ' ' + suffix++;
    return name;
  }
  function toast(text) {
    root.querySelectorAll('.sop-toast').forEach(n => n.remove());
    const box = el('div', 'sop-toast', text);
    box.setAttribute('role', 'status');
    (dialog || root).append(box);
    window.setTimeout(() => box.remove(), 4200);
  }
  function toggle(stageId, index) {
    const stage = nodes.get(stageId)?.s;
    if (!stage || !Number.isInteger(index) || index < 0 || index >= stage.tasks.length) return;
    const create = !active();
    if (create) newBook(nextName('我的活动'));
    const done = active().done, key = stageId + '/' + index, pos = done.indexOf(key);
    if (pos === -1) done.push(key); else done.splice(pos, 1);
    save();
    if (!storageAvailable) toast('浏览器未能保存更改，本次进度仅在当前页面有效。');
    else if (create) toast('已创建「' + projectName() + '」，进度已保存到本机。');
  }
  function close() {
    if (!dialog) return;
    dialog.close();
    dialog.remove();
    dialog = null; updatePanel = null;
    const focus = restoreFocus?.isConnected ? restoreFocus : document.getElementById('mainTitle');
    focus?.focus({ preventScroll: true });
    restoreFocus = null;
  }
  function panel(type, title, context) {
    if (!dialog) restoreFocus = document.activeElement;
    else { dialog.close(); dialog.remove(); }
    updatePanel = null;
    dialog = el('dialog', 'sop-panel sop-' + type);
    dialog.setAttribute('aria-labelledby', 'sop-panel-title');
    const header = el('div', 'sop-phead'), words = el('div');
    if (context) words.append(el('p', 'sop-eyebrow', context));
    const heading = el('h2', '', title);
    heading.id = 'sop-panel-title';
    words.append(heading);
    const x = btn('sop-close', '×', close);
    x.setAttribute('aria-label', '关闭');
    header.append(words, x);
    dialog.append(header);
    dialog.addEventListener('cancel', e => { e.preventDefault(); close(); });
    dialog.addEventListener('click', e => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
    });
    root.append(dialog);
    dialog.showModal();
    const body = el('div', 'sop-pbody');
    dialog.append(body);
    return body;
  }
  function section(title) {
    const box = el('section', 'sop-section');
    box.append(el('h3', '', title));
    return box;
  }
  function locateNode(id) {
    const target = nodes.get(id);
    if (!target) return;
    locate(target.b.id, id);
    openStage(id);
  }
  function openStage(id) {
    const item = nodes.get(id);
    if (!item) return;
    const { s, b, i } = item;
    const body = panel('stage', s.title, b.title + '  /  步骤 ' + String(i + 1).padStart(2, '0'));
    const meta = el('div', 'sop-role');
    meta.append(el('span', '', '负责角色'), el('strong', '', s.owner));
    const work = section('执行动作');
    const count = el('span', 'sop-count');
    work.firstChild.append(count);
    const inputs = s.tasks.map((task, idx) => {
      const row = el('label', 'sop-task'), input = el('input');
      input.type = 'checkbox';
      input.addEventListener('change', () => toggle(id, idx));
      row.append(input, el('span', '', task));
      work.append(row);
      return input;
    });
    const output = section('交付物');
    output.append(el('p', 'sop-output', s.output));
    body.append(meta, work, output);
    for (const [label, ids] of [['上游节点', item.needs], ['下游节点', item.next]]) {
      const connected = (ids || []).map(key => nodes.get(key)).filter(Boolean);
      if (!connected.length) continue;
      const links = section(label), chips = el('div', 'sop-chips');
      connected.forEach(({ b: dest, s: node }) => {
        const link = btn('sop-link', '', () => locateNode(node.id));
        link.append(el('small', '', dest.title), el('span', '', node.title), el('b', '', '↗'));
        chips.append(link);
      });
      links.append(chips); body.append(links);
    }
    const note = el('p', 'sop-storage-note');
    body.append(note);
    updatePanel = () => {
      inputs.forEach((input, idx) => { input.checked = isDone(id, idx); });
      count.textContent = inputs.filter(input => input.checked).length + ' / ' + inputs.length;
      note.textContent = !storageAvailable ? '浏览器未能保存更改，本次进度仅在当前页面有效。' : active() ? '「' + projectName() + '」的进度保存在本机浏览器。' : '首次勾选会创建「' + nextName('我的活动') + '」执行本，进度保存在本机浏览器。';
    };
    updatePanel();
  }
  function search() {
    const body = panel('search', '搜索节点');
    const input = el('input', 'sop-field');
    input.type = 'search'; input.placeholder = '输入节点、动作或交付物';
    input.setAttribute('aria-label', '搜索节点、动作或交付物');
    const count = el('p', 'sop-search-count');
    count.setAttribute('aria-live', 'polite');
    const list = el('div', 'sop-results');
    body.append(input, count, list);
    let results = [], selected = -1;
    function select(idx, focus) {
      if (!results.length) return;
      selected = (idx + results.length) % results.length;
      results.forEach((row, i) => row.classList.toggle('is-selected', i === selected));
      const row = results[selected];
      row.scrollIntoView({ block: 'nearest' });
      if (focus) row.focus({ preventScroll: true });
    }
    function render() {
      const tokens = input.value.trim().toLocaleLowerCase().split(/\s+/u).filter(Boolean);
      results = []; selected = -1; list.replaceChildren();
      nodes.forEach(({ b, s }) => {
        const fields = [s.title, b.title, s.output, ...s.tasks];
        if (!tokens.every(q => fields.some(field => field.toLocaleLowerCase().includes(q)))) return;
        const row = btn('sop-result', '', () => locateNode(s.id));
        const words = el('span');
        words.append(el('strong', '', s.title), el('small', '', b.title + ' · ' + (s.tasks.find(t => tokens.some(q => t.toLocaleLowerCase().includes(q))) || s.output)));
        row.append(words, el('i', '', '↗'));
        list.append(row); results.push(row);
      });
      count.textContent = results.length ? '共 ' + results.length + ' 个节点' : '没有找到匹配的节点，试试「物料」或「赞助」。';
    }
    input.addEventListener('input', render);
    body.addEventListener('keydown', e => {
      if (e.isComposing || !results.length) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const current = results.indexOf(document.activeElement);
        const pos = current >= 0 ? current : selected;
        select(pos < 0 ? (e.key === 'ArrowDown' ? 0 : results.length - 1) : pos + (e.key === 'ArrowDown' ? 1 : -1), true);
      } else if (e.key === 'Enter' && (e.target === input || results.includes(e.target))) {
        e.preventDefault();
        const target = results.includes(e.target) ? e.target : results[Math.max(0, selected)];
        target.click();
      }
    });
    render(); input.focus();
  }
  function projects() {
    const body = panel('books', '选择执行本');
    const list = el('div', 'sop-book-list');
    function refresh() {
      list.replaceChildren();
      for (const book of [{ id: null, name: templateName }, ...books]) {
        const current = book.id === activeId;
        const row = btn('sop-book-row', '', () => { activeId = book.id; save(); close(); });
        const words = el('span');
        const detail = book.id === null ? '从完整的空白流程开始' : '已勾选 ' + book.done.length + ' 项动作';
        words.append(el('strong', '', book.name), el('small', '', detail));
        row.append(words, el('span', 'sop-current', current ? '当前' : ''));
        if (current) row.setAttribute('aria-current', 'true');
        list.append(row);
      }
    }
    updatePanel = refresh;
    body.append(list, btn('sop-primary', '新建执行本', newProject), el('p', 'sop-storage-note', '执行本与勾选进度保存在当前设备的浏览器中。'));
    refresh();
  }
  function newProject() {
    const body = panel('new', '新建执行本');
    const form = el('form', 'sop-newform'), label = el('label', '', '执行本名称');
    const input = el('input', 'sop-field');
    input.id = 'sop-new-name'; input.maxLength = 60; input.required = true; input.value = nextName('我的活动');
    label.htmlFor = input.id;
    const hint = el('p', 'sop-storage-note', '新执行本包含完整流程，所有动作从未完成开始。进度保存在本机浏览器。');
    const add = el('button', 'sop-primary', '创建执行本');
    add.type = 'submit';
    input.addEventListener('input', () => input.setCustomValidity(''));
    form.addEventListener('submit', e => {
      e.preventDefault();
      const name = input.value.trim();
      if (!name || name === templateName || books.some(book => book.name === name)) {
        input.setCustomValidity(!name ? '请输入执行本名称' : '已有同名执行本，请换一个名称');
        input.reportValidity(); return;
      }
      newBook(name); save(); close();
      toast(storageAvailable ? '已切换到「' + name + '」' : '浏览器未能保存更改，本次进度仅在当前页面有效。');
    });
    form.append(label, input, hint, add); body.append(form); input.focus(); input.select();
  }
  function init(options) {
    root = document.getElementById('overlayRoot');
    changed = options.onChange;
    locate = options.openBranch;
    nodes.clear();
    options.branches.forEach(b => b.stages.forEach((s, i) => nodes.set(s.id, { b, s, i, needs: [], next: [] })));
    function connect(from, to) {
      const src = nodes.get(from), dest = nodes.get(to);
      if (!src || !dest || from === to || src.next.includes(to)) return;
      src.next.push(to);
      dest.needs.push(from);
    }
    nodes.forEach(({ s }) => {
      (s.needs || []).forEach(id => connect(id, s.id));
      (s.next || []).forEach(id => connect(s.id, id));
    });
    loadBooks();
    window.addEventListener('storage', e => {
      if (e.key === storageKey || e.key === null) {
        loadBooks(); changed(); if (updatePanel) updatePanel();
      }
    });
  }
  window.SOPPanels = { init, openStage, search, projects, newProject, isDone, toggle, projectName };
})();
