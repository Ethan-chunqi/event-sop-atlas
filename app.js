(() => {
  'use strict';
  const sideBranches=window.SOP_BRANCHES.map(b=>({...b,scopeLabel:'自办边会'}));
  const hostBranches=window.SOP_HOST_BRANCHES.map(b=>({...b,scopeLabel:'主办方活动'}));
  const interviewBranches=window.SOP_INTERVIEW_BRANCHES.map(b=>({...b,scopeLabel:'国外新闻采访'}));
  const allBranches=[...sideBranches,...hostBranches,...interviewBranches];
  const model=window.SOPStudioModel;
  const scopeTitles=model.routeTitles;
  const mainEvents=['side','booth','sponsor'];
  const eventNavTitles={booth:'赞助参会 · 有展位',sponsor:'赞助参会 · 无展位'};
  const eventIcons={side:'plan',booth:'material',sponsor:'sponsor'};
  const eventDescriptions={
    side:'拟定活动方案，落实场地、赞助、嘉宾和现场执行。',
    booth:'确认赞助权益，安排展台设计、互动、搭建与验收。',
    sponsor:'确认赞助权益与入场名额，跟进品牌露出和履约交付。'
  };
  let page='events',personId=null,lastPersonId=null;
  try{lastPersonId=sessionStorage.getItem('event-sop-atlas.last-person');}catch{}
  let scope=null, branches=[], focusStageId=null;
  const panels = window.SOPPanels;
  const $ = id => document.getElementById(id);
  const map = $('mapView');
  const icons = {
    all:'<rect x="2.5" y="9" width="6" height="6" rx="1.5"/><rect x="16" y="3" width="5.5" height="5" rx="1"/><rect x="16" y="16" width="5.5" height="5" rx="1"/><path d="M8.5 12h2.2a2 2 0 0 0 2-2V7.5a2 2 0 0 1 2-2H16m-5.3 6.5a2 2 0 0 1 2 2v2.5a2 2 0 0 0 2 2H16"/>',
    plan:'<path d="M4 21V4m0 1c4-4 9 4 15 0v10c-6 4-11-4-15 0"/>',
    sponsor:'<path d="m2 9 4-4 4 1m12 3-4-4-4 1-5 4c-1.6 1.6.5 3.7 2.2 2.3l2.4-1.9 5 4.5m-17-5 3.7 5.7m13.5-1.3 2.8-4.2m-3 5.2-1.8 2.1-4.3-3.8m3.8 4.1-2 1.7-3.6-3m2.9 3.6-2 .9-4.8-4.1"/>',
    material:'<path d="m3.5 7.4 8.5-4.6 8.5 4.6v9.4L12 21.3l-8.5-4.5zm0 0 8.5 4.7 8.5-4.7M12 12.1v9.2M7.5 5.3l8.8 4.8"/>',
  };
  const stageIds=new Set();
  const originals=new Map(allBranches.flatMap(b=>b.stages.map(s=>[s.id,{s,b}])));
  let disposeView=null;
  const sym=id=>'<svg class="map-svg" viewBox="0 0 24 24" aria-hidden="true">'+icons[id]+'</svg>';
  function el(tag,cls,txt){
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(txt!==undefined)n.textContent=txt;
    return n;
  }
  function btn(cls,label,click){
    const b=el('button',cls,label);b.type='button';b.addEventListener('click',click);return b;
  }
  function setDrawer(open){document.body.classList.toggle('sidebar-open',open);$('mobileNavButton').setAttribute('aria-expanded',String(open))}
  function projectedBranches(key) {
    const people=new Map(model.people().map(p=>[p.id,p]));
    const nodes=model.graph(key).nodes, successors=new Map(nodes.map(n=>[n.id,[]]));
    nodes.forEach(n=>n.parents.forEach(id=>successors.get(id)?.push(n.id)));
    const base=key==='side'?sideBranches:key==='interview'?interviewBranches:hostBranches;
    const custom={id:'custom',title:'新增事项',scopeLabel:scopeTitles[key]};
    const groups=new Map([...base,custom].map(b=>[b.id,{...b,stages:[]}]));
    nodes.forEach(n=>{
      const orig=originals.get(n.stageId), stage=orig?.s, used=new Set();
      const contacts=[];
      for(const [duty,names,mode] of stage?.contacts||[]){
        const expected=new Set([names].flat().map(model.templatePersonId));
        const assigned=n.ownerIds.filter(id=>people.has(id)&&expected.has(people.get(id).directoryId||id));
        if(assigned.length){
          assigned.forEach(id=>used.add(id));
          contacts.push([duty,assigned.map(id=>people.get(id).name),mode]);
        }
      }
      n.ownerIds.forEach(id=>{
        if(people.has(id)&&!used.has(id))contacts.push(['节点负责人',people.get(id).name]);
      });
      const baseline=stage?'负责岗位：'+stage.owner+'\n交付物：'+stage.output:'';
      const projected={
        id:n.id,title:n.title,owner:stage?.owner||'执行对接',output:stage?.output||'',
        details:n.details!==baseline?n.details:'',contacts,supplyItems:stage?.supplyItems,
        tasks:stage?.tasks||['完成「'+n.title+'」'],optional:stage?.optional===true,foldChildren:stage?.foldChildren===true,
        needs:n.parents,next:successors.get(n.id),
        optionalParents:(n.optionalParents??stage?.optionalParents??[]).filter(id=>successors.has(id))
      };
      groups.get(orig?.b.id||custom.id).stages.push(projected);
    });
    return [...groups.values()].filter(b=>b.stages.length);
  }
  function applyScope(key){
    scope=key;
    branches=Object.hasOwn(scopeTitles,key)?projectedBranches(key):[];
    stageIds.clear();
    for(const branch of branches)for(const stage of branch.stages)stageIds.add(stage.id);
    panels.setScope({branches,contextLabel:scopeTitles[key]||''});
  }
  function navigate(key,id=null){
    const hash='#'+key+(id?'/'+encodeURIComponent(id):'');
    if(location.hash!==hash)history.pushState(null,'',location.pathname+location.search+hash);
    fromAddress();
  }
  function pickPerson(wanted){
    const people=model.people();
    personId=window.SOPStudioPeople.resolvePerson(people,wanted)?.id??people.find(p=>p.id===lastPersonId)?.id??people[0]?.id??null;
    lastPersonId=personId;
    try{
      if(personId)sessionStorage.setItem('event-sop-atlas.last-person',personId);
      else sessionStorage.removeItem('event-sop-atlas.last-person');
    }catch{}
    const hash='#people'+(personId?'/'+encodeURIComponent(personId):'');
    if(location.hash!==hash)history.replaceState(null,'',location.pathname+location.search+hash);
  }
  function openPersonalTask(key,id){
    navigate(key,id);
    if($('editMapButton').getAttribute('aria-pressed')!=='true')window.SOPStudio.toggleEdit();
  }
  function inspectPersonalTask(key,id){
    navigate(key,id);
    if(scope&&stageIds.has(id))panels.openStage(id);
  }
  function locateStage(branchId,id){
    if(scope&&stageIds.has(id))navigate(scope,id);
  }
  function countStage(s){return s.tasks.reduce((n,_,i)=>n+Number(panels.isDone(s.id,i)),0)}
  function requiredProgress(stages){
    let done=0,total=0;
    for(const stage of stages){
      if(stage.optional)continue;
      done+=countStage(stage);
      total+=stage.tasks.length;
    }
    return {done,total};
  }
  function nav(){
    const root=$('branchNav');root.replaceChildren();
    $('branchLabel').textContent=page==='people'?'选择人员':'流程导航';
    if(page==='people'){
      const select=$('personalSelect');select.replaceChildren();
      for(const person of model.people()){
        const b=btn('dispatch-person',undefined,()=>navigate('people',person.id));
        const avatar=window.SOPStudioPeople.avatar(person,'dispatch-avatar');
        b.append(avatar,el('span','branch-name',person.name));
        if(person.id===personId){b.classList.add('is-active');b.setAttribute('aria-current','page');}
        root.append(b);
        const option=el('option',null,person.name);option.value=person.id;select.append(option);
      }
      select.value=personId||'';select.disabled=!personId;
      return;
    }
    function add(icon,title,active,run){
      const button=btn('',undefined,run);
      const symbol=el('span','side-symbol');
      symbol.innerHTML=sym(icon);
      button.append(symbol,el('span','branch-name',title));
      if(active){button.classList.add('is-active');button.setAttribute('aria-current','page');}
      root.append(button);
    }
    add('all','事件流程',page==='events',()=>navigate('events'));
    if(page==='events'){
      for(const key of mainEvents)add(eventIcons[key],eventNavTitles[key]||scopeTitles[key],false,()=>navigate(key));
    }else{
      add('all','本路线脑图',true,()=>navigate(scope));
    }
  }
  function sync(){
    // A saved action can belong to multiple host scenarios. Count it once on the overview.
    const hasRoute=Object.hasOwn(scopeTitles,scope);
    const allStages=hasRoute?[]:Object.keys(scopeTitles).flatMap(key=>projectedBranches(key).flatMap(b=>b.stages));
    const range=hasRoute?branches.flatMap(b=>b.stages):[...new Map(allStages.map(s=>[s.id,s])).values()];
    const {done,total}=requiredProgress(range);
    const pct=total?Math.round(100*done/total):0;
    $('progressCaption').textContent=hasRoute?'本路线进度':'执行本记录';
    $('progressFill').parentElement.hidden=!hasRoute;
    $('progressFill').style.width=pct+'%';
    $('progressText').textContent=hasRoute?done+' / '+total+' · '+pct+'%':'已勾选 '+done+' 项';
    $('projectName').textContent=panels.projectName();
  }
  function drawEventHome(){
    const home=el('section','dispatch-home'),cards=el('div','dispatch-cards');
    home.setAttribute('aria-label','主要事件流程');
    const previewStarts={side:'plan-3',booth:'host-booth-1',sponsor:'host-sponsor-3'};
    for(const key of mainEvents){
      const nodes=model.graph(key).nodes;
      const link=el('a','dispatch-card');link.href='#'+key;link.dataset.event=key;
      const top=el('div','dispatch-card-top'),symbol=el('span','dispatch-symbol');symbol.innerHTML=sym(eventIcons[key]);
      top.append(symbol,el('span','dispatch-count',nodes.length+' 个工作节点'));
      const title=el('h2',null,scopeTitles[key]),description=el('p',null,eventDescriptions[key]);
      link.setAttribute('aria-label',scopeTitles[key]);link.append(top,title,description);
      const origin=nodes.find(n=>n.id===previewStarts[key]);
      const downstream=origin?nodes.filter(n=>n.parents.includes(origin.id)).slice(0,2):[];
      if(downstream.length){
        const sketch=el('div','dispatch-sketch'),next=el('div','dispatch-children');
        sketch.setAttribute('aria-hidden','true');
        next.append(...downstream.map(n=>el('span',null,n.title)));
        sketch.append(el('span','dispatch-origin',origin.title),next);link.append(sketch);
      }
      const open=el('span','dispatch-open','打开脑图');open.append(el('span',null,'→'));link.append(open);cards.append(link);
    }
    home.append(cards);map.append(home);
  }
  function draw(){
    disposeView?.();disposeView=null;
    const isMap=page==='map',isPersonal=page==='people',isHome=page==='events';
    $('modeEvents').setAttribute('aria-current',isPersonal?'false':'page');
    $('modePeople').setAttribute('aria-current',isPersonal?'page':'false');
    $('backToRoutes').hidden=!isMap;
    $('backToRoutes').parentElement.classList.toggle('has-back-link',isMap);
    $('editMapButton').hidden=!isMap;
    $('mobilePersonPicker').hidden=!isPersonal||!personId;
    map.dataset.screen=page;
    map.setAttribute('aria-label',isHome?'按事件选择流程':isPersonal?'个人分配导览':'活动执行脑图');
    $('mainTitle').textContent=isHome?'事件流程':isPersonal?'个人分配':scope==='overview'?'活动总图':scopeTitles[scope];
    $('mainSubtitle').textContent=isHome?'选择本次活动的参与方式，打开对应的活动脑图。':isPersonal?'按事件查看人员分工，打开任务可回到原节点。':'逐层展开筹备事项，选中节点可查看分工与工作单。';
    nav();map.replaceChildren();
    if(isHome)drawEventHome();
    else if(isPersonal)disposeView=window.SOPPersonal.mount(map,{personId,openTask:openPersonalTask,inspectTask:inspectPersonalTask});
    else disposeView=window.SOPStudio.mount(map,{
      scope,focusId:focusStageId,openRoute:navigate,openSheet:id=>panels.openStage(id)
    });
  }
  $('backToRoutes').addEventListener('click',()=>navigate('events'));
  $('personalSelect').addEventListener('change',event=>navigate('people',event.target.value));
  document.querySelector('.skip-main').addEventListener('click',event=>{event.preventDefault();$('mainTitle').focus();});
  $('contactsButton').addEventListener('click',()=>window.SOPStudioPeople.directory());
  function searchStudio(){window.SOPStudio.search(navigate)}
  $('searchButton').addEventListener('click',searchStudio);
  $('editMapButton').addEventListener('click',()=>window.SOPStudio.toggleEdit());
  $('projectButton').addEventListener('click',()=>{setDrawer(false);panels.projects()});
  $('newProjectButton').addEventListener('click',()=>panels.newProject());
  $('mobileNavButton').addEventListener('click',()=>setDrawer(!document.body.classList.contains('sidebar-open')));
  $('sidebarScrim').addEventListener('click',()=>setDrawer(false));
  document.addEventListener('keydown',e=>{if(e.key==='Escape')setDrawer(false);if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();searchStudio()}});
  panels.init({branches:allBranches,onChange:sync,openBranch:locateStage});
  function fromAddress(){
    const [route,rawId]=location.hash.slice(1).split('/');
    let nodeId=rawId;try{if(rawId)nodeId=decodeURIComponent(rawId);}catch{}
    const isMap=route==='overview'||Object.hasOwn(scopeTitles,route);
    page=isMap?'map':route==='people'?'people':'events';
    if(page==='events'&&route&&route!=='events')history.replaceState(null,'',location.pathname+location.search+'#events');
    applyScope(isMap?route:null);
    if(page==='people')pickPerson(nodeId);
    focusStageId=isMap&&nodeId&&model.graph(route).nodes.some(n=>n.id===nodeId)?nodeId:null;
    setDrawer(false);
    draw();sync();
  }
  window.addEventListener('sop-studio-change',()=>{
    applyScope(scope);
    if(page==='people'){
      const previous=personId;pickPerson(personId);
      if(previous!==personId)draw();else nav();
      sync();return;
    }
    if(page==='events')draw();else nav();
    sync();
  });
  window.addEventListener('hashchange',fromAddress);
  fromAddress();
})();
