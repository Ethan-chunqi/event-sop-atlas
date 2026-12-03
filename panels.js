(() => {
  'use strict';
  const storageKey = 'event-sop-atlas.books.v1';
  const templateName = '通用模板';
  const supplyOptions = ['场地提供', '团队自备', '不安排'];
  const legacyFleetActions = new Map([
    ['vip-fleet/0', 'vip-fleet-rental/0'],
    ['vip-fleet/1', 'vip-fleet-art/0'],
    ['vip-fleet/2', 'vip-fleet-install/0'],
  ]);
  const nodes = new Map();
  const scopeNodes = new Map();
  let scopeLabel = '';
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
      for (const book of books) {
        if (book.done.some(key => legacyFleetActions.has(key))) {
          book.done = [...new Set(book.done.map(key => legacyFleetActions.get(key) ?? key))];
        }
      }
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
  function syncControl(input) {
    const {stage, index} = input.dataset;
    const done = isDone(stage, index);
    if (input.tagName === 'SELECT') {
      input.value = done ? active().supplyAnswers?.[stage + '/' + index] || '已确认' : '';
    } else input.checked = done;
  }
  function actionControl(stage, index) {
    const supply = stage.supplyItems?.[index];
    const input = el(supply ? 'select' : 'input');
    input.dataset.stage = stage.id;
    input.dataset.index = index;
    if (supply) {
      input.className = 'sop-supply-choice';
      input.setAttribute('aria-label', supply + '供应安排');
      for (const value of ['', ...supplyOptions, '已确认']) {
        const option = el('option', '', value || '待确认');
        option.value = value;
        // A draft checked before supply choices existed has no recorded supplier.
        if (value === '已确认') option.hidden = option.disabled = true;
        input.append(option);
      }
    } else input.type = 'checkbox';
    syncControl(input);
    input.addEventListener('change', () => toggle(stage.id, index, supply ? input.value : undefined));
    return input;
  }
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
  function toggle(stageId, index, answer) {
    const stage = scopeNodes.get(stageId)?.s;
    if (!stage || !Number.isInteger(index) || index < 0 || index >= stage.tasks.length) return;
    if (answer !== undefined && (!stage.supplyItems?.[index] || (answer !== '' && !supplyOptions.includes(answer)))) return;
    const create = !active();
    if (create && answer === '') return;
    if (create) newBook(nextName('我的活动'));
    const book = active(), done = book.done, key = stageId + '/' + index, pos = done.indexOf(key);
    const complete = answer === undefined ? pos === -1 : Boolean(answer);
    if (answer) {
      book.supplyAnswers ??= {};
      book.supplyAnswers[key] = answer;
    } else if (book.supplyAnswers) delete book.supplyAnswers[key];
    if (complete && pos === -1) done.push(key);
    else if (!complete && pos !== -1) done.splice(pos, 1);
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
  function stageContacts(stage) {
    return (stage.contacts || []).map(([duty, person, mode]) => {
      const names = Array.isArray(person) ? person : [person];
      const label = mode === 'joint' && names.length > 1
        ? names.slice(0, -1).join('、') + ' 和 ' + names.at(-1)
        : names.join(' 或 ');
      return { duty, names, label };
    });
  }
  function branchLabel(b) {
    return b.scopeLabel ? b.scopeLabel + ' · ' + b.title : b.title;
  }
  function locateNode(id) {
    const target = scopeNodes.get(id) || nodes.get(id);
    if (!target) return;
    locate(target.b.id, id);
    openStage(id);
  }
  function openStage(id) {
    const item = scopeNodes.get(id);
    if (!item) return;
    const { s, b, i } = item;
    const body = panel('stage', s.title, [scopeLabel || b.scopeLabel, b.title, '步骤 ' + String(i + 1).padStart(2, '0')].filter(Boolean).join(' / '));
    dialog.dataset.stageId=id;
    const meta = el('div', 'sop-role');
    meta.append(el('span', '', '负责角色'), el('strong', '', s.owner));
    body.append(meta);
    const mentions = window.SOPStudioPeople.mentions();
    if (s.contacts?.length) {
      const contactBlock = section('事项与对接人');
      const pairs = el('dl', 'sop-contact-pairs');
      for (const { duty, label } of stageContacts(s)) {
        const contacts = el('dd');mentions.paint(contacts,label,true);
        pairs.append(el('dt', '', duty), contacts);
      }
      contactBlock.append(pairs);
      body.append(contactBlock);
    }
    const work = section(s.optional ? '按需执行' : '执行动作');
    const count = el('span', 'sop-count');
    work.firstChild.append(count);
    const inputs = s.tasks.map((task, idx) => {
      const row = el('label', 'sop-task'), input = actionControl(s, idx);
      const text = el('span');mentions.paint(text,task);row.append(input,text);
      work.append(row);
      return input;
    });
    const output = section('交付物');
    const deliverable = el('p','sop-output');mentions.paint(deliverable,s.output);output.append(deliverable);
    if(inputs.length) body.append(work);
    if(s.details){
      const details=section('节点说明'),note=el('p','sop-output');mentions.paint(note,s.details);details.append(note);body.append(details);
    }
    if(s.output)body.append(output);
    for (const [label, ids] of [
      ['上游节点', item.needs], ['下游节点', item.next],
      ['按本场选用的渠道接收发布记录', item.optionalInputs],
      ['渠道启用后交给', item.optionalOutputs],
    ]) {
      const connected = (ids || []).map(key => scopeNodes.get(key)).filter(Boolean);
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
    if(inputs.length) body.append(note);
    updatePanel = () => {
      inputs.forEach(syncControl);
      count.textContent = inputs.filter((_, idx) => isDone(id, idx)).length + ' / ' + inputs.length;
      note.textContent = !storageAvailable ? '浏览器未能保存更改，本次进度仅在当前页面有效。' : active() ? '「' + projectName() + '」的进度保存在本机浏览器。' : '首次记录会创建「' + nextName('我的活动') + '」执行本，进度保存在本机浏览器。';
    };
    updatePanel();
  }
  function search() {
    const body = panel('search', '搜索节点');
    const input = el('input', 'sop-field');
    input.type = 'search'; input.placeholder = '搜节点、动作、交付物或对接人';
    input.setAttribute('aria-label', '搜索节点、动作、交付物或对接人');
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
        const assignments = stageContacts(s).map(({ duty, label }) => duty + ' · ' + label);
        const fields = [s.title, branchLabel(b), s.output, ...s.tasks, ...assignments];
        if (!tokens.every(q => fields.some(field => field.toLocaleLowerCase().includes(q)))) return;
        const row = btn('sop-result', '', () => locateNode(s.id));
        const words = el('span');
        const matches = text => tokens.some(q => text.toLocaleLowerCase().includes(q));
        const contactMatches = assignments.filter(matches).join(' / ');
        const detail = contactMatches || s.tasks.find(matches) || s.output;
        words.append(el('strong', '', s.title), el('small', '', branchLabel(b) + ' · ' + detail));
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
  function contacts() {
    const body = panel('contacts', '工作对接人');
    const people = new Map();
    nodes.forEach(({ b, s }) => {
      for (const { duty, names, label } of stageContacts(s)) {
        for (const name of names) {
          if (!people.has(name)) people.set(name, new Map());
          const stages = people.get(name);
          if (!stages.has(s.id)) stages.set(s.id, { b, s, duties: [] });
          stages.get(s.id).duties.push(names.length > 1 ? duty + '（' + label + '）' : duty);
        }
      }
    });
    for (const [name, stages] of people) {
      const group = section(name);
      const links = el('div', 'sop-chips');
      for (const { b, s, duties } of stages.values()) {
        const link = btn('sop-contact-stage', '', () => locateNode(s.id));
        link.append(el('strong', '', duties.join('、')), el('small', '', branchLabel(b) + ' · ' + s.title));
        links.append(link);
      }
      group.append(links);
      body.append(group);
    }
    if (!people.size) body.append(el('p', 'sop-storage-note', '尚未填写工作对接人。'));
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
  function setScope({ branches, contextLabel = '' }) {
    scopeLabel = contextLabel;
    scopeNodes.clear();
    branches.forEach(b => b.stages.forEach((s, i) => {
      if (!scopeNodes.has(s.id)) scopeNodes.set(s.id, { b, s, i, needs: [], next: [], optionalInputs: [], optionalOutputs: [] });
    }));
    function connect(from, to) {
      const src = scopeNodes.get(from), dest = scopeNodes.get(to);
      if (!src || !dest || from === to || src.next.includes(to)) return;
      src.next.push(to);
      dest.needs.push(from);
    }
    scopeNodes.forEach(({ s }) => {
      (s.needs || []).forEach(id => connect(id, s.id));
      (s.next || []).forEach(id => connect(s.id, id));
    });
    for (const target of scopeNodes.values()) {
      for (const id of new Set(target.s.optionalParents || [])) {
        const source = scopeNodes.get(id);
        if (!source || source === target || target.needs.includes(id)) continue;
        target.optionalInputs.push(id);
        source.optionalOutputs.push(target.s.id);
      }
    }
    const stageId=dialog?.dataset.stageId;
    if(stageId){if(scopeNodes.has(stageId))openStage(stageId);else close()}
  }
  function init(options) {
    root = document.getElementById('overlayRoot');
    changed = options.onChange;
    locate = options.openBranch;
    nodes.clear();
    options.branches.forEach(b => b.stages.forEach(s => {
      if (!nodes.has(s.id)) nodes.set(s.id, { b, s });
    }));
    setScope(options);
    loadBooks();
    window.addEventListener('storage', e => {
      if (e.key === storageKey || e.key === null) {
        loadBooks(); changed(); if (updatePanel) updatePanel();
      }
    });
  }
  window.SOPPanels = { init, setScope, openStage, search, contacts, projects, newProject, isDone, toggle, actionControl, syncControl, projectName };
})();
