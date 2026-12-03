(() => {
  'use strict';
  const model = window.SOPStudioModel;
  const scopes = {overview:'活动总图',...model.routeTitles};
  const icons = {
    map:'M3 9h6v6H3z M16 3h5v5h-5z M16 16h5v5h-5z M9 12h2a2 2 0 0 0 2-2V8a2 2 0 0 1 2-2h1 M11 12a2 2 0 0 1 2 2v2.5a2 2 0 0 0 2 2h1',
    add:'M12 5v14 M5 12h14', undo:'M4 5v6h6 M4 11a8 8 0 1 1 2 7',
    redo:'M20 5v6h-6 M20 11a8 8 0 1 0-2 7', close:'m6 6 12 12 M18 6 6 18',
    sheet:'M5 3h9l5 5v13H5z M14 3v5h5 M8 12h8 M8 16h5', arrow:'M4 12h15m-6-6 6 6-6 6',
    trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
    check:'m4 12 5 5L20 6', edit:'m14 5 5 5M4 20l5-1L20 8a2.5 2.5 0 0 0-4-4L5 15z',
    local:'M3 4h18v13H3z M8 21h8m-4-4v4', search:'m16 16 5 5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
    expand:'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5',
    shrink:'M4 9h5V4 M15 4v5h5 M20 15h-5v5 M9 20v-5H4',
    branch:'M5 3v14a3 3 0 1 0 3-3 3 3 0 0 0-3 3 M5 13c0-5 12-2 12-9m-3 3 3-3 3 3'
  };
  function el(tag,cls,text){
    const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;
  }
  function icon(name){
    const ns='http://www.w3.org/2000/svg',s=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
    s.setAttribute('viewBox','0 0 24 24');s.setAttribute('class','ws-icon');s.setAttribute('aria-hidden','true');
    p.setAttribute('d',icons[name]);s.append(p);return s;
  }
  function button(text,name,run,cls='st-light',iconOnly=false){
    const b=el('button',cls);b.type='button';if(name)b.append(icon(name));if(!iconOnly)b.append(el('span','',text));
    b.title=text;b.setAttribute('aria-label',text);b.addEventListener('click',run);return b;
  }
  function avatars(){
    const box=document.getElementById('teamAvatars');if(!box)return;
    box.replaceChildren(...model.people().slice(0,3).map(person=>window.SOPStudioPeople.avatar(person,'team-avatar')));
  }
  function notify(message){
    const live=document.getElementById('studioMessage')||el('div','st-notice');
    live.id='studioMessage';live.setAttribute('role','status');document.body.append(live);
    live.textContent=message;clearTimeout(notify.timer);notify.timer=setTimeout(()=>live.remove(),3300);
  }
  let active=null,editing=true,wide=false;
  function syncToggle(){
    const b=document.getElementById('editMapButton');
    if(!b)return;
    b.setAttribute('aria-pressed',String(editing&&!!active));
    b.replaceChildren(icon(editing&&active?'check':'edit'),el('span','',editing&&active?'完成编辑':'编辑脑图'));
  }
  function toggleEdit(){
    if(!active)return;
    editing=!editing;active.modeChanged();syncToggle();
  }
  function mount(container,{scope,focusId,openRoute,openSheet,focusBranch}){
    let data=model.graph(scope),selected=data.nodes.some(n=>n.id===focusId)?focusId:null;
    if(!selected&&focusBranch){
      const branch=[...window.SOP_BRANCHES,...window.SOP_HOST_BRANCHES,...window.SOP_INTERVIEW_BRANCHES].find(b=>b.id===focusBranch);
      selected=branch?.stages.find(s=>data.nodes.some(n=>n.id===s.id))?.id||null;
    }
    let handle=null,cleanPicker,savePending=null,selectTimer=0,dirtyPanel=false,scheduled=false,disposed=false,renameNext=false;
    const abort=new AbortController(),opts={signal:abort.signal};
    const panel=el('section','st-board'),bar=el('div','st-boardbar'),left=el('div','st-board-ident'),tools=el('div','st-board-tools');
    panel.setAttribute('aria-label','脑图工作区');
    const mapMark=el('span','st-board-mark');mapMark.append(icon('map'));
    const title=el('strong','',scope==='overview'?'路线总览':scopes[scope]),stats=el('span','st-graph-size');
    left.append(mapMark,title,stats);
    const state=el('span','st-state');state.append(icon('local'),document.createTextNode('本地草稿'));
    const undo=button('撤销','undo',()=>run(()=>model.undo()),'st-icon-btn',true);
    const redo=button('重做','redo',()=>run(()=>model.redo()),'st-icon-btn',true);
    const history=el('div','st-history');history.append(undo,redo);
    const add=button('添加节点','add',()=>addNode(selected??data.nodes[0]?.id),'st-add');
    const expand=button('专注画布','expand',()=>setWide(!wide),'st-icon-btn st-expand',true);
    function setWide(value,fit=true){
      wide=value;document.body.classList.toggle('st-focus',wide);expand.replaceChildren(icon(wide?'shrink':'expand'));
      const label=wide?'退出专注画布':'专注画布';expand.title=label;expand.setAttribute('aria-label',label);expand.setAttribute('aria-pressed',String(wide));
      if(fit)requestAnimationFrame(()=>{if(!disposed)handle?.fit();});
    }
    tools.append(state,history,add,expand);bar.append(left,tools);
    const panes=el('div','st-panes'),canvas=el('div','st-surface'),inspector=el('aside','st-inspector');
    inspector.setAttribute('aria-label','节点属性');inspector.hidden=true;
    panes.append(canvas,inspector);panel.append(bar,panes);container.replaceChildren(panel);
    function getNode(id){return data.nodes.find(n=>n.id===id);}
    function run(fn){
      try{return fn();}catch(e){notify(e.message||'保存失败，请重试。');return null;}
    }
    function update(id,patch){return run(()=>model.update(scope,id,patch));}
    function toolbar(){
      add.hidden=history.hidden=!editing;undo.disabled=!model.canUndo();redo.disabled=!model.canRedo();
      stats.textContent=data.nodes.length+' 个节点';panel.classList.toggle('st-editing',editing);syncToggle();
    }
    function addNode(parent,parents){
      if(!editing)return;
      const patch=parents?{parents}:undefined;
      const added=run(()=>model.add(scope,parent||null,patch));
      if(added){selected=added.id;dirtyPanel=true;renameNext=true;schedule();}
    }
    function addSibling(id){
      const n=getNode(id);
      if(n)addNode(n.parents[0],n.parents);
    }
    function focusCanvas(){
      (canvas.querySelector('.sc-selected .sc-choice')||canvas.querySelector('.sc-viewport'))?.focus({preventScroll:true});
    }
    function closeInspector(){
      clearTimeout(selectTimer);selected=null;handle?.select(null);drawInspector();
    }
    function select(id,rename=false,pointer=false){
      clearTimeout(selectTimer);if(disposed)return;
      // Keep a pointer target stationary until a possible second click has landed.
      if(pointer && inspector.hidden && id && !rename){selected=id;selectTimer=setTimeout(drawInspector,340);return;}
      if(selected!==id||rename||inspector.hidden){
        selected=id;drawInspector();
      }
      handle?.select(id);
      if(rename)focusTitle();
    }
    function focusTitle(){const field=inspector.querySelector('[name="node-title"]');field?.focus({preventScroll:true});field?.select();}
    function activate(id){
      if(editing){select(id,true);return;}
      openLinked(id);
    }
    function openLinked(id){
      const n=getNode(id);if(!n)return;
      if(scope==='overview'&&n.route){
        const linked=n.stageId&&model.graph(n.route).nodes.some(item=>item.id===n.stageId);
        openRoute(n.route,linked?n.stageId:null);
      }else if(scope!=='overview'){openSheet(id);}
      else select(id);
    }
    function rebuildCanvas(keep=true){
      const camera=keep?handle?.getCamera():null;
      const refocus=canvas.contains(document.activeElement);
      handle?.destroy();
      handle=window.SOPStudioCanvas.mount(canvas,{
        graph:data,people:model.people(),editing,selectedId:selected,
        onSelect:(id,pointer)=>select(id,false,pointer),onActivate:activate,onRename:id=>select(id,true),
        onMove:(id,x,y)=>update(id,{x,y}),onAdd:addNode,onAddSibling:addSibling,
        onResize:(id,width,height)=>{
          update(id,{width,height});
          if(selected===id)schedule(true);
        }
      });
      if(camera)handle.setCamera(camera);
      if(refocus)focusCanvas();
    }
    function changeSelectionAfterEdit(){
      if(!selected) return;
      if(!getNode(selected)){selected=null;dirtyPanel=true;}
    }
    function schedule(reloadPanel=false){
      dirtyPanel||=reloadPanel;
      if(scheduled||disposed)return;
      scheduled=true;
      queueMicrotask(()=>{
        if(disposed)return;
        scheduled=false;data=model.graph(scope);changeSelectionAfterEdit();toolbar();
        if(dirtyPanel){dirtyPanel=false;drawInspector();}
        rebuildCanvas();
        if(renameNext){renameNext=false;handle.focus(selected);focusTitle();}
      });
    }
    function showConnections(n){
      const block=el('details','st-parents'),summary=el('summary'),caption=el('span','','上游节点');
      const count=el('span','st-parent-count',n.parents.length+' 个');
      summary.append(caption,count);block.append(summary);
      const checked=new Set(n.parents),desc=new Set([n.id]);
      for(let before=-1;before!==desc.size;){
        before=desc.size;
        data.nodes.forEach(item=>{if(item.parents.some(id=>desc.has(id)))desc.add(item.id);});
      }
      const choices=el('div','st-parent-options');
      const options=data.nodes.filter(item=>!desc.has(item.id));
      if(!options.length)choices.append(el('p','st-muted','这是这条路线的起点。'));
      options.forEach(item=>{
        const label=el('label'),c=el('input');c.type='checkbox';c.checked=checked.has(item.id);
        c.addEventListener('change',()=>{
          const latest=model.graph(scope).nodes.find(row=>row.id===n.id);
          if(!latest)return;
          const parents=c.checked?[...new Set([...latest.parents,item.id])]:latest.parents.filter(id=>id!==item.id);
          if(update(n.id,{parents,edgeLabel:null}))count.textContent=parents.length+' 个';else c.checked=!c.checked;
        });
        label.append(c,document.createTextNode(item.title));choices.append(label);
      });
      block.append(choices);return block;
    }
    function removeNode(id){
      const n=getNode(id);
      if(!editing||!n)return;
      try{
        model.remove(scope,n.id);
        selected=n.parents[0]||null;
        schedule(true);
        notify('已删除节点，可撤销。');
      }catch(e){notify(e.message);}
    }
    function sizeControls(n){
      const limits=window.SOPStudioCanvas.nodeSize;
      const section=el('fieldset','st-node-size'),legend=el('legend','st-label','节点尺寸');
      const fields=el('div','st-size-row'),inputs={};
      const reset=button('恢复默认尺寸',null,()=>{
        if(update(n.id,{width:null,height:null}))schedule(true);
      },'st-size-reset');
      for(const [key,label,min,max] of [
        ['width','宽',limits.minWidth,limits.maxWidth],
        ['height','高',limits.minHeight,limits.maxHeight]
      ]){
        const wrap=el('label','st-size-input'),input=el('input');
        input.type='number';input.min=min;input.max=max;input.step=1;input.inputMode='numeric';
        input.value=n[key]??limits[key];input.name='node-'+key;input.setAttribute('aria-label',label+'度（像素）');
        input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();input.blur();}});
        input.addEventListener('change',()=>{
          const latest=model.graph(scope).nodes.find(node=>node.id===n.id);
          if(!latest)return;
          if(!input.validity.valid||!Number.isFinite(input.valueAsNumber)){
            notify('节点'+label+'度可设为 '+min+' 至 '+max+' 像素。');input.value=latest[key]??limits[key];return;
          }
          const size=input.valueAsNumber;
          if(size===(latest[key]??limits[key]))return;
          const saved=update(n.id,{[key]:size===limits[key]?null:size});
          if(!saved){input.value=latest[key]??limits[key];return;}
          updateReset();
        });
        inputs[key]=input;wrap.append(el('span','',label),input);fields.append(wrap);
      }
      function updateReset(){
        reset.disabled=Number(inputs.width.value)===limits.width && Number(inputs.height.value)===limits.height;
      }
      updateReset();fields.append(reset);section.append(legend,fields);return section;
    }
    function drawInspector(){
      savePending?.();savePending=null;
      cleanPicker?.();cleanPicker=null;inspector.replaceChildren();
      const opening=inspector.hidden;
      const n=getNode(selected);inspector.hidden=!n;panes.classList.toggle('st-has-panel',!!n);
      if(!n)return;
      if(opening){
        // The property panel changes the available canvas space, especially on a phone.
        requestAnimationFrame(()=>requestAnimationFrame(()=>{
          if(disposed||selected!==n.id||inspector.hidden)return;
          const card=canvas.querySelector('.sc-selected .sc-choice');
          if(!card)return;
          const box=card.getBoundingClientRect(),view=canvas.getBoundingClientRect();
          if(box.left<view.left+5||box.right>view.right-10||box.top<view.top+5||box.bottom>view.bottom-20){
            handle?.focus(n.id);
          }
        }));
      }
      const head=el('div','st-inspector-head'),lab=el('strong','',editing?'编辑节点':'节点详情');
      head.append(lab,button('关闭节点面板','close',closeInspector,'st-icon-btn',true));inspector.append(head);
      const content=el('div','st-inspector-body');inspector.append(content);
      const mentions=window.SOPStudioPeople.mentions();
      if(!editing){
        content.append(el('h2','st-node-heading',n.title));
        if(n.details){
          const note=el('p','st-details');mentions.paint(note,n.details);content.append(note);
        }
        const names=model.people().filter(p=>n.ownerIds.includes(p.id));
        if(names.length){
          const f=el('section','st-read-field');f.append(el('h3','','对接人'));
          const chips=el('div','st-read-chips');
          for(const person of names){
            const chip=model.applyPersonColor(el('span','st-owner-chip'),person);
            chip.append(window.SOPStudioPeople.avatar(person,'sp-chip-avatar'),document.createTextNode('@'+person.name));
            chips.append(chip);
          }
          f.append(chips);content.append(f);
        }
        if(scope==='overview'&&n.route)content.append(button('进入'+scopes[n.route]+'流程','arrow',()=>activate(n.id),'st-primary'));
        if(scope!=='overview')content.append(button('打开工作单','sheet',()=>openSheet(n.id),'st-primary'));
        content.append(button('编辑此节点','edit',()=>{toggleEdit();focusTitle();},'st-light'));
        return;
      }
      function field(labelText,tag,key,value){
        const label=el('label','st-field'),field=el(tag,'st-input');field.name='node-'+key;field.value=value;field.maxLength=key==='title'?160:4000;
        let timer=0;
        const commit=(finish=true)=>{
          clearTimeout(timer);if(savePending===flush)savePending=null;
          const before=model.graph(scope).nodes.find(v=>v.id===n.id);
          if(!before||field.value===before[key])return;
          if(key==='title'&&!field.value.trim()){
            if(finish){field.value=before.title;notify('节点名称不能为空。');}
            return;
          }
          const text=field.value.trim();
          if(text===before[key])return;
          const result=update(n.id,{[key]:text});
          if(finish||!result)field.value=result?result[key]:before[key];
        };
        const flush=()=>commit(true);
        field.addEventListener('change',flush);
        field.addEventListener('keydown',e=>{
          if(!e.isComposing&&e.keyCode!==229&&e.key==='Enter'&&(key==='title'||e.ctrlKey||e.metaKey)){e.preventDefault();focusCanvas();}
        });
        field.addEventListener('input',event=>{
          clearTimeout(timer);
          if(event.isComposing)return;
          if(key==='details'&&event.data==='@'){
            const end=field.selectionStart;
            if(end>0&&field.value[end-1]==='@')field.setRangeText('',end-1,end,'end');
            flush();content.querySelector('.sp-pick-input')?.focus();return;
          }
          savePending=flush;timer=setTimeout(()=>commit(false),650);
        });
        label.append(el('span','st-label',labelText),field);content.append(label);return field;
      }
      field('节点名称','input','title',n.title);
      const team=el('section','st-assign');team.append(el('h3','st-label','@ 工作人员'));
      const picker=el('div');team.append(picker);content.append(team);
      cleanPicker=window.SOPStudioPeople.picker(picker,{value:n.ownerIds,onChange:ids=>{if(!update(n.id,{ownerIds:ids}))schedule(true);}});
      const notes=field('节点说明','textarea','details',n.details);notes.rows=3;notes.placeholder='写下交付要求，输入 @ 可选人';
      const mentioned=el('div','st-note-people');mentioned.setAttribute('aria-label','说明中提到的人员');
      function notePeople(){
        mentioned.replaceChildren();
        const people=new Map(mentions.find(notes.value).map(hit=>[hit.person.id,hit.person]));
        mentioned.hidden=!people.size;
        for(const person of people.values()){
          const chip=el('span','sp-mention');
          chip.append(window.SOPStudioPeople.avatar(person,'sp-inline-avatar'),document.createTextNode(person.name));mentioned.append(chip);
        }
      }
      notes.addEventListener('input',notePeople);notePeople();content.append(mentioned);
      content.append(sizeControls(n),showConnections(n));
      const actions=el('div','st-node-actions');
      actions.append(button('添加下级','add',()=>addNode(n.id),'st-light'),button('删除节点','trash',()=>removeNode(n.id),'st-danger'));
      content.append(actions);
      if(scope!=='overview'||n.route){
        const label=scope==='overview'?'进入'+scopes[n.route]+'流程':'打开工作单';
        content.append(button(label,scope==='overview'?'arrow':'sheet',()=>openLinked(n.id),'st-light'));
      }
    }
    function modeChanged(){
      toolbar();drawInspector();rebuildCanvas();
      if(editing&&!data.nodes.length)notify('点击「添加节点」建立第一个节点。');
    }
    function onChange(event){
      const {scope:affected,type}=event.detail;
      if(affected==='people'||affected==='all'||affected===scope||affected==='overview'||scope==='overview'){
        schedule(['undo','redo','external'].includes(type)||(!editing&&!!selected));
      }else {toolbar();}
    }
    window.addEventListener('sop-studio-change',onChange,opts);
    window.addEventListener('pagehide',()=>savePending?.(),opts);
    document.addEventListener('keydown',e=>{
      if(e.altKey||!window.SOPStudioCanvas.canUseShortcuts(e))return;
      if(e.target!==document.body && !panel.contains(e.target))return;
      if(!e.ctrlKey&&!e.metaKey&&e.key==='Escape'){
        if(selected){e.preventDefault();closeInspector();focusCanvas();}
        else if(wide){e.preventDefault();setWide(false);}
        return;
      }
      if(!editing || !(e.target===document.body || e.target.matches('.sc-choice,.sc-viewport')))return;
      if(e.ctrlKey||e.metaKey){
        const key=e.key.toLowerCase();
        if(key==='z'||(e.ctrlKey&&!e.shiftKey&&key==='y')){
          e.preventDefault();run(()=>e.shiftKey||key==='y'?model.redo():model.undo());
        }
      }else if(!e.shiftKey&&selected&&['Delete','Backspace'].includes(e.key)){
        e.preventDefault();if(!e.repeat)removeNode(selected);
      }
    },opts);
    active={modeChanged};setWide(wide,false);toolbar();drawInspector();rebuildCanvas(false);
    if(selected)handle.focus(selected);
    if(model.status().error)notify(model.status().error);
    return ()=>{disposed=true;clearTimeout(selectTimer);savePending?.();savePending=null;document.body.classList.remove('st-focus');abort.abort();cleanPicker?.();handle?.destroy();panel.remove();active=null;syncToggle();};
  }
  function search(open){
    const modal=el('dialog','st-search-modal');modal.setAttribute('aria-label','搜索节点或人名');
    const head=el('div','st-search-head'),input=el('input');input.type='search';input.placeholder='搜索节点、人名、职位或职责';input.setAttribute('aria-label',input.placeholder);
    const previous=document.activeElement;
    function close(){modal.close();modal.remove();if(previous?.isConnected)previous.focus({preventScroll:true});}
    head.append(icon('search'),input,button('关闭搜索','close',close,'st-icon-btn',true));
    const list=el('div','st-search-list'),people=model.people();
    const originals=new Map([...window.SOP_BRANCHES,...window.SOP_HOST_BRANCHES,...window.SOP_INTERVIEW_BRANCHES].flatMap(b=>b.stages.map(s=>[s.id,s])));
    const records=Object.entries(scopes).flatMap(([scope,label])=>model.graph(scope).nodes.map(n=>{
      const peopleText=n.ownerIds.map(id=>people.find(p=>p.id===id)).filter(Boolean).map(p=>[p.name,p.displayName,p.jobTitle,p.role].filter(Boolean).join(' ')).join(' ');
      const original=originals.get(n.stageId);
      return {scope,label,n,text:[n.title,n.details,label,peopleText,...(original?.tasks||[]),...(original?.contacts||[]).map(pair=>pair[0])].join(' ').toLowerCase()};
    }));
    function render(){
      const qs=input.value.trim().toLowerCase().replace(/^@/,'').split(/\s+/).filter(Boolean);
      list.replaceChildren();const matches=records.filter(r=>qs.every(q=>r.text.includes(q)));
      if(qs.length){
        for(const person of window.SOPStudioPeople.matches(people,input.value)){
          const row=button(person.name,null,()=>{close();open('people',person.id);},'st-search-row');
          row.prepend(window.SOPStudioPeople.avatar(person,'team-avatar'));
          row.append(el('small','','个人分工导览'));row.setAttribute('aria-label',person.name+' 的个人分工导览');
          list.append(row);
        }
      }
      for(const {n,scope,label} of matches){
        const b=button(n.title,'map',()=>{close();open(scope,n.id);},'st-search-row');
        b.append(el('small','',label));list.append(b);
      }
      if(!list.childElementCount)list.append(el('p','st-empty','没有匹配的节点或分工。'));
    }
    input.addEventListener('input',render);
    modal.addEventListener('keydown',e=>{
      if(e.isComposing)return;
      const rows=[...list.querySelectorAll('button')],i=rows.indexOf(document.activeElement);
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();rows[(i+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length]?.focus();}
      else if(e.key==='Enter'&&document.activeElement===input){e.preventDefault();rows[0]?.click();}
    });
    modal.addEventListener('cancel',e=>{e.preventDefault();close();});
    modal.append(head,list);document.body.append(modal);render();modal.showModal();input.focus();
  }
  window.addEventListener('sop-studio-change',event=>{
    if(['people','all'].includes(event.detail?.scope))avatars();
  });
  avatars();
  window.SOPStudio={mount,toggleEdit,search};
})();
