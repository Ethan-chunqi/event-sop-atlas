(() => {
  'use strict';

  const model = () => window.SOPStudioModel;
  const pickers = new WeakMap();
  let sequence = 0;
  let library = null;

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function button(cls, text, action) {
    const node = el('button', cls, text);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  }
  function norm(value) {
    return String(value || '').normalize('NFKC').toLocaleLowerCase().trim().replace(/\s+/g,' ');
  }
  function score(person, tokens) {
    const name = norm(person.name), fullName = norm(person.displayName);
    const duties = [person.jobTitle, person.role, person.department, person.larkJobTitle, person.profileLabel].map(norm);
    let rating = 0;
    for (const token of tokens) {
      if (name === token) rating += 12;
      else if (name.startsWith(token)) rating += 8;
      else if (name.includes(token)) rating += 6;
      else if (fullName.includes(token) || person.aliases?.some(name => norm(name).includes(token))) rating += 5;
      else if (duties.some(field => field.includes(token))) rating += 4;
      else {
        let i = 0;
        for (const letter of name) if (letter === token[i]) i++;
        if (i !== token.length) return -1;
        rating++;
      }
    }
    return rating;
  }
  function matches(people, query) {
    const words = norm(query).replace(/^@\s*/u, '').split(/\s+/u).filter(Boolean);
    if (!words.length) return people;
    return people.map(person => ({ person, rating: score(person, words) }))
      .filter(hit => hit.rating >= 0).sort((a, b) => b.rating - a.rating).map(hit => hit.person);
  }
  function resolvePerson(people, value) {
    const key = norm(value);
    if (!key) return null;
    const byId = people.find(p => p.id === value);
    if (byId) return byId;
    const byName = people.filter(p => norm(p.name) === key);
    if (byName.length) return byName.length === 1 ? byName[0] : null;
    const aliases = people.filter(p => [p.displayName,...(p.aliases || [])].some(name => norm(name) === key));
    return aliases.length === 1 ? aliases[0] : null;
  }
  function avatar(person, className = 'sp-avatar') {
    const first = Array.from(person.name.trim())[0] || '·';
    const mark = model().applyPersonColor(el('span', 'sp-portrait ' + className, first.toLocaleUpperCase()), person);
    mark.setAttribute('aria-hidden', 'true');
    const path = person.avatar || person.directoryAvatar;
    if (path) {
      const img = el('img', 'sp-photo');
      img.alt = ''; img.draggable = false;
      img.addEventListener('error', () => {
        if (person.directoryAvatar && img.getAttribute('src') !== person.directoryAvatar) img.src = person.directoryAvatar;
        else img.remove();
      });
      img.src = path;
      mark.append(img);
    }
    if (className==='sp-inline-avatar') {
      mark.dataset.initial=mark.firstChild.textContent;
      mark.firstChild.remove();
    }
    return mark;
  }
  function personText(person) {
    const text = el('span', 'sp-person-text');
    const heading = el('span', 'sp-person-name');
    heading.append(el('strong', '', person.name));
    if (person.displayName && norm(person.displayName) !== norm(person.name)) {
      heading.append(el('small', 'sp-display-name', person.displayName));
    }
    text.append(heading);
    for (const [label, value] of [
      ['职位', person.jobTitle], ['活动职责', person.role], ['Lark 职务', person.larkJobTitle],
      ['部门', person.department], ['Lark 简介', person.profileLabel]
    ]) {
      if (!value || (label === '活动职责' && norm(value) === norm(person.jobTitle))) continue;
      const detail = el('small', 'sp-person-detail');
      detail.append(el('span', 'sp-detail-label', label), document.createTextNode(value));
      text.append(detail);
    }
    return text;
  }
  function mentions() {
    const names = new Map();
    function register(label, person, priority) {
      if (!label) return;
      const key = norm(label), hit = names.get(key);
      if (!hit || priority > hit.priority) names.set(key, { person, priority });
      else if (hit.priority === priority && hit.person?.id !== person.id) hit.person = null;
    }
    for (const p of model().people()) {
      register(p.name, p, 3);
      register(p.displayName, p, 2);
      for (const alias of p.aliases || []) register(alias, p, 1);
    }
    const labels = [...names.keys()].filter(key => names.get(key).person).sort((a,b)=>b.length-a.length);
    const pattern = labels.map(label => label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/ +/g,'\\s+')).join('|');
    const regex = pattern && new RegExp('(^|[^A-Za-z0-9_@])(@?)('+pattern+')(?![A-Za-z0-9_])','giu');
    function find(text, includeRoleNames = false) {
      if (!regex || !text) return [];
      const hits = [];
      for (const match of text.matchAll(regex)) {
        const [,separator,at,label] = match;
        const person = names.get(norm(label))?.person;
        if (person && (includeRoleNames || at || !/^[\u3400-\u9fff]+$/u.test(label))) {
          hits.push({person, label:at+label, start:match.index+separator.length});
        }
      }
      return hits;
    }
    function paint(target, text, includeRoleNames = false) {
      target.replaceChildren();
      let index = 0;
      for (const hit of find(text,includeRoleNames)) {
        const word = el('span', 'sp-mention');
        const mark = avatar(hit.person, 'sp-inline-avatar');
        word.append(mark, document.createTextNode(hit.label));
        target.append(document.createTextNode(text.slice(index,hit.start)), word);
        index = hit.start + hit.label.length;
      }
      target.append(document.createTextNode((text || '').slice(index)));
    }
    return {find, paint};
  }
  function showOwners(people, nodeTitle, heading) {
    const previous = document.activeElement, dialog = el('dialog','sp-library sp-node-owners');
    const title = el('h2','',heading), header = el('header','sp-library-head');
    title.id = 'sp-members-' + (++sequence); dialog.setAttribute('aria-labelledby',title.id);
    const close = button('sp-icon-button','×',()=>dialog.close());close.setAttribute('aria-label','关闭负责人');
    header.append(title,close);
    const body = el('div','sp-library-body');body.append(el('p','sp-owner-node-title',nodeTitle));
    for (const p of people) {
      const row = el('div','sp-owner-row');
      row.append(avatar(p),personText(p));body.append(row);
    }
    dialog.append(header,body);
    dialog.addEventListener('close',()=>{dialog.remove();if(previous?.isConnected)previous.focus({preventScroll:true});},{once:true});
    document.body.append(dialog);dialog.showModal();close.focus();
  }
  function directory(initialName) {
    library?.close();
    const returnTo = document.activeElement;
    const dialog = el('dialog', 'sp-library'), heading = el('h2', '', '人员库');
    library = dialog;
    heading.id = 'sp-library-title-' + (++sequence);
    dialog.setAttribute('aria-labelledby', heading.id);
    const header = el('header', 'sp-library-head');
    const closeBtn = button('sp-icon-button', '×', () => dialog.close());
    closeBtn.setAttribute('aria-label', '关闭人员库');
    header.append(heading, closeBtn);
    const body = el('div', 'sp-library-body');
    const bar = el('div', 'sp-library-toolbar');
    const search = el('input', 'sp-field');
    search.type = 'search'; search.placeholder = '搜索姓名、职位或活动职责';
    search.setAttribute('aria-label', search.placeholder);
    const create = button('sp-solid', '新增人员', () => edit(null, ''));
    bar.append(search, create);
    const status = el('p', 'sp-status'); status.setAttribute('role', 'status');
    const list = el('div', 'sp-person-list');
    const editor = el('div', 'sp-editor');
    body.append(bar, status, list, editor); dialog.append(header, body);
    let editing = false;

    function renderList() {
      editing = false; heading.textContent = '人员库';
      bar.hidden = false; list.hidden = false; editor.replaceChildren(); editor.hidden = true;
      const people = model().people();
      const rows = matches(people, search.value);
      list.replaceChildren();
      status.textContent = search.value.trim() ? '找到 ' + rows.length + ' 人' : '共 ' + people.length + ' 人';
      rows.forEach(person => {
        const row = button('sp-library-person', '', () => edit(person));
        const action = el('span', 'sp-edit-label', '编辑');
        row.append(avatar(person), personText(person), action); list.append(row);
      });
      if (!rows.length) {
        const empty = el('p', 'sp-empty', people.length ? '没有找到匹配人员。' : '人员库为空。');
        list.append(empty);
      }
    }
    function edit(person, seed) {
      editing = true; bar.hidden = true; list.hidden = true; editor.hidden = false;
      editor.replaceChildren(); heading.textContent = person ? '编辑人员' : '新增人员';
      status.textContent = '';
      const form = el('form', 'sp-person-form');
      if (person) {
        const profile = el('div', 'sp-edit-profile');
        profile.append(avatar(person));
        if (person.displayName && norm(person.displayName) !== norm(person.name)) profile.append(el('span', '', person.displayName));
        form.append(profile);
      }
      const nameLabel = el('label', 'sp-label', '工作简称');
      const name = el('input', 'sp-field'); name.required = true; name.maxLength = 60;
      name.value = person?.name || seed || ''; name.autocomplete = 'off';
      nameLabel.append(name);
      const titleLabel = el('label', 'sp-label', '职位');
      const jobTitle = el('input', 'sp-field'); jobTitle.name = 'jobTitle'; jobTitle.maxLength = 120;
      jobTitle.value = person?.jobTitle || ''; titleLabel.append(jobTitle);
      const roleLabel = el('label', 'sp-label', '活动职责');
      const role = el('textarea', 'sp-field sp-role-field');
      role.value = person?.role || ''; role.maxLength = 300; role.rows = 3;
      role.placeholder = '例如：对接场地、协调进场'; roleLabel.append(role);
      const actions = el('div', 'sp-form-actions');
      const error = el('p', 'sp-error'); error.setAttribute('role', 'alert');
      const submit = el('button', 'sp-solid', '保存'); submit.type = 'submit';
      const cancel = button('sp-quiet', '取消', () => { renderList(); search.focus(); });
      if (person) {
        const remove = button('sp-remove', '删除', () => {
          if (!confirmRow.hidden) return;
          confirmRow.hidden = false; yes.focus();
        });
        const confirmRow = el('div', 'sp-confirm'); confirmRow.hidden = true;
        const yes = button('sp-remove', '确认删除', () => {
          try {
            model().removePerson(person.id);
            renderList(); search.focus();
          } catch (failure) {
            error.textContent = failure.message || '删除失败。';
            confirmRow.hidden = true; remove.focus();
          }
        });
        confirmRow.append(el('span', '', '从人员库删除 ' + person.name + '？'), yes,
          button('sp-quiet', '保留', () => { confirmRow.hidden = true; remove.focus(); }));
        form.append(nameLabel, titleLabel, roleLabel, error, confirmRow); actions.append(remove);
      } else form.append(nameLabel, titleLabel, roleLabel, error);
      actions.append(cancel, submit); form.append(actions); editor.append(form);
      form.addEventListener('submit', e => {
        e.preventDefault();
        if (!name.value.trim()) { error.textContent = '请填写工作简称。'; name.focus(); return; }
        try {
          const personInput = { name: name.value.trim(), jobTitle: jobTitle.value.trim(), role: role.value.trim() };
          if (person) personInput.id = person.id;
          model().savePerson(personInput);
          search.value = ''; renderList(); search.focus();
        } catch (failure) {
          error.textContent = failure.message || '保存失败。';
        }
      });
      name.focus(); if (person) name.select();
    }
    search.addEventListener('input', renderList);
    dialog.addEventListener('cancel', e => {
      if (!editing) return;
      e.preventDefault(); renderList(); search.focus();
    });
    dialog.addEventListener('click', e => {
      if (e.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dialog.close();
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (library === dialog) {
        library = null;
        if (returnTo?.isConnected && document.activeElement === document.body) returnTo.focus({ preventScroll: true });
      }
    }, { once: true });
    document.body.append(dialog); renderList(); dialog.showModal();
    if (typeof initialName === 'string') edit(null, initialName); else search.focus();
    return dialog;
  }

  function picker(container, { value = [], onChange = () => {} } = {}) {
    pickers.get(container)?.();
    let selected = [...new Set(value)], opened = false, active = -1, options = [];
    const wrapper = el('div', 'sp-picker'), tags = el('div', 'sp-tags'), fieldBox = el('div', 'sp-pick-field');
    const at = el('span', 'sp-at', '@'); at.setAttribute('aria-hidden', 'true');
    const input = el('input', 'sp-pick-input'); input.type = 'text'; input.autocomplete = 'off';
    input.placeholder = '按姓名、职位或职责找人'; input.setAttribute('aria-label', '添加对接人，按姓名、职位或职责搜索');
    input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list'); input.setAttribute('aria-expanded', 'false');
    const popup = el('div', 'sp-suggestions'); popup.hidden = true;
    const list = el('div', 'sp-pick-list'); list.id = 'sp-people-list-' + (++sequence); list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', '可选对接人'); input.setAttribute('aria-controls', list.id);
    const empty = el('p', 'sp-pick-empty', '没有可选人员');
    const manage = button('sp-manage', '打开人员库', () => {
      const query = input.value.trim().replace(/^@\s*/u, '');
      const createNew = manage.dataset.create === 'true';
      input.focus({ preventScroll: true }); hide();
      directory(createNew ? query : undefined);
    });
    popup.append(list, empty, manage); fieldBox.append(at, input); wrapper.append(tags, fieldBox, popup);
    container.replaceChildren(wrapper);
    function renderTags() {
      tags.replaceChildren(); tags.hidden = !selected.length;
      const byId = new Map(model().people().map(person => [person.id, person]));
      for (const id of selected) {
        const person = byId.get(id);
        if (!person) continue;
        const tag = model().applyPersonColor(el('span', 'sp-tag'), person);
        const remove = button('sp-tag-remove', '×', () => {
          apply(selected.filter(key => key !== id)); input.focus();
        });
        remove.setAttribute('aria-label', '移除 ' + person.name);
        tag.append(avatar(person, 'sp-chip-avatar'), el('span', '', '@' + person.name), remove); tags.append(tag);
      }
    }
    function hide() {
      opened = false; popup.hidden = true; active = -1;
      input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant');
    }
    function renderOptions() {
      const query = input.value.trim().replace(/^@\s*/u, '');
      options = matches(model().people().filter(person => !selected.includes(person.id)), query);
      list.replaceChildren(); active = -1; input.removeAttribute('aria-activedescendant');
      options.forEach((person, i) => {
        const option = el('div', 'sp-option'); option.id = list.id + '-' + i;
        option.setAttribute('role', 'option'); option.setAttribute('aria-selected', 'false');
        option.append(avatar(person), personText(person));
        // Keep the combobox focused on a tap or click while allowing touch scrolling.
        option.addEventListener('mousedown', e => e.preventDefault());
        option.addEventListener('click', () => choose(person)); list.append(option);
      });
      const alreadyKnown = model().people().some(p => [p.name, p.displayName].some(name => name && norm(name) === norm(query)));
      empty.hidden = options.length > 0; empty.textContent = alreadyKnown ? '该人员已添加。' : '没有可选人员';
      manage.textContent = !options.length && query && !alreadyKnown ? '在人员库中新增人员' : '打开人员库';
      manage.dataset.create = String(!options.length && !!query && !alreadyKnown);
    }
    function show() {
      if (opened) return;
      opened = true; renderOptions(); popup.hidden = false; input.setAttribute('aria-expanded', 'true');
    }
    function apply(ids) {
      selected = ids;
      renderTags(); if (opened) renderOptions();
      onChange([...selected]);
    }
    function choose(person) {
      input.value = '';
      if (document.activeElement !== input) input.focus({ preventScroll: true });
      hide(); apply([...selected, person.id]);
    }
    function highlight(i) {
      if (!options.length) return;
      active = (i + options.length) % options.length;
      Array.from(list.children).forEach((row, idx) => row.setAttribute('aria-selected', String(idx === active)));
      const row = list.children[active];
      input.setAttribute('aria-activedescendant', row.id); row.scrollIntoView({ block: 'nearest' });
    }
    input.addEventListener('focus', show); input.addEventListener('click', show);
    input.addEventListener('input', () => { if (opened) renderOptions(); else show(); });
    input.addEventListener('keydown', e => {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); show();
        highlight(e.key === 'ArrowDown' ? active + 1 : active < 0 ? options.length - 1 : active - 1);
      } else if (e.key === 'Enter' && opened) {
        e.preventDefault();
        if (options.length) choose(options[Math.max(0, active)]);
        else manage.click();
      } else if (e.key === 'Escape' && opened) {
        e.preventDefault(); e.stopPropagation(); hide();
      }
    });
    wrapper.addEventListener('focusout', e => {
      if (!wrapper.contains(e.relatedTarget)) hide();
    });
    function outside(e) {
      if (!wrapper.contains(e.target)) hide();
    }
    function refresh(event) {
      if (!['people', 'all'].includes(event.detail?.scope)) return;
      renderTags(); if (opened) renderOptions();
    }
    const listener = new AbortController();
    window.addEventListener('sop-studio-change', refresh, { signal: listener.signal });
    document.addEventListener('pointerdown', outside, { signal: listener.signal, capture: true });
    function cleanup() {
      listener.abort(); wrapper.remove(); pickers.delete(container);
    }
    pickers.set(container, cleanup);
    renderTags();
    return cleanup;
  }

  window.SOPStudioPeople = { directory, picker, avatar, matches, mentions, showOwners, resolvePerson };
})();
