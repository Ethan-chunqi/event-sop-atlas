(() => {
  'use strict';
  const sideBranches=window.SOP_BRANCHES.map(b=>({...b,scopeLabel:'自办边会'}));
  const hostBranches=window.SOP_HOST_BRANCHES.map(b=>({...b,scopeLabel:'主办方活动'}));
  const allBranches=[...sideBranches,...hostBranches];
  const paths=window.SOP_HOST_PATHS;
  const scopeTitles={side:'自办边会',attend:'主办方活动 · 仅参会',sponsor:'主办方活动 · 赞助无展台',booth:'主办方活动 · 赞助有展台'};
  const scopeThemes={'host-plan':'plan','host-attend':'guest','host-sponsor':'sponsor','host-booth':'material','host-run':'onsite'};
  let scope=null, branches=[], focusStageId=null;
  const panels = window.SOPPanels;
  const $ = id => document.getElementById(id);
  const map = $('mapView'), list = $('listView');
  const icons = {
    all:'<rect x="2.5" y="9" width="6" height="6" rx="1.5"/><rect x="16" y="3" width="5.5" height="5" rx="1"/><rect x="16" y="16" width="5.5" height="5" rx="1"/><path d="M8.5 12h2.2a2 2 0 0 0 2-2V7.5a2 2 0 0 1 2-2H16m-5.3 6.5a2 2 0 0 1 2 2v2.5a2 2 0 0 0 2 2H16"/>',
    plan:'<path d="M4 21V4m0 1c4-4 9 4 15 0v10c-6 4-11-4-15 0"/>',
    sponsor:'<path d="m2 9 4-4 4 1m12 3-4-4-4 1-5 4c-1.6 1.6.5 3.7 2.2 2.3l2.4-1.9 5 4.5m-17-5 3.7 5.7m13.5-1.3 2.8-4.2m-3 5.2-1.8 2.1-4.3-3.8m3.8 4.1-2 1.7-3.6-3m2.9 3.6-2 .9-4.8-4.1"/>',
    venue:'<path d="m2 9 10-6 10 6M4 10v10m16-10v10M2 21h20M8 12v6m4-6v6m4-6v6"/>',
    guest:'<circle cx="9" cy="8" r="3.3"/><path d="M2.8 20v-2c0-3 2.5-5 6.2-5s6.2 2 6.2 5v2M16 5.2a3.2 3.2 0 0 1 0 6m.5 2.7c2.7.4 4.4 2.1 4.4 4.6V20"/>',
    material:'<path d="m3.5 7.4 8.5-4.6 8.5 4.6v9.4L12 21.3l-8.5-4.5zm0 0 8.5 4.7 8.5-4.7M12 12.1v9.2M7.5 5.3l8.8 4.8"/>',
    comms:'<path d="m3 10 12-3 4-3v16l-4-3-12-3zm3.5 5.3 1.1 5h3l-1-4M22 9v6"/>',
    onsite:'<rect x="4.5" y="5" width="15" height="16" rx="2"/><rect x="8.5" y="2.5" width="7" height="5" rx="1.5"/><path d="m8.3 14 2.5 2.5 4.9-5.3"/>',
    close:'<path d="M4 3v17h17M8 16v-4m5 4V9m5 7V6"/>',
    flow:'<circle cx="5" cy="6" r="2"/><circle cx="19" cy="18" r="2"/><path d="M7 6h8a3 3 0 0 1 0 6H9a3 3 0 0 0 0 6h8"/>',
    minus:'<path d="M5 12h14"/>',plus:'<path d="M5 12h14m-7-7v14"/>',
    fit:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
    check:'<path d="m5 12 4.5 4.5L19 7"/>'
  };
  const palette = {
    all:['#175e51','#e1f0e8','#8dbba9'],plan:['#217366','#e0f2e9','#91c9b4'],
    sponsor:['#995637','#f9eade','#dfb396'],venue:['#4369a0','#e8effb','#abc1e3'],
    guest:['#755393','#f1e9f8','#cbb3dc'],material:['#916619','#fbf1d5','#dfc58c'],
    comms:['#34758c','#e1f2f7','#99c9d6'],onsite:['#a0515b','#f8e8eb','#d8a7b0'],
    close:['#587744','#edf3e2','#b6cda0']
  };
  const meta = new Map();
  allBranches.forEach(b=>b.stages.forEach((s,i)=>meta.set(s.id,{s,b,i})));
  let view='map', activeBranch=null, routes=false, atlas=false, pendingOnly=false;
  let resizeObserver=null;
  let disposeProgressMap=null;
  let phaseOverview=false;
  const sym=id=>'<svg class="map-svg" viewBox="0 0 24 24" aria-hidden="true">'+(icons[scopeThemes[id]||id]||icons.all)+'</svg>';
  const colors=id=>{const [ink,tint,line]=palette[scopeThemes[id]||id]||palette.all;return '--ink:'+ink+';--tint:'+tint+';--line:'+line};
  const number=n=>String(n).padStart(2,'0');
  const branchById=id=>branches.find(b=>b.id===id);
  function el(tag,cls,txt){
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(txt!==undefined)n.textContent=txt;
    return n;
  }
  function btn(cls,label,click){
    const b=el('button',cls,label);b.type='button';b.addEventListener('click',click);return b;
  }
  function actionIcon(cls,icon,label,click){
    const b=btn(cls,undefined,click);b.innerHTML=sym(icon);b.setAttribute('aria-label',label);b.title=label;return b;
  }
  function themed(n,id){n.style.cssText+=';'+colors(id);return n}
  function setDrawer(open){document.body.classList.toggle('sidebar-open',open);$('mobileNavButton').setAttribute('aria-expanded',String(open))}
  function openBranch(id,stageId=null){focusStageId=stageId;activeBranch=id;routes=false;atlas=false;phaseOverview=false;setDrawer(false);draw()}
  function overview(){focusStageId=null;activeBranch=null;routes=false;atlas=false;phaseOverview=false;setDrawer(false);draw()}
  function applyScope(key){
    scope=Object.hasOwn(scopeTitles,key)?key:null;
    if(scope==='side')branches=sideBranches;
    else if(scope){
      const included=new Set(paths[scope]);
      branches=hostBranches.map(b=>({...b,stages:b.stages.filter(s=>included.has(s.id)).map(s=>({
        ...s,needs:s.needs.filter(id=>included.has(id)),next:s.next.filter(id=>included.has(id))
      }))})).filter(b=>b.stages.length);
    }else branches=[];
    panels.setScope({branches:scope?branches:allBranches,contextLabel:scopeTitles[scope]||''});
  }
  function chooseScope(key,stageId=null){
    applyScope(key);
    const hash=scope?'#'+scope:'';
    if(location.hash!==hash)history.pushState(null,'',location.pathname+location.search+hash);
    view='map';activeBranch=stageId?meta.get(stageId)?.b.id||null:null;
    focusStageId=stageId;routes=false;atlas=false;phaseOverview=false;setDrawer(false);draw();sync();
  }
  function locateStage(branchId,id){
    const possible=meta.get(id)?.b.scopeLabel==='自办边会'?['side']:Object.keys(paths).filter(k=>paths[k].includes(id));
    if(!possible.length)return;
    const key=possible.includes(scope)?scope:possible[0];
    chooseScope(key,id);
  }
  function countStage(s){return s.tasks.reduce((n,_,i)=>n+Number(panels.isDone(s.id,i)),0)}
  function countBranch(b){return b.stages.reduce((n,s)=>n+countStage(s),0)}
  function nav(){
    const root=$('branchNav');root.replaceChildren();
    function add(id,title,active,fn,count){
      const b=themed(btn(id==='all'?'side-overview':'',undefined,fn),id);
      b.innerHTML='<span class="side-symbol">'+sym(id)+'</span>';
      b.append(el('span','branch-name',title));
      if(count!==undefined)b.append(el('span','nav-total',String(count)));
      if(active){b.classList.add('is-active');b.setAttribute('aria-current','page')}
      root.append(b);
    }
    add('all','活动总图',!scope,()=>chooseScope(null));
    if(!scope){
      root.append(el('p','route-nav-caption','参加主办方活动'));
      add('guest','仅参会',false,()=>chooseScope('attend'));
      add('sponsor','赞助 · 无展台',false,()=>chooseScope('sponsor'));
      add('material','赞助 · 有展台',false,()=>chooseScope('booth'));
      root.append(el('p','route-nav-caption','自己办活动'));
      add('plan','自办边会',false,()=>chooseScope('side'));
      return;
    }
    root.append(el('p','route-nav-caption',scopeTitles[scope]));
    add('all',view==='map'?'本路线脑图':'本路线清单',!activeBranch&&!atlas&&!phaseOverview,overview,branches.reduce((n,b)=>n+b.stages.length,0));
    if(view==='map'&&scope==='side'){
      add('flow','阶段速览',phaseOverview,()=>{activeBranch=null;atlas=false;routes=false;phaseOverview=true;setDrawer(false);draw()},phases.length);
      add('all','分支索引',!activeBranch&&atlas,()=>{activeBranch=null;atlas=true;phaseOverview=false;routes=false;setDrawer(false);draw()},branches.length);
    }
    branches.forEach(b=>add(b.id,b.title,activeBranch===b.id,()=>openBranch(b.id)));
  }
  function sync(){
    const range=scope?branches:allBranches;
    const done=range.reduce((n,b)=>n+countBranch(b),0);
    const total=range.reduce((n,b)=>n+b.stages.reduce((t,stage)=>t+stage.tasks.length,0),0);
    const pct=total?Math.round(100*done/total):0;
    $('progressCaption').textContent=scope?'本路线进度':'执行本记录';
    $('progressFill').parentElement.hidden=!scope;
    $('progressFill').style.width=pct+'%';
    $('progressText').textContent=scope?done+' / '+total+' · '+pct+'%':'已勾选 '+done+' 项';
    $('projectName').textContent=panels.projectName();
    document.querySelectorAll('input[data-stage]').forEach(n=>{n.checked=panels.isDone(n.dataset.stage,Number(n.dataset.index))});
    document.querySelectorAll('[data-progress-stage]').forEach(n=>{
      const s=meta.get(n.dataset.progressStage).s, complete=countStage(s)===s.tasks.length;
      n.classList.toggle('done',complete);n.textContent=complete?'✓':number(meta.get(s.id).i+1);
    });
    document.querySelectorAll('[data-count-stages]').forEach(n=>{
      const stages=n.dataset.countStages.split(',').map(id=>meta.get(id).s);
      n.textContent=stages.reduce((t,s)=>t+countStage(s),0)+' / '+stages.reduce((t,s)=>t+s.tasks.length,0)+' 项';
    });
    if(view==='list'&&pendingOnly)drawList();
  }
  function taskLabel(s,index){
    const label=el('label','task-label'),input=el('input');input.type='checkbox';input.dataset.stage=s.id;input.dataset.index=index;
    input.checked=panels.isDone(s.id,index);
    input.addEventListener('change',()=>panels.toggle(s.id,index));label.append(input,el('span',null,s.tasks[index]));return label;
  }
  const phases = [
    {
      title:'方案定稿', color:'#1c7162', summary:'先写清楚办什么、为谁办、花多少钱，再确认是否启动。',
      lanes:[['立项审批',['plan-1','plan-2','plan-3']]],
      gate:'负责人确认方案和预算后，场地、招商、嘉宾三条线可以同时启动。'
    },
    {
      title:'锁定资源', color:'#447286', summary:'三条线并行。各线拿到确认件后，就能把工作交给下一环。',
      lanes:[['落实场地',['venue-1','venue-2']],['洽谈赞助',['sponsor-1','sponsor-2','sponsor-3']],['邀请嘉宾',['guest-1','guest-2']]],
      gate:'场地订单交报名组，赞助权益和标识交设计与宣发，确认出席名单交接待。'
    },
    {
      title:'分线筹备', color:'#977035', summary:'按各自的上游交付开工，跟进制作、报名和到场安排。',
      lanes:[['场地与物料',['venue-3','material-1','material-2','material-3']],['宣发与报名',['comms-1','comms-2','comms-3']],['嘉宾接待',['guest-3']]],
      gate:'物料到场可布场，核销名单和接待班表交前厅，开门前各岗位联排确认。'
    },
    {
      title:'现场执行', color:'#96606a', summary:'开门前联排并拍点位，开门后核销分流，来宾离场后清点撤场。',
      lanes:[['现场总控',['onsite-1','onsite-2','onsite-3']]],
      gate:'将现场照片、权益凭证、去重到场记录和加单签认移交商务与财务。'
    },
    {
      title:'交付与复盘', color:'#5f7651', summary:'商务验收履约，财务核清收支，再把结论存进下一场可用的底稿。',
      lanes:[['商务交付',['close-1']],['财务结算',['close-2']]], merge:'close-3',
      gate:'归档履约报告、收支差额和改进清单，为未结事项指定跟进人。'
    }
  ];
  function drawSequence(){
    const jump=el('nav','seq-jump'),scroll=el('div','seq-scroll'),sections=[],jumps=[];
    jump.setAttribute('aria-label','按顺序跳转流程阶段');
    scroll.tabIndex=0;scroll.setAttribute('aria-label','从方案定稿开始的完整流程');
    function stageNode(id){
      const {s,b}=meta.get(id);
      const node=themed(btn('seq-node',undefined,()=>panels.openStage(id)),b.id);
      node.append(el('small',null,b.title),el('strong',null,s.title));
      node.title=s.title+' · '+s.output;return node;
    }
    phases.forEach((phase,i)=>{
      const jumpButton=btn('',undefined,()=>{
        const top=sections[i].getBoundingClientRect().top-scroll.getBoundingClientRect().top+scroll.scrollTop;
        scroll.scrollTo({top:Math.max(0,top-8),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
      });
      jumpButton.append(el('em',null,number(i+1)),el('span',null,phase.title));
      jumps.push(jumpButton);jump.append(jumpButton);
      const section=el('section','seq-phase');section.style.setProperty('--phase-color',phase.color);sections.push(section);
      const rail=el('div','seq-rail');rail.setAttribute('aria-hidden','true');rail.append(el('span','seq-num',number(i+1)));
      const content=el('div','seq-content'),heading=el('div','seq-heading');
      const h=el('h2',null,phase.title);h.id='seq-title-'+(i+1);section.setAttribute('aria-labelledby',h.id);
      heading.append(h,el('p',null,phase.summary));content.append(heading);
      const lanes=el('div','seq-lanes');
      phase.lanes.forEach(([label,ids])=>{
        const lane=el('div','seq-lane'),track=el('div','seq-track');
        lane.append(el('span','seq-lane-label',label),track);
        ids.forEach((id,idx)=>{
          if(idx)track.append(el('span','seq-arrow','→'));
          track.append(stageNode(id));
        });
        lanes.append(lane);
      });
      const gate=el('div','seq-gate');gate.append(el('b',null,i===4?'归档':'交接'),el('span',null,phase.gate));
      if(phase.merge){
        const converge=el('div','seq-converge');
        converge.append(lanes,el('span','seq-join-arrow','→'),stageNode(phase.merge));
        content.append(converge);
      }else content.append(lanes);
      content.append(gate);section.append(rail,content);scroll.append(section);
    });
    function position(){
      const atEnd=scroll.scrollHeight-scroll.clientHeight-scroll.scrollTop<3;
      const y=scroll.getBoundingClientRect().top+32;
      let idx=atEnd?phases.length-1:0;
      if(!atEnd)sections.forEach((sec,i)=>{if(sec.getBoundingClientRect().top<=y)idx=i});
      jumps.forEach((b,i)=>{b.classList.toggle('active',i===idx);if(i===idx)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')});
    }
    scroll.addEventListener('scroll',position,{passive:true});
    map.append(jump,scroll);position();
  }

  function drawList(){
    list.replaceChildren();const toolbar=el('div','book-toolbar');
    toolbar.append(el('strong',null,(activeBranch?branchById(activeBranch).title:scopeTitles[scope])+' · 执行动作'));
    const filter=el('label'),input=el('input');input.type='checkbox';input.checked=pendingOnly;
    input.addEventListener('change',()=>{pendingOnly=input.checked;drawList()});filter.append(input,el('span',null,'只看未完成'));toolbar.append(filter);list.append(toolbar);
    let visible=0;
    const groups=activeBranch?[branchById(activeBranch)]:scope!=='side'?branches:phases.map((p,i)=>({
      id:['plan','sponsor','material','onsite','close'][i], title:number(i+1)+' · '+p.title,
      stages:p.lanes.flatMap(([,ids])=>ids).concat(p.merge?[p.merge]:[]).map(id=>meta.get(id).s)
    }));
    groups.forEach(b=>{
      const group=themed(el('section','book-group'),b.id),h=el('h2');
      h.innerHTML='<span class="side-symbol">'+sym(b.id)+'</span>';h.append(document.createTextNode(b.title));
      const count=el('span','group-count',countBranch(b)+' / '+b.stages.reduce((n,s)=>n+s.tasks.length,0)+' 项');count.dataset.countStages=b.stages.map(s=>s.id).join(',');h.append(count);group.append(h);
      b.stages.forEach((s,i)=>{
        const items=s.tasks.map((_,j)=>j).filter(j=>!pendingOnly||!panels.isDone(s.id,j));if(!items.length)return;
        const t=btn('book-stage',undefined,()=>panels.openStage(s.id));t.append(el('span','row-step',number(i+1)),el('span',null,s.title));
        const tasks=el('div','book-tasks');items.forEach(j=>tasks.append(taskLabel(s,j)));group.append(t,tasks);visible+=items.length;
      });
      if(group.childElementCount>1)list.append(group);
    });
    if(!visible)list.append(el('p','empty-list','当前范围的执行动作均已完成。'));
  }
  function maphead(name,caption,action,pressed=false){
    const bar=el('div','canvas-head'),status=el('div','map-context');
    status.innerHTML=sym(activeBranch?activeBranch:routes?'flow':'all');status.append(el('b',null,name),el('span','context-count',caption));bar.append(status);
    const sw=btn('route-switch',undefined,action);sw.innerHTML=sym(activeBranch||routes?'all':'flow');sw.append(document.createTextNode(activeBranch||routes?'返回总图':'交接链路'));sw.setAttribute('aria-pressed',String(pressed));bar.append(sw);map.append(bar);
  }
  function drawRoutes(){
    maphead('跨组交接','交付顺序',overview,true);
    const board=el('div','scroll-board');board.append(el('h2','flow-title','关键交接链路'),el('p','flow-intro','沿线查看上一步交付什么、下一步由谁接手。'));
    const paths=[
      ['从赞助洽谈到权益验收',['sponsor-1','sponsor-2','sponsor-3','close-1']],
      ['从签约到合作方官宣',['sponsor-2','sponsor-3','comms-2']],
      ['从场地点位到物料落地',['venue-3','material-1','material-2','material-3','onsite-1']],
      ['从报名上线到入场核销',['comms-1','comms-2','comms-3','onsite-2']],
      ['从嘉宾邀约到现场接待',['guest-1','guest-2','guest-3','onsite-2']],
      ['从撤场到结算复盘',['onsite-3','close-2','close-3']]
    ];
    paths.forEach(([title,ids])=>{
      const lane=el('section','flow-lane'),track=el('div','flow-track');lane.append(el('h3',null,title));
      ids.forEach((id,i)=>{const {s,b}=meta.get(id);
        if(i){const arrow=el('span','handoff','→');arrow.setAttribute('aria-hidden','true');track.append(arrow)}
        const step=themed(btn('flow-step',undefined,()=>panels.openStage(id)),b.id);step.append(el('small',null,b.title),el('span',null,s.title));track.append(step);
      });lane.append(track);board.append(lane);
    });map.append(board);
  }
  function graphLayout(narrow){
    const W=narrow?427:1096,H=narrow?1090:542;
    const box=(x,y,w,h)=>({x,y,w,h});
    const root=narrow?box(139,8,145,88):box(460,219,176,104);
    const groups=branches.map((b,i)=>{
      const left=!narrow&&i<4;
      const row=narrow?165+i*126:65+(i%4)*137;
      const hub=narrow?box(38,row-21,139,42):box(left?236:707,row-22,153,44);
      const stages=b.stages.map((s,j)=>({s,rect:box(narrow?230:left?8:925,row+(j-1)*36-15.5,narrow?173:163,31)}));
      return {b,left,hub,stages};
    });return {W,H,root,groups,narrow};
  }
  function drawGraph(){
    maphead('分支脑图',branches.length+' 个分支 · '+branches.reduce((n,b)=>n+b.stages.length,0)+' 个环节',()=>{routes=true;draw()});
    const vp=el('div','map-viewport'),world=el('div','map-world');
    vp.tabIndex=0;vp.setAttribute('aria-label','可拖动脑图，方向键平移，加减键缩放。');vp.append(world);map.append(vp);
    const controls=el('div','canvas-controls'),pct=el('output');
    const minus=actionIcon('','minus','缩小',()=>zoomBy(1/1.18)),plus=actionIcon('','plus','放大',()=>zoomBy(1.18));
    const fit=actionIcon('fit','fit','适应画布',()=>reset(true));controls.append(minus,pct,plus,fit);map.append(controls);
    const key=el('div','diagram-key');key.innerHTML='<span><i></i>工作分支</span><span><i></i>执行环节</span>';map.append(key);
    const mini=btn('mini',undefined,()=>reset(true));mini.title='查看全图';mini.setAttribute('aria-label','查看全图');map.append(mini);
    let diagram=null, x=0,y=0,z=1,fitScale=1,minScale=.3;
    const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
    function paint(){
      const w=vp.clientWidth,h=vp.clientHeight;
      x=clamp(x,Math.min(w/2,-diagram.W*z+Math.min(w*.6,180)),Math.max(w/2,w-Math.min(w*.6,180)));
      y=clamp(y,Math.min(h/2,-diagram.H*z+Math.min(h*.6,100)),Math.max(h/2,h-Math.min(h*.6,100)));
      world.style.transform='translate('+x+'px,'+y+'px) scale('+z+')';
      pct.value=Math.round(z*100)+'%';minus.disabled=z<=minScale+.001;plus.disabled=z>=2.4-.001;
      const frame=mini.querySelector('.mini-frame');
      if(frame){const left=clamp(-x/z,0,diagram.W),top=clamp(-y/z,0,diagram.H);frame.setAttribute('x',left);frame.setAttribute('y',top);frame.setAttribute('width',Math.max(1,clamp((w-x)/z,0,diagram.W)-left));frame.setAttribute('height',Math.max(1,clamp((h-y)/z,0,diagram.H)-top))}
    }
    function zoomAt(v,px,py){const next=clamp(v,minScale,2.4),r=next/z;x=px-(px-x)*r;y=py-(py-y)*r;z=next;paint()}
    function zoomBy(k){zoomAt(z*k,vp.clientWidth/2,vp.clientHeight/2)}
    function reset(all=false){
      if(!vp.clientWidth||!vp.clientHeight)return;
      const narrow=vp.clientWidth<710;
      if(!diagram||narrow!==diagram.narrow){diagram=graphLayout(narrow);populate()}
      fitScale=Math.min((vp.clientWidth-24)/diagram.W,(vp.clientHeight-14)/diagram.H,1.32);
      minScale=Math.max(.12,Math.min(fitScale,.45));
      z=narrow&&!all?Math.min((vp.clientWidth-10)/diagram.W,1.12):fitScale;
      x=(vp.clientWidth-diagram.W*z)/2;y=narrow&&!all?6:(vp.clientHeight-diagram.H*z)/2;paint();
    }
    function node(type,r,html,open,id){
      const n=btn('graph-node '+type,undefined,open);if(id)themed(n,id);
      Object.assign(n.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'});
      n.innerHTML=html;world.append(n);return n;
    }
    function populate(){
      world.replaceChildren();const {W,H,root,groups,narrow}=diagram;world.style.width=W+'px';world.style.height=H+'px';
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('width',W);svg.setAttribute('height',H);svg.setAttribute('aria-hidden','true');svg.classList.add('edge-layer');world.append(svg);
      const cy=r=>r.y+r.h/2;
      const edge=(d,color,width)=>{
        const path=document.createElementNS(svg.namespaceURI,'path');
        path.setAttribute('d',d);path.setAttribute('stroke',color);path.setAttribute('stroke-width',width);path.setAttribute('fill','none');path.setAttribute('stroke-linecap','round');svg.append(path);
      };
      const curve=(a,b,c,d,p=.52)=>'M '+a+' '+b+' C '+(a+(c-a)*p)+' '+b+', '+(c-(c-a)*p)+' '+d+', '+c+' '+d;
      const roundFork=(a,b,c,d,spine)=>{
        if(b===d)return 'M '+a+' '+b+' H '+c;
        const dx=Math.sign(c-a),dy=Math.sign(d-b),r=Math.min(7,Math.abs(d-b)/2);
        return 'M '+a+' '+b+' H '+(spine-dx*r)+' Q '+spine+' '+b+' '+spine+' '+(b+dy*r)+' V '+(d-dy*r)+' Q '+spine+' '+d+' '+(spine+dx*r)+' '+d+' H '+c;
      };
      if(narrow){edge('M '+root.x+' '+cy(root)+' H 29 Q 18 '+cy(root)+' 18 '+(cy(root)+11)+' V '+cy(groups.at(-1).hub),'#a5c6b8',1.9)}
      let miniSvg='';
      function miniNode(r,color){miniSvg+='<rect x="'+r.x+'" y="'+r.y+'" width="'+r.w+'" height="'+r.h+'" rx="8" fill="'+color+'"/>'}
      miniNode(root,'#24675d');
      groups.forEach(({b,left,hub,stages},gi)=>{
        const color=palette[b.id][2];
        if(narrow){edge('M 18 '+cy(hub)+' H '+hub.x,color,2)}
        else{
          const sx=left?root.x:root.x+root.w,sy=cy(root)+((gi%4)-1.5)*10;
          edge(curve(sx,sy,left?hub.x+hub.w:hub.x,cy(hub),.54),color,2.5);
        }
        const a=left?hub.x:hub.x+hub.w;
        stages.forEach(({rect:r})=>{
          const to=left?r.x+r.w:r.x;
          edge(roundFork(a,cy(hub),to,cy(r),a+(to-a)*.49),color,1.65);miniNode(r,'#cdd9d1');
        });
        miniNode(hub,color);
        const h=node('branch',hub,sym(b.id),()=>openBranch(b.id),b.id);h.append(el('span',null,b.title));h.title='展开'+b.title+'链路';
        stages.forEach(({s,rect},i)=>{
          const n=node('stage',rect,'',()=>panels.openStage(s.id),b.id);
          const idx=el('span','stage-index',number(i+1));idx.dataset.progressStage=s.id;
          if(countStage(s)===s.tasks.length){idx.classList.add('done');idx.textContent='✓'}
          n.append(idx,el('span',null,s.title));n.title=s.title+' · 查看工作单';
        });
      });
      const rootNode=node('root',root,'<span class="root-icon">'+sym('all')+'</span><strong class="root-title">活动 SOP</strong><span class="root-meta">全流程执行图</span>',()=>{routes=true;draw()});
      rootNode.title='查看跨组交接链路';
      mini.innerHTML='<svg viewBox="-12 -12 '+(W+24)+' '+(H+24)+'" aria-hidden="true">'+miniSvg+'<rect class="mini-frame" fill="#168269" fill-opacity=".05" stroke="#639c86" stroke-width="8" rx="8"/></svg>';
    }
    let points=new Map(),dragged=false,suppressUntil=0,start=null,base=null;
    function snapshot(){const arr=[...points.values()];if(!arr.length){base=null;return}const [a,b=a]=arr;base={x,y,z,mx:(a.x+b.x)/2,my:(a.y+b.y)/2,dist:Math.hypot(a.x-b.x,a.y-b.y)||1}}
    vp.addEventListener('pointerdown',e=>{
      if(e.pointerType==='mouse'&&e.button!==0)return;
      const r=vp.getBoundingClientRect(),p={x:e.clientX-r.left,y:e.clientY-r.top};
      if(!points.size){start=p;dragged=false}
      points.set(e.pointerId,p);snapshot();
      if(points.size>1){dragged=true;vp.setPointerCapture(e.pointerId)}
    });
    vp.addEventListener('pointermove',e=>{
      if(!points.has(e.pointerId)||!base)return;
      const r=vp.getBoundingClientRect(),p={x:e.clientX-r.left,y:e.clientY-r.top};points.set(e.pointerId,p);
      if(!dragged&&Math.hypot(p.x-start.x,p.y-start.y)<5)return;
      dragged=true;vp.classList.add('dragging');if(!vp.hasPointerCapture(e.pointerId))vp.setPointerCapture(e.pointerId);
      const [a,b=a]=[...points.values()],mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
      z=points.size>1?clamp(base.z*Math.hypot(a.x-b.x,a.y-b.y)/base.dist,minScale,2.4):base.z;
      x=mx-(base.mx-base.x)*z/base.z;y=my-(base.my-base.y)*z/base.z;paint();
    });
    function end(e){if(!points.has(e.pointerId))return;points.delete(e.pointerId);if(dragged)suppressUntil=performance.now()+180;snapshot();if(!points.size)vp.classList.remove('dragging')}
    ['pointerup','pointercancel','lostpointercapture'].forEach(evt=>vp.addEventListener(evt,end));
    vp.addEventListener('pointerleave',e=>{if(!vp.hasPointerCapture(e.pointerId))end(e)});
    vp.addEventListener('click',e=>{if(performance.now()<suppressUntil){e.preventDefault();e.stopPropagation()}},true);
    vp.addEventListener('wheel',e=>{
      e.preventDefault();
      if(e.ctrlKey||e.metaKey||!diagram.narrow&&!e.shiftKey&&Math.abs(e.deltaY)>=Math.abs(e.deltaX)&&e.deltaMode===1){const r=vp.getBoundingClientRect();zoomAt(z*Math.exp(-.012*clamp(e.deltaY,-22,22)),e.clientX-r.left,e.clientY-r.top)}
      else{x-=e.shiftKey?e.deltaY:e.deltaX;y-=e.shiftKey?0:e.deltaY;paint()}
    },{passive:false});
    vp.addEventListener('keydown',e=>{if(e.target!==vp)return;const steps={ArrowUp:[0,48],ArrowDown:[0,-48],ArrowLeft:[48,0],ArrowRight:[-48,0]};
      if(steps[e.key]){e.preventDefault();x+=steps[e.key][0];y+=steps[e.key][1];paint()}
      else if(['+','=','-','0'].includes(e.key)){e.preventDefault();if(e.key==='0')reset(true);else zoomBy(e.key==='-'?1/1.18:1.18)}
    });
    reset();resizeObserver=new ResizeObserver(()=>reset());resizeObserver.observe(vp);
  }
  function draw(){
    resizeObserver?.disconnect();resizeObserver=null;
    disposeProgressMap?.();disposeProgressMap=null;
    $('navMap').setAttribute('aria-pressed',String(view==='map'));$('navList').setAttribute('aria-pressed',String(view==='list'));
    $('backToRoutes').hidden=!scope;
    $('backToRoutes').parentElement.classList.toggle('has-back-link',Boolean(scope));
    $('workspaceViews').hidden=!scope;
    const scopeTitle=scopeTitles[scope];
    $('mainTitle').textContent=!scope?'活动路线脑图':view==='list'?scopeTitle+'清单':activeBranch?branchById(activeBranch).title+'链路':routes?'跨组交接链路':atlas?'工作分支索引':phaseOverview?'边会阶段速览':scopeTitle;
    $('mainSubtitle').textContent=!scope?'先选参加主办方活动或自办边会，再沿分支进入对应工作单。':view==='list'?'按当前路线勾选，进度保存在本机浏览器。':phaseOverview?'沿箭头查看边会五个阶段的交付物。':'沿线展开下一步，点「工作单」查看事项、对接人和交付物。';
    nav();map.hidden=view!=='map';list.hidden=view!=='list';map.replaceChildren();
    if(!scope)disposeProgressMap=window.SOPRouteMap.mount(map,chooseScope,id=>meta.get(id)?.s.contacts);
    else if(view==='list'){drawList();list.scrollTop=0}
    else if(routes)drawRoutes();
    else if(atlas)drawGraph();
    else if(phaseOverview)drawSequence();
    else disposeProgressMap=window.SOPProgressMap.mount(map,{branches,openStage:id=>panels.openStage(id),focusBranchId:activeBranch,focusStageId});
  }
  $('navMap').addEventListener('click',()=>{view='map';draw()});$('navList').addEventListener('click',()=>{view='list';atlas=false;routes=false;phaseOverview=false;draw()});
  $('backToRoutes').addEventListener('click',()=>chooseScope(null));
  $('contactsButton').addEventListener('click',()=>panels.contacts());
  $('searchButton').addEventListener('click',()=>panels.search());
  $('projectButton').addEventListener('click',()=>{setDrawer(false);panels.projects()});
  $('newProjectButton').addEventListener('click',()=>panels.newProject());
  $('mobileNavButton').addEventListener('click',()=>setDrawer(!document.body.classList.contains('sidebar-open')));
  $('sidebarScrim').addEventListener('click',()=>setDrawer(false));
  document.addEventListener('keydown',e=>{if(e.key==='Escape')setDrawer(false);if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();panels.search()}});
  panels.init({branches:allBranches,onChange:sync,openBranch:locateStage});
  function fromAddress(){
    applyScope(location.hash.slice(1));
    view='map';activeBranch=null;focusStageId=null;routes=false;atlas=false;phaseOverview=false;setDrawer(false);
    draw();sync();
  }
  window.addEventListener('hashchange',fromAddress);
  fromAddress();
})();
