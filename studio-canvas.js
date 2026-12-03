(() => {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const colors = {
    root: ['#184d42','#164e44','#428472'], host: ['#326470','#e9f2f3','#6599a5'],
    side: ['#2b6c51','#e9f3eb','#66a184'], booth: ['#875b24','#fbf1e0','#c0985c'],
    guest: ['#765d87','#f5eff8','#bda5ca'], onsite: ['#8a5861','#f9eff1','#cda4ac'],
    neutral: ['#526864','#f0f5f2','#adbfba']
  };
  const icons = {
    root:'M5 20V5m0 1c5-3.5 8 3 14-1v9c-6 4-10-2-14 1',
    host:'m3 8 9-5 9 5M5 10v9m14-9v9M3 20h18M9 11v6m6-6v6',
    side:'m3 8 2-4h14l2 4M4 9h16v11H4zm4 5h8',
    decision:'M12 2.5 21.5 12 12 21.5 2.5 12z M12 7.7v5.3m0 3v.2',
    booth:'M3.5 7.8 5.2 4h13.6l1.7 3.8m-15 2V20h13V9.8 M3 8h18M9 20v-5h6v5',
    guest:'M15 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM4 20v-2c0-3 3-5 7.3-5S19 15 19 18v2',
    packet:'m3 7 9-4.5L21 7v10l-9 4.5L3 17zm0 0 9 4.5L21 7m-9 4.5v10',
    brush:'m7 14 8.5-9a2.1 2.1 0 0 1 3 3L10 17M6 15c-1 .1-1.4 1.2-1.6 2.4C4 19 3 20 3 20s5.5.8 6.8-2.6',
    finance:'M4 6h14.5a1.5 1.5 0 0 1 1.5 1.5V19H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2l11-2m4 9h-5v4h5',
    game:'M7 8h10c2 0 3.3 1.2 3.8 4l.9 4c.6 3-1.7 4-3.9 2l-2.3-2h-7l-2.3 2c-2.2 2-4.5 1-3.9-2l.9-4C3.7 9.2 5 8 7 8zm-.5 4h4m-2-2v4m6.5-3h.1m2 2h.1',
    note:'M5 3.5h10L19 8v12.5H5zm9 0V9h5M8.5 13h7m-7 3h5',
    workflow:'M4.5 5.5h5v5h-5zm10 8h5v5h-5zm-7.5-3v5.4h7.5',
    zoomIn:'M5 12h14m-7-7v14',zoomOut:'M5 12h14',fit:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
    hand:'M8 13V6.7a1.5 1.5 0 1 1 3 0V13m0-6.7V4.8a1.5 1.5 0 0 1 3 0v7m0-5a1.5 1.5 0 0 1 3 0v5m0-3a1.5 1.5 0 0 1 3 0v6.5c0 3.6-2.5 5.7-6 5.7h-1.3c-2 0-3.3-.6-4.5-2.2l-4.7-6a1.5 1.5 0 0 1 2.3-1.8L8 14',
    add:'M12 5v14M5 12h14'
  };
  const cameras = new WeakMap();
  const foldStates = new WeakMap();
  const nodeSize=Object.freeze({width:172,height:66,minWidth:116,maxWidth:520,minHeight:46,maxHeight:320});
  let instance = 0;
  const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));

  function html(tag, cls, text) {
    const node=document.createElement(tag);
    if(cls) node.className=cls;
    if(text!==undefined) node.textContent=text;
    return node;
  }
  function svg(tag, attrs) {
    const node=document.createElementNS(NS,tag);
    Object.entries(attrs).forEach(([k,v])=>node.setAttribute(k,v));
    return node;
  }
  function icon(key) {
    const out=svg('svg',{viewBox:'0 0 24 24',class:'sc-icon','aria-hidden':'true'});
    out.append(svg('path',{d:icons[key]||icons.note}));return out;
  }
  function canUseShortcuts(event) {
    return event.target instanceof Element && !event.defaultPrevented && !event.isComposing && event.keyCode!==229 &&
      !event.target.isContentEditable && !event.target.closest('input,textarea,select,[role="textbox"]') &&
      !document.querySelector('dialog[open]') && !document.body.classList.contains('sidebar-open');
  }
  function toneFor(n,scope) {
    if(!n.parents.length)return 'root';
    if(Object.hasOwn(colors,n.tone))return n.tone;
    const text=(String(n.tone||'')+' '+n.id+' '+(n.route||'')+' '+scope).toLowerCase();
    if(/booth|展台|amber/.test(text))return 'booth';
    if(/guest|嘉宾|purple/.test(text))return 'guest';
    if(/onsite|现场|rose/.test(text))return 'onsite';
    if(/side|边会|self|green/.test(text))return 'side';
    if(/host|attend|sponsor|主会|主办方|blue/.test(text))return 'host';
    return 'neutral';
  }
  function iconFor(n,tone) {
    if(tone==='root')return 'root';
    const t=n.title||'';
    if(/是否|[？?]/.test(t))return 'decision';
    if(/游戏|互动/.test(t))return 'game';
    if(/物料|发货|礼品|分装/.test(t))return 'packet';
    if(/视觉|海报|展台设计|设计展台|设计稿/.test(t))return 'brush';
    if(/预算|回款|结算|核账/.test(t))return 'finance';
    if(/嘉宾|邀请|邀约|接待/.test(t))return 'guest';
    if(/展台/.test(t))return 'booth';
    if(/参加主办|参会/.test(t))return 'host';
    if(/自办|订场地|场地/.test(t))return 'side';
    return 'note';
  }
  function sideRoutes(nodes){
    const steps=new Map(),groups=new Map(),main=new Map();
    for(const branch of window.SOP_BRANCHES||[])for(const stage of branch.stages){
      steps.set(stage.id,stage);groups.set(stage.id,branch.id);
    }
    const visible=nodes.map(node=>{
      const stage=steps.get(node.id);
      if(!stage)return node;
      const parents=node.parents||[];
      const spine=stage.mapParent||stage.needs.find(id=>groups.get(id)===groups.get(node.id));
      const parent=parents.includes(spine)?spine:parents.find(id=>!stage.needs.includes(id))||parents[0];
      main.set(node.id,parent);
      // Cross-team handoffs remain in the work sheet. Keep any edges added by the editor.
      return {...node,parents:parents.filter(id=>id===parent||!stage.needs.includes(id))};
    });
    return {visible,main,groups,steps};
  }
  function branchRows(routes){
    const children=new Map(routes.visible.map(node=>[node.id,[]])),roots=[];
    for(const node of routes.visible){
      const parents=node.parents||[],main=routes.main.get(node.id);
      const parent=parents.includes(main)?main:parents[0];
      if(children.has(parent))children.get(parent).push(node.id);else roots.push(node.id);
    }
    // A branch keeps its row through its regular steps; a side branch gets a fresh row.
    for(const [id,kids] of children){
      const group=routes.groups.get(id);
      if(group)kids.sort((a,b)=>Number(routes.groups.get(b)===group)-Number(routes.groups.get(a)===group));
    }
    const preorder=[],stack=roots.reverse(),rows=new Map();
    while(stack.length){
      const id=stack.pop(),kids=children.get(id);preorder.push(id);
      for(let i=kids.length-1;i>=0;i--)stack.push(kids[i]);
    }
    let row=0;
    for(const id of preorder)if(!children.get(id).length)rows.set(id,row++);
    for(const id of preorder.reverse()){
      const kids=children.get(id);
      if(kids.length){
        const first=rows.get(kids[0]),last=rows.get(kids[kids.length-1]);
        rows.set(id,routes.groups.get(id)==='plan'?(first+last)/2:first);
      }
    }
    return rows;
  }
  function mount(container,opts) {
    const {graph,people=[],editing=false}=opts;
    const scope=String(graph.scope||'home'),prefix='sc-'+(++instance)+'-';
    const peopleById=new Map(people.map(p=>[p.id,p]));
    const outer=html('section','sc-canvas'),vp=html('div','sc-viewport'),world=html('div','sc-world');
    outer.classList.toggle('sc-editing',!!editing);
    vp.tabIndex=0;vp.setAttribute('aria-label','脑图画布，上下键缩放，左右键选择节点，按问号查看快捷键。');
    const edgeSVG=svg('svg',{class:'sc-connectors','aria-hidden':'true',width:1,height:1,focusable:'false'}),defs=svg('defs',{});
    Object.entries(colors).forEach(([tone,p])=>{
      const m=svg('marker',{id:prefix+tone,viewBox:'0 0 8 8',refX:6.4,refY:4,markerWidth:6.5,markerHeight:6.5,markerUnits:'userSpaceOnUse',orient:'auto'});
      m.append(svg('path',{d:'M1 1.15 6.3 4 1 6.85',fill:'none',stroke:p[2],'stroke-width':1.45,'stroke-linecap':'round','stroke-linejoin':'round'}));defs.append(m);
    });
    edgeSVG.append(defs);world.append(edgeSVG);
    const labels=html('div','sc-edge-labels');world.append(labels);
    const scene=new Map(),edges=[],controller=new AbortController();
    const register=(node,event,fn,extra={})=>node.addEventListener(event,fn,{...extra,signal:controller.signal});
    let z=1,tx=0,ty=0,selected=null,drag=null,pinch=null,moved=false,preventClick=0,destroyed=false;
    let viewportSize=null, hasCamera=false, activeResize=null;
    const pointers=new Map();
    const toSvgColor=(el,tone)=>{
      const [ink,tint,line]=colors[tone];el.style.setProperty('--sc-ink',ink);el.style.setProperty('--sc-tint',tint);el.style.setProperty('--sc-line',line);
    };
    const overview=scope==='overview'||scope==='home';
    const routes=scope==='side'?sideRoutes(graph.nodes):null;
    const nodes=routes?routes.visible:graph.nodes;
    const customLayout=routes&&nodes.some(n=>[n.x,n.y,n.width,n.height].some(Number.isFinite));
    const byId=new Map(nodes.map(n=>[n.id,n])),children=new Map(nodes.map(n=>[n.id,[]]));
    const pending=new Map();
    for(const n of nodes){
      const parents=(n.parents||[]).filter(id=>children.has(id));
      pending.set(n.id,parents.length);
      parents.forEach(id=>children.get(id).push(n.id));
    }
    const queue=nodes.filter(n=>!pending.get(n.id)).map(n=>n.id);
    for(let i=0;i<queue.length;i++)for(const child of children.get(queue[i])){
      pending.set(child,pending.get(child)-1);
      if(pending.get(child)===0)queue.push(child);
    }
    const gates=new Set(nodes.filter(n=>(n.foldChildren||routes?.steps.get(n.id)?.foldChildren)&&children.get(n.id).length).map(n=>n.id));
    const savedFolds=foldStates.get(container);
    const expanded=savedFolds?.scope===scope?savedFolds.expanded:new Set();
    foldStates.set(container,{scope,expanded});
    const closed=id=>gates.has(id)&&!expanded.has(id);
    const rank=new Map(),layer=new Map(),columns=new Map(),required=new Map();
    let maxRank=0,rows=null;
    function projectBranches(){
      rank.clear();layer.clear();columns.clear();required.clear();maxRank=0;
      const visible=[],inside=new Set();
      for(const id of queue){
        const node=byId.get(id),parents=(node.parents||[]).filter(p=>byId.has(p));
        // A shared node stays on the map if any of its incoming routes remains open.
        const paths=parents.map(p=>closed(p)?[...required.get(p),p]:required.get(p));
        const missing=paths.length?paths.reduce((a,b)=>a.length<=b.length?a:b):[];
        required.set(id,missing);
        if(missing.length)continue;
        const from=parents.filter(p=>rank.has(p)&&!closed(p));
        const d=from.length?1+Math.max(...from.map(p=>rank.get(p))):0;
        rank.set(id,d);
        if(!columns.has(d))columns.set(d,[]);columns.get(d).push(id);
        // Opening an example reveals its whole sequence at the entry's current browsing level.
        if(from.length&&from.every(p=>gates.has(p)||inside.has(p)))inside.add(id);
        const level=from.length?Math.max(...from.map(p=>layer.get(p)+(gates.has(p)||inside.has(p)?0:1))):0;
        layer.set(id,level);maxRank=Math.max(maxRank,level);
        visible.push({...node,parents:from});
      }
      rows=routes?branchRows({...routes,visible}):null;
    }
    projectBranches();
    const budgetWork=['venue','sales','guests','brand','kol','vip'].filter(id=>children.get('budget')?.includes(id));
    const firstWorkY=budgetWork.length>3?338:366, workGap=budgetWork.length>3?78:86;
    const forkY=firstWorkY+workGap*Math.max(0,budgetWork.length-1)/2;
    const seeds={
      plan:[107,(175+forkY)/2],host:[330,175],side:[330,forkY],fund:[542,175],budget:[542,forkY],
      attend:[746,81],stand:[746,239],sponsor:[955,150],booth:[955,291],
      design:[1162,202],game:[1162,291],assets:[1162,380]
    };
    const smallSeeds={
      plan:[201,43],host:[106,150],side:[296,150],fund:[106,253],budget:[296,253],
      attend:[106,361],stand:[106,469],sponsor:[106,577],booth:[106,685],design:[118,789],game:[118,893],assets:[118,997]
    };
    budgetWork.forEach((id,i)=>{
      seeds[id]=[746,firstWorkY+i*workGap];
      smallSeeds[id]=[302,361+i*108];
    });
    const hasInterview=overview&&children.get('plan')?.includes('interview');
    if(hasInterview){
      seeds.interview=[330,seeds.plan[1]];
      for(const [id,pos] of Object.entries(smallSeeds))if(id!=='plan')pos[1]+=102;
      smallSeeds.interview=[201,145];
    }
    outer.classList.toggle('sc-overview',overview);
    const narrow=()=>vp.clientWidth>0&&vp.clientWidth<605;
    const wideLayer=[...columns.values()].some(ids=>ids.length>4);
    // On a phone a six-way fork is readable as one vertical column of sibling cards.
    const levelsDown=()=>narrow()&&!rows&&(overview||!wideLayer);
    function arrange(){
      const mobile=narrow();
      outer.classList.toggle('sc-narrow',mobile);
      // Reserve saved coordinates before placing automatic nodes. Only the latter may move.
      const occupied=[...scene.values()].filter(item=>rank.has(item.n.id)&&(item.custom||item.dragging));
      for(const nodeId of queue){
        const a=scene.get(nodeId);
        if(!rank.has(nodeId)||a.custom||a.dragging)continue;
        const id=a.n.id,d=rank.get(id)||0;
        const peers=columns.get(d)||[id],slot=peers.indexOf(id)-(peers.length-1)/2;
        let pos=rows?[d*221+96,46+rows.get(id)*(mobile?87:93)]:overview?(mobile?smallSeeds:seeds)[id]:null;
        if(!pos){
          pos=overview?[630+slot*210,d*120+80]:levelsDown()?[220+slot*198,d*115+45]:[d*226+90,slot*(mobile?93:114)+290];
          if(overview&&a.n.parents.length){
            const parents=a.n.parents.map(key=>scene.get(key)).filter(Boolean);
            if(parents.length){
              const xs=parents.map(q=>q.x),ys=parents.map(q=>q.y);
              const customSibs=children.get(parents[0].n.id).filter(key=>!seeds[key]);
              const j=Math.max(0,customSibs.indexOf(id));
              pos=mobile?[Math.max(...xs)+(j+1)*198,Math.max(...ys)+123+j*12]:
                [Math.max(...xs)+219,Math.max(...ys)+104+j*86];
            }
          }
        }
        [a.x,a.y]=pos;
        const slideX=levelsDown()&&!overview;
        const ordered=occupied.slice().sort((u,v)=>slideX?(u.x-u.w/2)-(v.x-v.w/2):(u.y-u.h/2)-(v.y-v.h/2));
        for(const other of ordered){
          const gapX=(a.w+other.w)/2+10,gapY=(a.h+other.h)/2+10;
          if(Math.abs(a.x-other.x)<gapX&&Math.abs(a.y-other.y)<gapY){
            if(slideX)a.x=other.x+gapX;else a.y=other.y+gapY;
          }
        }
        occupied.push(a);
      }
    }
    let depthLimit=overview||editing?maxRank:Math.min(4,maxRank);
    const ownerRows=new Map();
    function fitOwnerNames(cell){
      const state=ownerRows.get(cell);
      if(!state)return;
      const {row,badges,extra,more}=state,width=row.clientWidth,height=cell.clientHeight;
      if(!width)return;
      const font=getComputedStyle(row).font;
      if(width===state.width&&height===state.height&&font===state.font)return;
      Object.assign(state,{width,height,font});
      row.classList.remove('sc-compact-members','sc-trim-labels');row.classList.add('sc-measure');
      extra.hidden=more.hidden=true;
      for(const badge of badges){badge.hidden=false;badge.classList.remove('sc-portrait-only');}
      function used(){
        const visible=[...row.children].filter(n=>!n.hidden);
        const gap=parseFloat(getComputedStyle(row).columnGap)||0;
        return visible.reduce((sum,n)=>sum+n.offsetWidth,0)+Math.max(0,visible.length-1)*gap;
      }
      if(used()>width)row.classList.add('sc-compact-members');
      if(used()>width){
        if(width>=badges.length*42){
          row.classList.add('sc-trim-labels');
        }else{
          // Keep portraits on the node; the adjacent +N button lists every name and portrait at full size.
          for(const badge of badges)badge.classList.add('sc-portrait-only');
          extra.hidden=false;extra.textContent='+'+badges.length;
          for(let i=badges.length-1;i>=0&&used()>width;i--)badges[i].hidden=true;
          let named=0;
          for(const badge of badges){
            if(badge.hidden)break;
            badge.classList.remove('sc-portrait-only');
            if(used()>width){badge.classList.add('sc-portrait-only');break;}
            named++;
          }
          const count='+'+(badges.length-named);
          extra.textContent=more.textContent=count;
          more.style.left=extra.offsetLeft+'px';more.style.top=extra.offsetTop+'px';
          more.hidden=false;
        }
      }
      row.classList.remove('sc-measure');
    }
    function addOwners(button,cell,refs) {
      if(!refs.length)return;
      cell.classList.add('sc-with-owners');
      const colorize=window.SOPStudioModel.applyPersonColor;
      if(refs.length===1){
        colorize(cell,refs[0]);
      }else{
        cell.classList.add('sc-shared');
        const strip=html('span','sc-owner-strip');
        strip.setAttribute('aria-hidden','true');
        for(const person of refs){
          const segment=html('span','sc-owner-segment');
          colorize(segment,person);strip.append(segment);
        }
        button.append(strip);
      }
      const row=html('span','sc-members'),badges=[];
      if(refs.length>=3)row.classList.add('sc-dense-names');
      for(const person of refs){
        const badge=html('span','sc-person'),label='@'+person.name;
        colorize(badge,person);badge.dataset.personName=label;
        badge.append(window.SOPStudioPeople.avatar(person,'sc-person-avatar'),html('span','sc-person-label',label));
        badge.title=[...new Set([person.name,person.jobTitle,person.role].filter(Boolean))].join(' · ');
        row.append(badge);badges.push(badge);
      }
      if(refs.length>1){
        const extra=html('span','sc-overflow-space'),more=html('button','sc-others sc-members-more');
        extra.hidden=more.hidden=true;extra.setAttribute('aria-hidden','true');more.type='button';
        const ownerLabel=opts.ownersLabel||'节点负责人';
        more.title='查看'+ownerLabel;more.setAttribute('aria-label',more.title+' '+refs.map(p=>p.name).join('、'));
        for(const event of ['pointerdown','keydown','keyup'])register(more,event,e=>e.stopPropagation());
        register(more,'click',e=>{e.stopPropagation();window.SOPStudioPeople.showOwners(refs,button.querySelector('.sc-node-title').textContent,ownerLabel);});
        row.append(extra);cell.append(more);ownerRows.set(cell,{row,badges,extra,more});
      }
      button.append(row);
    }
    for(const [i,raw] of nodes.entries()){
      const n={...raw,parents:[...new Set(raw.parents||[])]};
      const tone=toneFor(n,scope),symbol=iconFor(n,tone);
      const owners=(n.ownerIds||[]).map(id=>peopleById.get(id)).filter(Boolean);
      const title=String(n.title||'未命名节点');
      const cell=html('div','sc-node'),button=html('button','sc-choice');
      cell.id=prefix+'node-'+i;cell.dataset.nodeId=n.id;cell.dataset.tone=tone;
      cell.classList.toggle('sc-start',tone==='root');cell.classList.toggle('sc-decision',symbol==='decision');
      const kind=tone==='root'?'identity':overview&&['host','side'].includes(n.id)?'trunk':
        symbol==='decision'?'question':!children.get(n.id)?.length?'leaf':
        overview&&['booth','budget'].includes(n.id)?'subhead':'task';
      const w=Number.isFinite(n.width)?clamp(n.width,nodeSize.minWidth,nodeSize.maxWidth):nodeSize.width;
      const h=Number.isFinite(n.height)?clamp(n.height,nodeSize.minHeight,nodeSize.maxHeight):nodeSize.height;
      cell.dataset.kind=kind;
      cell.style.width=w+'px';toSvgColor(cell,tone);
      button.type='button';button.setAttribute('aria-pressed','false');
      const names=owners.map(person=>person.name);
      button.setAttribute('aria-label',title+(names.length?'，负责人 '+names.join('、'):''));
      button.title=title+(names.length?' · '+names.join('、'):'');
      const heading=html('span','sc-node-caption');
      if(['identity','trunk','question'].includes(kind)){
        const emblem=html('span','sc-emblem');emblem.append(icon(symbol));heading.append(emblem);
      }
      heading.append(html('span','sc-node-title',title));button.append(heading);
      addOwners(button,cell,owners);
      const ownerCaption=n.ownerCaption||routes?.steps.get(n.id)?.ownerCaption;
      if(!owners.length&&ownerCaption)button.append(html('span','sc-owner-caption',ownerCaption));
      cell.append(button);
      let fold=null;
      if(gates.has(n.id)){
        fold=html('button','sc-fold');fold.type='button';cell.classList.add('sc-foldable');
        register(fold,'click',event=>{event.stopPropagation();toggleFold(n.id);});
        cell.append(fold);
      }
      const add=html('button','sc-add');add.type='button';add.append(icon('add'));add.title='添加下级节点';add.setAttribute('aria-label','在'+title+'下添加节点');add.hidden=true;
      const sizeHandle=html('button','sc-size-handle');sizeHandle.type='button';sizeHandle.hidden=true;
      sizeHandle.title='拖动调整尺寸，方向键微调';sizeHandle.setAttribute('aria-label','调整'+title+'的尺寸');
      if(editing)cell.append(add,sizeHandle);
      world.append(cell);
      const x=Number.isFinite(n.x)?n.x:i*214,y=Number.isFinite(n.y)?n.y:0;
      const item={n,x,y,w,h,custom:Number.isFinite(n.x)&&Number.isFinite(n.y),el:cell,button,add,sizeHandle,fold,tone,edges:[]};
      scene.set(n.id,item);
      if(editing)enableSizing(item);
      register(button,'click',(e)=>{
        if(performance.now()<preventClick){e.preventDefault();return;}
        if(fold&&e.detail<2)toggleFold(n.id);
        choose(n.id,e.detail>0 && e.pointerType!=='touch');
      });
      register(button,'dblclick',(e)=>{e.preventDefault();if(performance.now()<preventClick)return;choose(n.id);if(editing)opts.onRename?.(n.id);else opts.onActivate?.(n.id);});
      register(add,'click',e=>{e.stopPropagation();opts.onAdd?.(n.id);});
    }
    const footer=html('div','sc-controls'),hint=html('span','sc-hint');
    const hintText=html('span','',editing?'拖动节点调整位置 · 双击改名':'拖动画布 · 双击节点打开');
    hint.append(icon('hand'),hintText);
    function control(content,label,action){
      const b=html('button','sc-control');b.type='button';b.title=label;b.setAttribute('aria-label',label);
      b.append(content);register(b,'click',action);return b;
    }
    const tools=html('div','sc-tools');tools.setAttribute('role','group');tools.setAttribute('aria-label','画布工具');
    const zoomOutButton=control('↓ 缩小','缩小脑图',()=>zoom(1/1.22));
    const zoomInButton=control('↑ 放大','放大脑图',()=>zoom(1.22));
    const fitButton=control(icon('fit'),'适应视图',()=>fit());
    const helpButton=control('快捷键','查看脑图快捷键',showHelp);
    helpButton.setAttribute('aria-haspopup','dialog');
    zoomInButton.setAttribute('aria-keyshortcuts','ArrowUp');
    zoomOutButton.setAttribute('aria-keyshortcuts','ArrowDown -');
    fitButton.setAttribute('aria-keyshortcuts','0');
    const pct=html('output','sc-percent');pct.setAttribute('aria-label','缩放比例');
    tools.append(zoomOutButton,pct,zoomInButton,fitButton,helpButton);footer.append(hint,tools);
    function showHelp(){
      if(document.querySelector('dialog[open]'))return;
      const dialog=html('dialog','sc-key-help'),head=html('header'),title=html('h2','','脑图快捷键');
      title.id=prefix+'keys';dialog.setAttribute('aria-labelledby',title.id);
      const close=html('button','sc-control','关闭');close.type='button';close.addEventListener('click',()=>dialog.close());
      head.append(title,close);dialog.append(head);
      const rows=[
        ['放大 / 缩小','↑ / ↓','+ / −'],['适应视图','0'],
        ['左右选择节点','← / →'],['上下选择节点','Shift + ↑ / ↓'],
        ...(editing?[
          ['添加同级节点','Enter'],['添加下级节点','Tab','Insert'],['修改节点名称','F2'],
          ['删除选中节点','Delete','Backspace'],['撤销','Ctrl / ⌘ + Z'],['重做','Ctrl / ⌘ + Shift + Z'],
          ['关闭节点面板或退出专注画布','Esc']
        ]:[['打开选中节点','Enter']]),
        ['查看快捷键','?']
      ];
      const list=html('dl');
      for(const [action,...keys] of rows){
        const shortcuts=html('dd');shortcuts.append(...keys.map(key=>html('kbd','',key)));
        list.append(html('dt','',action),shortcuts);
      }
      dialog.append(list);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
      outer.append(dialog);dialog.showModal();close.focus();
    }
    const layers=html('div','sc-layer-tools');
    const visibility=html('output','sc-counter');
    const depthButtons=[];
    function layerControl(label,action){
      const button=html('button','sc-layer-btn',label);button.type='button';button.dataset.layer=action;layers.append(button);depthButtons.push(button);
      register(button,'click',()=>{
        const old=depthLimit;
        depthLimit=action==='more'?Math.min(maxRank,depthLimit+1):action==='less'?Math.max(0,depthLimit-1):maxRank;
        if(old===depthLimit)return;
        applyVisible();
        if(action==='all')fit();else centerLayer(depthLimit);
      });
    }
    if(!overview&&!editing){
      layers.append(visibility);layerControl('收起一层','less');layerControl('展开下一层','more');layerControl('展开全图','all');
    }
    vp.append(world);if(!overview&&!editing)outer.append(layers);outer.append(vp,footer);container.replaceChildren(outer);
    for(const target of scene.values()){
      for(const parentId of target.n.parents){
        const source=scene.get(parentId);if(!source||source===target)continue;
        const path=svg('path',{class:'sc-edge',fill:'none',stroke:colors[target.tone][2],'marker-end':'url(#'+prefix+target.tone+')'});edgeSVG.append(path);
        path.dataset.from=source.n.id;path.dataset.to=target.n.id;
        if(overview||!(children.get(target.n.id)||[]).length)path.removeAttribute('marker-end');
        if(source.tone==='root')path.classList.add('sc-main-limb');
        const text=typeof target.n.edgeLabel==='string'?target.n.edgeLabel:target.n.edgeLabel?.[parentId];
        const label=text?html('span','sc-edge-label',text):null;
        if(label){toSvgColor(label,target.tone);labels.append(label);}
        const e={source,target,path,label};edges.push(e);source.edges.push(e);target.edges.push(e);
      }
    }

    function place(item){
      item.el.style.left=item.x+'px';item.el.style.top=item.y+'px';
      item.el.style.width=item.w+'px';item.el.style.height=item.h+'px';
    }
    // In saved custom layouts, try a nearby right-angle bypass only if a card blocks the usual curve.
    function bypass(e,start,end,vertical,sign){
      const [sx,sy]=start,[ex,ey]=end;
      const boxes=[...scene.values()].filter(n=>rank.has(n.n.id)).map(n=>({
        n,l:n.x-n.w/2,r:n.x+n.w/2,t:n.y-n.h/2,b:n.y+n.h/2
      }));
      const nearby=boxes.filter(r=>r.n!==e.source&&r.n!==e.target&&
        Math.min(sx,ex)<r.r&&Math.max(sx,ex)>r.l&&Math.min(sy,ey)<r.b&&Math.max(sy,ey)>r.t);
      if(!nearby.length)return;
      const length=e.path.getTotalLength();
      let blocked=false;
      for(let d=0;d<length&&!blocked;d+=Math.max(5,length/120)){
        const p=e.path.getPointAtLength(d);
        blocked=nearby.some(r=>p.x>r.l-2&&p.x<r.r+2&&p.y>r.t-2&&p.y<r.b+2);
      }
      if(!blocked)return;
      const dx=vertical?0:sign*5,dy=vertical?sign*5:0;
      const a=[sx+dx,sy+dy],b=[ex-dx,ey-dy];
      const xs=new Set([(a[0]+b[0])/2,...nearby.flatMap(r=>[r.l-6,r.r+6])]);
      const ys=new Set([(a[1]+b[1])/2,...nearby.flatMap(r=>[r.t-6,r.b+6])]);
      const options=[...Array.from(xs,x=>[a,[x,a[1]],[x,b[1]],b]),...Array.from(ys,y=>[a,[a[0],y],[b[0],y],b])];
      let shortest=Infinity,best=null;
      for(const points of options){
        let distance=0;
        for(let i=1;i<points.length;i++){
          const [x,y]=points[i-1],[x2,y2]=points[i];
          if(boxes.some(r=>Math.min(x,x2)<r.r&&Math.max(x,x2)>r.l&&Math.min(y,y2)<r.b&&Math.max(y,y2)>r.t)){
            distance=Infinity;break;
          }
          distance+=Math.abs(x2-x)+Math.abs(y2-y);
        }
        if(distance<shortest){shortest=distance;best=points;}
      }
      if(!best)return false;
      e.path.setAttribute('d','M '+[start,...best,end].map(p=>p.join(' ')).join(' L '));
      return true;
    }
    function edge(e){
      const a=e.source,b=e.target,dx=b.x-a.x,dy=b.y-a.y;
      // Stack alternatives in two readable mobile columns and bypass the intervening sibling.
      const mobileRoute=overview&&narrow()&&!a.custom&&!b.custom&&!a.dragging&&!b.dragging;
      if(mobileRoute&&hasInterview&&a.n.id==='plan'&&['host','side'].includes(b.n.id)){
        const sign=Math.sign(b.x-a.x),x1=a.x+sign*a.w/2,y2=b.y-b.h/2-1;
        const radius=Math.min(6,Math.abs(b.x-x1));
        e.path.setAttribute('d','M '+x1+' '+a.y+' H '+(b.x-sign*radius)+' Q '+b.x+' '+a.y+' '+b.x+' '+(a.y+radius)+' V '+y2);
        return;
      }
      if(mobileRoute&&((a.n.id==='fund'&&b.n.id==='stand')||(a.n.id==='stand'&&b.n.id==='booth'))){
        const x1=a.x-a.w/2,x2=b.x-b.w/2,lane=Math.min(x1,x2)-15;
        e.path.setAttribute('d','M '+x1+' '+a.y+' H '+(lane+5)+' Q '+lane+' '+a.y+' '+lane+' '+(a.y+5)+' V '+(b.y-5)+' Q '+lane+' '+b.y+' '+(lane+5)+' '+b.y+' H '+x2);
        if(e.label){e.label.style.left=lane+'px';e.label.style.top=(b.y-52)+'px';}
        return;
      }
      if(mobileRoute&&['budget','booth'].includes(a.n.id)&&
         (a.n.id==='budget'?budgetWork:['design','game','assets']).includes(b.n.id)){
        const y0=a.y+a.h/2,endX=b.x-b.w/2-1,startX=a.x,endY=b.y;
        const lane=endX-12;
        const turn=Math.min(y0+14,endY-10);
        e.path.setAttribute('d','M '+startX+' '+y0+' V '+(turn-5)+' Q '+startX+' '+turn+' '+(startX-5)+' '+turn+' H '+(lane+5)+' Q '+lane+' '+turn+' '+lane+' '+(turn+5)+' V '+(endY-5)+' Q '+lane+' '+endY+' '+(lane+5)+' '+endY+' H '+endX);
        return;
      }
      const overallX=scope==='side'||scope==='attend'||scope==='sponsor'||scope==='booth';
      const vertical=!a.custom&&!b.custom&&!a.dragging&&!b.dragging?levelsDown():Math.abs(dy)>Math.abs(dx)*(overallX?.90:.38);
      const sign=vertical?(Math.sign(dy)||1):(Math.sign(dx)||1);
      const x1=vertical?a.x:a.x+sign*a.w/2,y1=vertical?a.y+sign*a.h/2:a.y;
      const x2=vertical?b.x:b.x-sign*(b.w/2+1);
      const y2=vertical?b.y-sign*(b.h/2+1):b.y;
      const s=vertical?Math.abs(y2-y1):Math.abs(x2-x1);
      const n=Math.min(s/2,clamp(Math.max(s*.57,Math.min(46,Math.abs(vertical?dx:dy)*.3)),10,135))*sign;
      const p1=[vertical?x1:x1+n,vertical?y1+n:y1],p2=[vertical?x2:x2-n,vertical?y2-n:y2];
      e.path.setAttribute('d','M '+x1+' '+y1+' C '+p1[0]+' '+p1[1]+' '+p2[0]+' '+p2[1]+' '+x2+' '+y2);
      const changed=customLayout&&!drag?.id&&!activeResize&&rank.has(a.n.id)&&rank.has(b.n.id)&&bypass(e,[x1,y1],[x2,y2],vertical,sign);
      if(e.label){
        const middle=changed?e.path.getPointAtLength(e.path.getTotalLength()/2):
          {x:(x1+3*p1[0]+3*p2[0]+x2)/8,y:(y1+3*p1[1]+3*p2[1]+y2)/8};
        e.label.style.left=middle.x+'px';e.label.style.top=middle.y+'px';
      }
    }
    function applyVisible(){
      let count=0;
      for(const item of scene.values()){
        const show=layer.has(item.n.id)&&layer.get(item.n.id)<=depthLimit;
        item.el.hidden=!show;if(show)count++;
        if(show)fitOwnerNames(item.el);
        if(item.fold){
          const open=expanded.has(item.n.id),label=open?'收起':'展开';
          item.fold.textContent=label;item.fold.setAttribute('aria-label',label+item.n.title+'的步骤');
          item.fold.title=label+'后续步骤';
          item.fold.setAttribute('aria-expanded',String(open));item.button.setAttribute('aria-expanded',String(open));
          item.fold.setAttribute('aria-controls',children.get(item.n.id).map(id=>scene.get(id).el.id).join(' '));
        }
      }
      edges.forEach(e=>{
        const hide=e.source.el.hidden||e.target.el.hidden||closed(e.source.n.id);
        e.path.style.display=hide?'none':'';
        if(e.label)e.label.hidden=hide;
      });
      visibility.value=count+' / '+scene.size+' 节点';
      depthButtons.forEach(b=>{b.disabled=b.dataset.layer==='less'?depthLimit===0:depthLimit===maxRank;});
      if(selected&&scene.get(selected)?.el.hidden){select(null);opts.onSelect?.(null);}
    }
    function updateFolds(){
      projectBranches();
      depthLimit=editing||overview?maxRank:Math.min(depthLimit,maxRank);
      arrange();scene.forEach(place);edges.forEach(edge);applyVisible();
    }
    function toggleFold(id){
      const item=scene.get(id),{x,y}=item;
      const revealing=!expanded.has(id);
      const hiddenBefore=revealing?[...scene.values()].filter(n=>n.el.hidden):[];
      if(expanded.has(id))expanded.delete(id);else expanded.add(id);
      updateFolds();
      tx+=(x-item.x)*z;ty+=(y-item.y)*z;
      if(revealing){
        const group=[item],top=layers.offsetHeight+12,bottom=footer.offsetHeight+14;
        for(const node of hiddenBefore.filter(n=>!n.el.hidden).sort((a,b)=>rank.get(a.n.id)-rank.get(b.n.id))){
          const area=bounds([...group,node]);
          if((area.x2-area.x1)*z>vp.clientWidth-24||(area.y2-area.y1)*z>vp.clientHeight-top-bottom)break;
          group.push(node);
        }
        if(group.length>1){
          const area=bounds(group);
          tx=clamp(tx,12-area.x1*z,vp.clientWidth-12-area.x2*z);
          ty=clamp(ty,top-area.y1*z,vp.clientHeight-bottom-area.y2*z);
        }
      }
      camera();
    }
    function reveal(id){
      const gatesToOpen=required.get(id)||[];
      if(gatesToOpen.length){gatesToOpen.forEach(parent=>expanded.add(parent));updateFolds();}
      if(layer.get(id)>depthLimit){depthLimit=layer.get(id);applyVisible();}
    }
    function bounds(items=scene.values()){
      let x1=Infinity,y1=Infinity,x2=-Infinity,y2=-Infinity;
      for(const a of items){if(a.el.hidden)continue;x1=Math.min(x1,a.x-a.w/2);y1=Math.min(y1,a.y-a.h/2);x2=Math.max(x2,a.x+a.w/2);y2=Math.max(y2,a.y+a.h/2);}
      return Number.isFinite(x1)?{x1,y1,x2,y2}:{x1:0,y1:0,x2:1,y2:1};
    }
    function camera(){
      world.style.transform='translate('+tx+'px,'+ty+'px) scale('+z+')';pct.value=Math.round(z*100)+'%';
      zoomOutButton.disabled=z<=.121;zoomInButton.disabled=z>=2.999;
      vp.style.setProperty('--sc-grid',clamp(19*z,8,44)+'px');
      vp.style.backgroundPosition=tx+'px '+ty+'px';
    }
    function fit(initial=false){
      if(!scene.size||!vp.clientWidth||!vp.clientHeight)return;
      const b=bounds(),w=vp.clientWidth,h=vp.clientHeight,pad=w<550?18:24,footerPad=46;
      const scale=Math.min((w-2*pad)/Math.max(1,b.x2-b.x1),(h-2*pad-footerPad)/Math.max(1,b.y2-b.y1),1.18);
      z=clamp(scale,.12,1.18);tx=w/2-z*(b.x1+b.x2)/2;ty=(h-footerPad)/2-z*(b.y1+b.y2)/2;
      // Present the first nodes at a readable size; full fit remains an explicit control on smaller screens.
      if(initial===true && z<(w<600?.78:.66)){
        const root=[...scene.values()].find(a=>!a.n.parents.length)||scene.values().next().value;
        const spanX=b.x2-b.x1,spanY=b.y2-b.y1;
        z=w<600?(overview?Math.min(.84,(w-20)/(spanX+20)):.84):.76;
        const distX=Math.abs(root.x-(b.x1+b.x2)/2)/Math.max(1,spanX),distY=Math.abs(root.y-(b.y1+b.y2)/2)/Math.max(1,spanY);
        if(distX>distY){
          tx=pad-(root.x-root.w/2)*z;ty=(h-footerPad)/2-root.y*z;
        }else{
          tx=w/2-root.x*z;ty=pad-(root.y-root.h/2)*z;
        }
      }
      camera();
    }
    function zoom(factor,cx=vp.clientWidth/2,cy=vp.clientHeight/2){
      const next=clamp(z*factor,.12,3),ratio=next/z;tx=cx-(cx-tx)*ratio;ty=cy-(cy-ty)*ratio;z=next;camera();
    }
    function centerNode(id,changeSelection){
      const t=scene.get(id);if(!t)return;
      reveal(id);
      z=Math.max(z,narrow()?.82:.85);tx=vp.clientWidth/2-t.x*z;ty=(vp.clientHeight-40)/2-t.y*z;camera();
      if(changeSelection)select(id);
    }
    function centerLayer(level){
      const ids=[...layer].filter(([,value])=>value===level).map(([id])=>id);
      if(!ids.length)return;
      if(ids.length<4){centerNode(ids[Math.floor(ids.length/2)],false);return;}
      const b=bounds(ids.map(id=>scene.get(id))),w=vp.clientWidth,h=vp.clientHeight;
      const top=layers.offsetHeight+20,bottom=footer.offsetHeight+20;
      z=clamp(Math.min((w-32)/Math.max(1,b.x2-b.x1),(h-top-bottom)/Math.max(1,b.y2-b.y1)),.12,1.18);
      tx=w/2-z*(b.x1+b.x2)/2;ty=(h+top-bottom)/2-z*(b.y1+b.y2)/2;camera();
    }
    function focus(id){centerNode(id,true);}
    function getCamera(){return {scope,z,tx,ty,depthLimit,...viewportSize};}
    function setCamera(cam){
      if(!cam||cam.scope!==scope||![cam.z,cam.tx,cam.ty].every(Number.isFinite))return;
      if(!overview&&!editing&&Number.isFinite(cam.depthLimit)){depthLimit=clamp(cam.depthLimit,0,maxRank);applyVisible();}
      z=clamp(cam.z,.12,3);tx=cam.tx;ty=cam.ty;
      if(Number.isFinite(cam.w)&&Number.isFinite(cam.h)){tx+=(vp.clientWidth-cam.w)/2;ty+=(vp.clientHeight-cam.h)/2;}
      camera();
    }
    function select(id){
      if(!scene.has(id))id=null;
      if(id!==null)reveal(id);
      if(selected!==null){
        const prior=scene.get(selected);
        prior.el.classList.remove('sc-selected');prior.button.setAttribute('aria-pressed','false');prior.add.hidden=true;prior.sizeHandle.hidden=true;
        prior.edges.forEach(e=>e.path.classList.remove('sc-related'));
      }
      selected=id;
      if(editing)hintText.textContent=id?'拖节点移位 · 拖右下角调大小':'拖动节点调整位置 · 双击改名';
      if(selected!==null){
        const curr=scene.get(selected);curr.el.classList.add('sc-selected');curr.button.setAttribute('aria-pressed','true');
        if(editing){curr.add.hidden=false;curr.sizeHandle.hidden=false;}
        curr.edges.forEach(e=>e.path.classList.add('sc-related'));
      }
    }
    function choose(id,pointer=false){if(id!==selected){select(id);opts.onSelect?.(id,pointer);}}
    function keyboard(e){
      if(e.altKey||e.ctrlKey||e.metaKey||!canUseShortcuts(e))return;
      if(e.target!==document.body&&!outer.contains(e.target))return;
      const choice=e.target.closest('.sc-choice');
      if(e.target.closest('button,a')&&!choice&&!tools.contains(e.target))return;
      if(e.key==='?'){e.preventDefault();showHelp();return;}
      if(e.key==='+'||!e.shiftKey&&['=','-','ArrowUp','ArrowDown'].includes(e.key)){
        e.preventDefault();zoom(['-','ArrowDown'].includes(e.key)?1/1.22:1.22);return;
      }
      if(!e.shiftKey&&e.key==='0'){e.preventDefault();fit();return;}
      if(tools.contains(e.target))return;
      const item=scene.get(choice?.closest('.sc-node').dataset.nodeId)||scene.get(selected);
      if(!e.shiftKey&&item){
        const id=item.n.id;
        if(editing&&((e.key==='Tab'&&choice)||e.key==='Insert'||e.key==='Enter'||e.key==='F2')){
          e.preventDefault();
          if(!e.repeat){
            if(e.key==='F2')opts.onRename?.(id);
            else if(e.key==='Enter')(opts.onAddSibling||opts.onRename)?.(id);
            else opts.onAdd?.(id);
          }
          return;
        }
        if(!editing&&e.key==='Enter'){
          e.preventDefault();if(!e.repeat){if(item.fold)toggleFold(id);else opts.onActivate?.(id);}return;
        }
      }
      const dirs={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowUp:[0,-1]};
      if(!dirs[e.key]||e.shiftKey&&['ArrowLeft','ArrowRight'].includes(e.key))return;
      e.preventDefault();
      let best;
      if(item){
        const [hx,hy]=dirs[e.key];let bestCost=Infinity;
        for(const v of scene.values()){
          if(v.el.hidden)continue;
          const dx=v.x-item.x,dy=v.y-item.y,forward=dx*hx+dy*hy;
          if(forward<2)continue;
          const cross=Math.abs(dx*hy-dy*hx),cost=forward+cross*2.8;
          if(cost<bestCost){bestCost=cost;best=v;}
        }
      }else best=[...scene.values()].find(a=>!a.n.parents.length)||scene.values().next().value;
      if(best){
        choose(best.n.id);best.button.focus({preventScroll:true});
        const cx=best.x*z+tx,cy=best.y*z+ty,w=best.w*z/2+15,h=best.h*z/2+15;
        tx+=clamp(cx,w,Math.max(w,vp.clientWidth-w))-cx;
        ty+=clamp(cy,h,Math.max(h,vp.clientHeight-42-h))-cy;camera();
      }
    }
    function enableSizing(item){
      const handle=item.sizeHandle;
      function setDimensions(w,h){
        item.w=clamp(Math.round(w),nodeSize.minWidth,nodeSize.maxWidth);
        item.h=clamp(Math.round(h),nodeSize.minHeight,nodeSize.maxHeight);
        place(item);fitOwnerNames(item.el);item.edges.forEach(edge);
      }
      function endResize(event,cancelled){
        if(activeResize?.handle!==handle||activeResize.pointer!==event.pointerId)return;
        const {w,h}=activeResize;activeResize=null;
        if(cancelled){setDimensions(w,h);return;}
        if(w!==item.w||h!==item.h)opts.onResize?.(item.n.id,item.w,item.h);
      }
      register(handle,'pointerdown',event=>{
        if(activeResize||pointers.size||event.button!==0)return;
        event.preventDefault();event.stopPropagation();
        activeResize={handle,pointer:event.pointerId,x:event.clientX,y:event.clientY,w:item.w,h:item.h,scale:z};
        handle.setPointerCapture(event.pointerId);
      });
      register(handle,'pointermove',event=>{
        if(activeResize?.handle!==handle||activeResize.pointer!==event.pointerId)return;
        const {x,y,w,h,scale}=activeResize;
        setDimensions(w+2*(event.clientX-x)/scale,h+2*(event.clientY-y)/scale);
      });
      register(handle,'pointerup',event=>endResize(event,false));
      register(handle,'pointercancel',event=>endResize(event,true));
      register(handle,'lostpointercapture',event=>endResize(event,true));
      register(handle,'keydown',event=>{
        if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||!canUseShortcuts(event))return;
        const steps={ArrowRight:[8,0],ArrowLeft:[-8,0],ArrowDown:[0,8],ArrowUp:[0,-8]};
        const step=steps[event.key];if(!step)return;
        event.preventDefault();event.stopPropagation();
        const {w,h}=item;setDimensions(w+step[0],h+step[1]);
        if(w!==item.w||h!==item.h)opts.onResize?.(item.n.id,item.w,item.h);
      });
    }
    function at(e){const r=vp.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};}
    function pinchData(){const [a,b]=[...pointers.values()];return{mx:(a.x+b.x)/2,my:(a.y+b.y)/2,d:Math.max(1,Math.hypot(b.x-a.x,b.y-a.y))};}
    register(vp,'pointerdown',e=>{
      if(activeResize||(e.pointerType==='mouse'&&e.button!==0)||e.target.closest('.sc-add,.sc-size-handle,.sc-fold'))return;
      const p=at(e);pointers.set(e.pointerId,p);
      if(pointers.size===2){
        if(drag?.id&&moved){const a=scene.get(drag.id);a.dragging=false;a.x=drag.nx;a.y=drag.ny;place(a);a.edges.forEach(edge);}
        pinch={...pinchData(),z,tx,ty};drag=null;moved=true;
        for(const id of pointers.keys()){try{vp.setPointerCapture(id);}catch{}}
      }else if(pointers.size===1){
        const id=e.target.closest('.sc-node')?.dataset.nodeId,a=scene.get(id);
        drag={p,id:editing&&a?id:null,nx:a?.x,ny:a?.y,tx,ty,pointer:e.pointerId};moved=false;
      }
    });
    register(vp,'pointermove',e=>{
      if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,at(e));
      if(pinch&&pointers.size>=2){
        const d=pinchData(),next=clamp(pinch.z*d.d/pinch.d,.12,3),ratio=next/pinch.z;
        tx=d.mx-(pinch.mx-pinch.tx)*ratio;ty=d.my-(pinch.my-pinch.ty)*ratio;z=next;camera();return;
      }
      if(!drag||e.pointerId!==drag.pointer)return;
      const p=pointers.get(e.pointerId),dx=p.x-drag.p.x,dy=p.y-drag.p.y;
      if(!moved&&Math.hypot(dx,dy)<4)return;
      moved=true;if(!vp.hasPointerCapture(e.pointerId))vp.setPointerCapture(e.pointerId);
      vp.classList.add('sc-dragging');
      if(drag.id){const a=scene.get(drag.id);a.dragging=true;a.x=Math.round((drag.nx+dx/z)*10)/10;a.y=Math.round((drag.ny+dy/z)*10)/10;place(a);a.edges.forEach(edge);}
      else{tx=drag.tx+dx;ty=drag.ty+dy;camera();}
    });
    function finish(e,cancel){
      if(!pointers.has(e.pointerId))return;
      pointers.delete(e.pointerId);
      if(moved)preventClick=performance.now()+100;
      const movedNode=drag?.pointer===e.pointerId&&drag.id&&moved?scene.get(drag.id):null;
      if(movedNode)movedNode.dragging=false;
      if(cancel&&movedNode){movedNode.x=drag.nx;movedNode.y=drag.ny;place(movedNode);movedNode.edges.forEach(edge);}
      if(pinch&&pointers.size===1){
        const [pointer,p]=pointers.entries().next().value;drag={pointer,p,id:null,tx,ty};pinch=null;
      }else if(!pointers.size){vp.classList.remove('sc-dragging');drag=null;pinch=null;moved=false;}
      if(movedNode&&!cancel){movedNode.custom=true;opts.onMove?.(movedNode.n.id,movedNode.x,movedNode.y);}
    }
    register(vp,'pointerup',e=>finish(e,false));register(vp,'pointercancel',e=>finish(e,true));register(vp,'lostpointercapture',e=>finish(e,true));
    register(vp,'pointerleave',e=>{if(!vp.hasPointerCapture(e.pointerId))finish(e,true);});
    register(vp,'wheel',e=>{
      e.preventDefault();const k=e.deltaMode===1?16:e.deltaMode===2?vp.clientHeight:1;
      if(e.ctrlKey||e.metaKey){const p=at(e);zoom(Math.exp(-clamp(e.deltaY*k,-100,100)*.009),p.x,p.y);}
      else{tx-=(e.shiftKey?e.deltaY:e.deltaX)*k;ty-=(e.shiftKey?0:e.deltaY)*k;camera();}
    },{passive:false});
    register(document,'keydown',keyboard);
    register(vp,'focusin',e=>{const n=e.target.closest('.sc-choice');if(n&&n.matches(':focus-visible'))choose(n.closest('.sc-node').dataset.nodeId);});
    function resize(){
      if(!vp.clientWidth||!vp.clientHeight)return;
      arrange();scene.forEach(place);edges.forEach(edge);applyVisible();
      const size={w:vp.clientWidth,h:vp.clientHeight};
      if(!viewportSize){
        const previous=cameras.get(container);
        if(previous?.scope===scope&&Math.abs(previous.w-size.w)<1&&Math.abs(previous.h-size.h)<1){setCamera(previous);}
        else fit(true);
        hasCamera=true;
      }else if(size.w!==viewportSize.w||size.h!==viewportSize.h){
        tx+=(size.w-viewportSize.w)/2;ty+=(size.h-viewportSize.h)/2;camera();
      }
      viewportSize=size;
    }
    resize();
    const obs=new ResizeObserver(resize);obs.observe(vp);
    if(document.fonts)document.fonts.ready.then(()=>{if(!destroyed){ownerRows.forEach(state=>{state.width=0;});resize();}});
    select(opts.selectedId);
    return {
      destroy(){if(destroyed)return;destroyed=true;controller.abort();obs.disconnect();if(hasCamera&&viewportSize)cameras.set(container,getCamera());outer.remove();},
      select,getCamera,setCamera,zoomIn:()=>zoom(1.22),zoomOut:()=>zoom(1/1.22),fit:()=>fit(),focus
    };
  }
  window.SOPStudioCanvas={mount,nodeSize,canUseShortcuts};
})();
