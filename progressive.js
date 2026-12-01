(() => {
  'use strict';

  const svgNS = 'http://www.w3.org/2000/svg';
  const desktopBox = { width: 162, height: 86, xGap: 64, yPitch: 128, margin: 29 };
  const mobileBox = { width: 108, height: 70, xGap: 32, yPitch: 119, margin: 17 };
  const palette = {
    plan: ['#19665d','#e4f4ed','#71b09c'], sponsor: ['#915436','#f9eae0','#d2a185'],
    venue: ['#446b9e','#e9f0fa','#9db8db'], guest: ['#765595','#f2ebf7','#bfa6d4'],
    material: ['#866019','#fbf1d8','#cdb474'], comms: ['#2c7189','#e3f2f6','#83b8c9'],
    onsite: ['#984b5a','#f9e9ed','#cd98a4'], close: ['#536e3f','#edf3e4','#a6bc90'],
    'host-plan': ['#19665d','#e4f4ed','#71b09c'], 'host-attend': ['#345f9a','#e8f0fb','#8facd2'],
    'host-sponsor': ['#90562e','#fbecdd','#d9a87b'], 'host-booth': ['#4c7039','#edf5e7','#92b583'],
    'host-run': ['#704f8a','#f3ecf7','#b49ac5']
  };
  const layers = ['起草方案','核准预算','确认启动','并行对接','落实资源','筹备就位','细化执行','制作与审核','到货交接','现场联排','开门执行','撤场留证','并行验收','归档复盘'];
  const branchOrder=['sponsor','venue','material','comms','guest','plan','onsite','close','host-plan','host-attend','host-sponsor','host-booth','host-run'];
  const iconPaths = {
    next:'M4 12h15m-6-6 6 6-6 6', all:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
    reset:'M4.5 9a8 8 0 1 1-.1 6M4.5 4.5V9h4.7',plus:'M12 5v14m-7-7h14',minus:'M5 12h14',
    sheet:'M6 3h8l4 4v14H6zm7 0v5h5M9 12h6m-6 4h6',left:'m14 6-6 6 6 6',right:'m10 6 6 6-6 6',
    drag:'M12 3v18M3 12h18M9 6l3-3 3 3m-6 12 3 3 3-3M6 9l-3 3 3 3m12-6 3 3-3 3'
  };
  const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
  function element(tag,cls,txt){
    const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;
  }
  function svg(tag,attrs){
    const n=document.createElementNS(svgNS,tag);for(const [key,value] of Object.entries(attrs))n.setAttribute(key,value);return n;
  }
  function icon(name){
    const n=svg('svg',{class:'pg-icon',viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.7,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true});
    n.append(svg('path',{d:iconPaths[name]}));return n;
  }
  function model(branches){
    const nodes=new Map(), depth=new Map();
    branches.forEach(b=>b.stages.forEach(s=>nodes.set(s.id,{s,b,prev:new Set(),next:new Set()})));
    function link(a,b){if(nodes.has(a)&&nodes.has(b)&&a!==b){nodes.get(a).next.add(b);nodes.get(b).prev.add(a)}}
    for(const [id,{s}] of nodes){(s.needs||[]).forEach(a=>link(a,id));(s.next||[]).forEach(b=>link(id,b))}
    const roots=[...nodes.keys()].filter(id=>!nodes.get(id).prev.size);
    const q=[...roots],waiting=new Map([...nodes].map(([id,n])=>[id,n.prev.size]));
    roots.forEach(id=>depth.set(id,0));
    for(let i=0;i<q.length;i++){
      const id=q[i];
      for(const dest of nodes.get(id).next){
        depth.set(dest,Math.max(depth.get(dest)||0,depth.get(id)+1));
        waiting.set(dest,waiting.get(dest)-1);if(!waiting.get(dest))q.push(dest);
      }
    }
    const ranks=new Map();
    for(const id of q){
      const d=depth.get(id);if(!ranks.has(d))ranks.set(d,[]);ranks.get(d).push(id);
    }
    for(const ids of ranks.values())ids.sort((a,b)=>branchOrder.indexOf(nodes.get(a).b.id)-branchOrder.indexOf(nodes.get(b).b.id));
    return {nodes,depth,roots,ranks};
  }
  function roundedLine(points){
    let out='M '+points[0][0]+' '+points[0][1];
    for(let i=1;i<points.length-1;i++){
      const [x,y]=points[i],p=points[i-1],n=points[i+1];
      const previous=Math.hypot(x-p[0],y-p[1]),next=Math.hypot(n[0]-x,n[1]-y);
      if(previous<1||next<1)continue;
      const r=Math.min(previous/2,next/2,9);
      out+=' L '+(x-(x-p[0])*r/previous)+' '+(y-(y-p[1])*r/previous)+' Q '+x+' '+y+' '+(x+(n[0]-x)*r/next)+' '+(y+(n[1]-y)*r/next);
    }
    const last=points.at(-1);return out+' L '+last[0]+' '+last[1];
  }
  function mount(container,{branches,openStage,focusBranchId,focusStageId}){
    const {nodes,roots,depth,ranks}=model(branches);
    const hostRoute=branches.some(b=>b.id==='host-plan');
    const expanded=new Map();
    let visible=new Set(),positions=new Map(),W=0,H=0,z=1,x=0,y=0,selected=null;
    let previousSize=null,painted=false,followingBranch=null;
    let vertical=false,box=desktopBox;
    const disposable=new AbortController();
    function on(target,type,fn,opts={}){target.addEventListener(type,fn,{...opts,signal:disposable.signal})}
    function button(cls,name,label,fn,iconName,iconOnly=false){
      const b=element('button',cls);b.type='button';b.dataset.pgAction=name;
      if(iconName)b.append(icon(iconName));if(!iconOnly)b.append(document.createTextNode(label));b.title=label;b.setAttribute('aria-label',label);b.addEventListener('click',fn);return b;
    }

    const shell=element('div','pg-map');
    const toolbar=element('div','pg-toolbar'),status=element('div','pg-status'),actions=element('div','pg-actions');
    const count=element('span','pg-count'),statusLabel=element('span','pg-status-label','可见节点');
    status.setAttribute('aria-live','polite');status.append(count,statusLabel);
    const nextButton=button('pg-action pg-primary','next','展开下一层',expandNext,'next');
    const allButton=button('pg-action','all','展开全图',expandAll,'all');
    const resetButton=button('pg-action','reset','重新开始',()=>{followingBranch=null;start(false);render('start',roots[0])},'reset');
    actions.append(nextButton,allButton,resetButton);toolbar.append(status,actions);
    const vp=element('div','pg-viewport'),world=element('div','pg-world');vp.tabIndex=0;
    vp.setAttribute('aria-label','依赖脑图画布。方向键平移，加减键缩放；也可使用 Tab 键遍历节点。');
    vp.append(world);
    const footer=element('div','pg-footer'),guide=element('span','pg-guide'),zoom=element('div','pg-zoom');
    guide.append(icon('drag'),document.createTextNode('拖动画布 · 点击节点展开后续'));
    const value=element('output','pg-scale');
    const zoomOut=button('pg-zoom-btn','zoom-out','缩小',()=>zoomAt(z/1.2),'minus',true),zoomIn=button('pg-zoom-btn','zoom-in','放大',()=>zoomAt(z*1.2),'plus',true);
    const fit=button('pg-zoom-btn','fit','适应画布',fitAll,'all',true);
    zoom.append(zoomOut,value,zoomIn,fit);footer.append(guide,zoom);shell.append(toolbar,vp,footer);container.replaceChildren(shell);

    function addEdge(a,b){if(!expanded.has(a))expanded.set(a,new Set());expanded.get(a).add(b)}
    function start(showIntro){
      expanded.clear();selected=null;
      if(showIntro){
        for(const [id,n] of nodes)if(depth.get(id)<4)for(const b of n.next)addEdge(id,b);
      }
    }
    function revealPredecessors(ids){
      const seen=new Set();
      function trace(id){
        if(seen.has(id))return;
        seen.add(id);
        for(const parent of nodes.get(id).prev){addEdge(parent,id);trace(parent)}
      }
      ids.forEach(trace);
    }
    function showBranch(branchId){
      const target=branches.find(b=>b.id===branchId);
      if(!target?.stages.length)return null;
      revealPredecessors(target.stages.map(s=>s.id));
      return target.stages.find(s=>s.id!==roots[0])?.id||target.stages[0].id;
    }
    function layerTitle(rank){
      if(!hostRoute)return layers[rank]||'后续交付';
      const items=ranks.get(rank).filter(id=>visible.has(id)).map(id=>nodes.get(id));
      if(items.length===1)return items[0].s.title;
      const names=[...new Set(items.map(n=>n.b.title))];
      return names.length===1?names[0]+'并行':names.join(' · ');
    }
    function collect(){
      visible=new Set(roots);const q=[...roots];
      for(let i=0;i<q.length;i++)for(const n of expanded.get(q[i])||[]){if(!visible.has(n)){visible.add(n);q.push(n)}}
    }
    function hiddenFromVisible(){
      const edges=[];
      for(const id of visible)for(const to of nodes.get(id).next)if(!visible.has(to))edges.push([id,to]);
      return edges;
    }
    function expandNext(){
      const hidden=hiddenFromVisible();if(!hidden.length)return;
      const rank=Math.min(...hidden.map(([,id])=>depth.get(id)));
      const group=hidden.filter(([,id])=>depth.get(id)===rank);
      group.forEach(([a,b])=>addEdge(a,b));
      const focus=group.map(([,id])=>id);
      render('step',focus[Math.floor(focus.length/2)]);
    }
    function expandAll(){
      for(const [id,n] of nodes)for(const to of n.next)addEdge(id,to);
      render('all');
    }
    function fullyExpanded(id){
      const outgoing=nodes.get(id).next,opened=expanded.get(id);
      return outgoing.size>0&&Boolean(opened)&&[...outgoing].every(to=>opened.has(to));
    }
    function toggle(id){
      const n=nodes.get(id);selected=id;
      if(!n.next.size){openStage(id);return}
      if(fullyExpanded(id)){expanded.delete(id);render('collapse',id)}
      else{
        const newlyOpened=[...n.next].filter(to=>!expanded.get(id)?.has(to));
        n.next.forEach(to=>addEdge(id,to));
        const nearest=newlyOpened.sort((a,b)=>depth.get(a)-depth.get(b))[0];
        render('step',nearest);
      }
    }
    function fitRatio(){return Math.min((vp.clientWidth-16)/W,(vp.clientHeight-16)/H,1.16)}
    function minZoom(){return Math.max(.045,Math.min(.3,fitRatio()))}
    function paint(){
      const vw=vp.clientWidth,vh=vp.clientHeight;
      if(!W||!vw||!vh)return;
      const marginX=Math.min(95,vw*.3),marginY=Math.min(68,vh*.3);
      x=clamp(x,Math.min(0,marginX-W*z),Math.max(0,vw-marginX));
      y=clamp(y,Math.min(0,marginY-H*z),Math.max(0,vh-marginY));
      world.style.transform='translate('+x+'px,'+y+'px) scale('+z+')';
      value.value=Math.round(z*100)+'%';zoomIn.disabled=z>=1.999;zoomOut.disabled=z<=minZoom()+.001;
    }
    function zoomAt(newZoom,cx=vp.clientWidth/2,cy=vp.clientHeight/2){
      const nz=clamp(newZoom,minZoom(),2),ratio=nz/z;
      x=cx-(cx-x)*ratio;y=cy-(cy-y)*ratio;z=nz;paint();
    }
    function fitAll(){
      z=Math.max(.045,fitRatio());x=(vp.clientWidth-W*z)/2;y=(vp.clientHeight-H*z)/2;paint();
    }
    function startCamera(){
      const minReadable=vertical?.79:.72;
      z=Math.min(1.12,Math.max(minReadable,fitRatio()));
      x=vertical||W*z<vp.clientWidth?(vp.clientWidth-W*z)/2:3;
      y=vertical&&H*z>vp.clientHeight?2:(vp.clientHeight-H*z)/2;paint();
    }
    function frameNode(id,mode){
      const p=positions.get(id);if(!p)return startCamera();
      const cx=p.x+box.width/2,cy=p.y+box.height/2,vw=vp.clientWidth,vh=vp.clientHeight;
      if(mode==='focus'){
        z=vw<560?.86:Math.max(.88,Math.min(1.1,fitRatio()));
        x=vw*(vertical?.5:.38)-cx*z;y=vh*(vertical?.36:.47)-cy*z;
      }else{
        const left=x+p.x*z,right=left+box.width*z;
        if(right>vw-24)x=vw-Math.min(30,vw*.08)-(p.x+box.width)*z;
        else if(left<18)x=18-p.x*z;
        if(y+(p.y+box.height)*z>vh-14)y=vertical?vh-20-(p.y+box.height)*z:vh*.51-cy*z;
        else if(y+p.y*z<15)y=vertical?17-p.y*z:vh*.51-cy*z;
        if(W*z<=vw)x=(vw-W*z)/2;
        if(H*z<=vh)y=(vh-H*z)/2;
      }
      paint();
    }
    function measure(){
      vertical=vp.clientWidth<620;box=vertical?mobileBox:desktopBox;
      shell.classList.toggle('pg-vertical',vertical);
      const columns=[...new Set([...visible].map(id=>depth.get(id)))].sort((a,b)=>a-b);
      const index=new Map(columns.map((r,i)=>[r,i]));positions=new Map();
      for(const rank of columns){
        const ids=ranks.get(rank).filter(id=>visible.has(id));
        ids.forEach((id,i)=>{
          const slot=i-(ids.length-1)/2;
          positions.set(id,{slot,col:index.get(rank)});
        });
      }
      const minSlot=Math.min(...[...positions.values()].map(p=>p.slot)),maxSlot=Math.max(...[...positions.values()].map(p=>p.slot));
      const edges=[];
      for(const from of visible)for(const to of nodes.get(from).next)if(visible.has(to))edges.push({from,to,a:positions.get(from),b:positions.get(to)});
      // Route links that span intermediate columns through clear tracks above or below the nodes.
      const tracks={top:[],bottom:[]};
      for(const e of edges.filter(e=>e.b.col-e.a.col>1).sort((a,b)=>(b.b.col-b.a.col)-(a.b.col-a.a.col))){
        const side=e.a.slot+e.b.slot<=0?'top':'bottom',lanes=tracks[side];
        let slot=lanes.findIndex(ranges=>ranges.every(([lo,hi])=>hi<e.a.col||lo>e.b.col));
        if(slot<0){slot=lanes.length;lanes.push([])}
        lanes[slot].push([e.a.col,e.b.col]);e.track=slot;e.side=side;
      }
      const crossPad=vertical?34:58;
      const crossStart=crossPad+(tracks.top.length?tracks.top.length*13+15:0);
      const crossEnd=crossStart+(maxSlot-minSlot)*box.yPitch+(vertical?box.width:box.height);
      const primarySize=vertical?box.height:box.width;
      for(const p of positions.values()){
        const primary=box.margin+p.col*(primarySize+box.xGap);
        const cross=crossStart+(p.slot-minSlot)*box.yPitch;
        p.x=vertical?cross:primary;p.y=vertical?primary:cross;
      }
      const primaryTotal=box.margin*2+columns.length*primarySize+(columns.length-1)*box.xGap;
      const crossTotal=crossEnd+(vertical?13:30)+(tracks.bottom.length?tracks.bottom.length*13+12:0);
      W=vertical?crossTotal:primaryTotal;H=vertical?primaryTotal:crossTotal;
      for(const e of edges)if(e.side)e.via=e.side==='top'?crossStart-16-e.track*13:crossEnd+16+e.track*13;
      return {columns,edges};
    }
    function drawEdge(e,svgLayer,appearing){
      const {a,b,from,to}=e,c=palette[nodes.get(to).b.id]||palette.plan;
      const start=vertical?a.y+box.height:a.x+box.width,end=(vertical?b.y:b.x)-3;
      const aCross=vertical?a.x+box.width/2:a.y+box.height/2,bCross=vertical?b.x+box.width/2:b.y+box.height/2;
      const project=(primary,cross)=>vertical?[cross,primary]:[primary,cross];
      let d;
      if(e.side){
        const offset=vertical?8+(e.track%3)*3:15+(e.track%3)*7;
        const leave=start+offset,enter=end-offset;
        d=roundedLine([[start,aCross],[leave,aCross],[leave,e.via],[enter,e.via],[enter,bCross],[end,bCross]].map(([p,cross])=>project(p,cross)));
      }else{
        const mid=(start+end)/2;
        d='M '+project(start,aCross).join(' ')+' C '+[project(mid,aCross),project(mid,bCross),project(end,bCross)].map(p=>p.join(' ')).join(' ');
      }
      const path=svg('path',{d,fill:'none',stroke:c[2],'stroke-width':e.side?1.5:2,'stroke-linecap':'round','marker-end':'url(#pg-tip-'+nodes.get(to).b.id+')','data-pg-from':from,'data-pg-to':to,pathLength:1});
      if(appearing)path.classList.add('pg-appearing');svgLayer.append(path);
    }
    function render(mode,focus){
      const active=document.activeElement?.closest('[data-pg-stage]');
      const activeId=active?.dataset.pgStage,activeAction=active?document.activeElement.dataset.pgAction:null;
      const oldVisible=visible;
      collect();
      if(!visible.size)return;
      const animate=painted&&['step','all'].includes(mode);
      const {columns,edges}=measure();world.replaceChildren();world.style.width=W+'px';world.style.height=H+'px';
      const lines=svg('svg',{class:'pg-edges',width:W,height:H,'aria-hidden':'true'}),defs=svg('defs',{});
      for(const branch of branches){
        const marker=svg('marker',{id:'pg-tip-'+branch.id,viewBox:'0 0 8 8',refX:7,refY:4,markerWidth:5,markerHeight:5,orient:'auto'});
        marker.append(svg('path',{d:'M1 1 7 4 1 7',fill:'none',stroke:(palette[branch.id]||palette.plan)[2],'stroke-width':1.4,'stroke-linecap':'round','stroke-linejoin':'round'}));defs.append(marker);
      }
      lines.append(defs);edges.forEach(e=>drawEdge(e,lines,animate&&(!oldVisible.has(e.from)||!oldVisible.has(e.to))));world.append(lines);
      columns.forEach((rank,col)=>{
        const l=element('div','pg-layer');
        l.style.left=(vertical?2:box.margin+col*(box.width+box.xGap))+'px';
        l.style.top=(vertical?box.margin+col*(box.height+box.xGap)+box.height/2-9:12)+'px';
        l.style.width=(vertical?30:box.width)+'px';
        const name=layerTitle(rank);l.title=name;
        l.append(element('span','pg-layer-num',String(rank+1).padStart(2,'0')),element('span','pg-layer-name',name));world.append(l);
      });
      for(const [id,p] of positions){
        const {s,b,prev,next}=nodes.get(id),isExpanded=fullyExpanded(id),missing=[...prev].filter(a=>!visible.has(a));
        const tile=element('article','pg-node');tile.dataset.pgStage=id;
        tile.classList.toggle('pg-appearing',animate&&!oldVisible.has(id));
        tile.classList.toggle('is-start',roots.includes(id));tile.classList.toggle('is-expanded',isExpanded);
        tile.classList.toggle('is-frontier',!isExpanded&&next.size>0);tile.classList.toggle('is-leaf',!next.size);
        tile.classList.toggle('is-selected',selected===id||followingBranch===b.id);
        const [ink,tint,line]=palette[b.id]||palette.plan;
        Object.assign(tile.style,{left:p.x+'px',top:p.y+'px',width:box.width+'px',height:box.height+'px'});
        tile.style.setProperty('--pg-ink',ink);tile.style.setProperty('--pg-tint',tint);tile.style.setProperty('--pg-line',line);
        const label=next.size?(isExpanded?'收起下游':'展开下游'):'打开工作单';
        const main=button('pg-node-main','toggle','',()=>toggle(id));main.setAttribute('aria-label',s.title+'，'+label);
        main.title=s.title+' · '+label+(missing.length?'，另有上游：'+missing.map(a=>nodes.get(a).s.title).join('、'):'');
        if(next.size)main.setAttribute('aria-expanded',String(isExpanded));
        const kind=element('span','pg-node-kind');
        kind.append(element('span','pg-kind-label',b.title));
        const contacts=s.contacts||[];
        if(contacts.length){
          const people=[...new Set(contacts.flatMap(([,names])=>names))];
          const short=people.length===1?'找 '+people[0]:people.length+' 位对接人';
          const full=contacts.map(([scope,names])=>scope+'：'+[names].flat().join(' 或 ')).join('，');
          kind.classList.add('pg-with-contact');
          kind.append(element('span','pg-contact-label',short));
          main.title+='。'+full;
          main.setAttribute('aria-label',s.title+'，'+full+'，'+label);
        }else if(missing.length)kind.append(element('span','pg-prereq',' · 另有上游'));
        main.append(kind,element('strong','pg-node-title',s.title));
        const foot=element('div','pg-node-foot');
        if(next.size){
          const more=button('pg-toggle','branch-toggle','下游 '+next.size,()=>toggle(id),isExpanded?'minus':'plus');
          more.setAttribute('aria-label',s.title+'，'+label+' '+next.size+' 项');more.setAttribute('aria-expanded',String(isExpanded));foot.append(more);
        }else foot.append(element('span','pg-end','流程终点'));
        const sheet=button('pg-sheet','sheet','工作单',()=>openStage(id),'sheet');sheet.setAttribute('aria-label','打开'+s.title+'工作单');foot.append(sheet);
        tile.append(main,foot);world.append(tile);
      }
      count.textContent=visible.size+' / '+nodes.size;
      nextButton.disabled=allButton.disabled=visible.size===nodes.size;resetButton.disabled=visible.size===roots.length;
      if(mode==='all')fitAll();else if(mode==='intro'||mode==='start')startCamera();else frameNode(focus,mode);
      if(activeId&&activeAction){
        const restore=[...world.querySelectorAll('[data-pg-stage]')].find(n=>n.dataset.pgStage===activeId);
        restore?.querySelector('[data-pg-action="'+activeAction+'"]')?.focus({preventScroll:true});
      }
      painted=true;
    }
    const pointers=new Map();
    let origin=null,drag=false,blockedUntil=0;
    function base(){
      const [a,b=a]=[...pointers.values()];if(!a){origin=null;return}
      origin={x,y,z,mx:(a.x+b.x)/2,my:(a.y+b.y)/2,len:Math.hypot(a.x-b.x,a.y-b.y)||1};
    }
    function point(e){const r=vp.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
    on(vp,'pointerdown',e=>{
      if(e.button!==0&&e.pointerType==='mouse')return;
      if(!pointers.size)drag=false;pointers.set(e.pointerId,point(e));base();
    });
    on(vp,'pointermove',e=>{
      if(!pointers.has(e.pointerId)||!origin)return;
      pointers.set(e.pointerId,point(e));const [a,b=a]=[...pointers.values()];
      const mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
      if(!drag&&pointers.size===1&&Math.hypot(mx-origin.mx,my-origin.my)<5)return;
      drag=true;vp.classList.add('is-dragging');
      if(!vp.hasPointerCapture(e.pointerId))vp.setPointerCapture(e.pointerId);
      z=pointers.size>1?clamp(origin.z*Math.hypot(a.x-b.x,a.y-b.y)/origin.len,minZoom(),2):origin.z;
      x=mx-(origin.mx-origin.x)*z/origin.z;y=my-(origin.my-origin.y)*z/origin.z;paint();
    });
    function end(e){
      if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);
      if(drag)blockedUntil=performance.now()+180;
      base();if(!pointers.size)vp.classList.remove('is-dragging');
    }
    for(const name of ['pointerup','pointercancel','lostpointercapture'])on(vp,name,end);
    on(vp,'pointerleave',e=>{if(!vp.hasPointerCapture(e.pointerId))end(e)});
    on(vp,'click',e=>{if(performance.now()<blockedUntil){e.preventDefault();e.stopPropagation()}},{capture:true});
    on(vp,'wheel',e=>{
      e.preventDefault();
      if(e.ctrlKey||e.metaKey){const p=point(e);zoomAt(z*Math.exp(-.012*clamp(e.deltaY,-26,26)),p.x,p.y)}
      else if(e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)){x-=e.shiftKey?e.deltaY:e.deltaX;paint()}
      else{if(H*z>vp.clientHeight)y-=e.deltaY;else x-=e.deltaY;paint()}
    },{passive:false});
    on(vp,'keydown',e=>{
      if(e.target!==vp)return;
      const moves={ArrowRight:[-60,0],ArrowLeft:[60,0],ArrowUp:[0,60],ArrowDown:[0,-60]};
      if(moves[e.key]){e.preventDefault();x+=moves[e.key][0];y+=moves[e.key][1];paint()}
      else if(['+','=','-','0'].includes(e.key)){e.preventDefault();if(e.key==='0')fitAll();else zoomAt(z*(e.key==='-'?1/1.2:1.2))}
    });
    on(world,'focusin',e=>{
      if(!painted||!e.target.matches(':focus-visible'))return;
      const id=e.target.closest('[data-pg-stage]')?.dataset.pgStage;
      if(id)frameNode(id,'keyboard');
    });
    const stageFocus=nodes.has(focusStageId)?focusStageId:null;
    start(!focusBranchId&&!stageFocus);
    let focus=null;
    if(stageFocus){revealPredecessors([stageFocus]);focus=stageFocus}
    else if(focusBranchId){followingBranch=focusBranchId;focus=showBranch(focusBranchId)}
    selected=focus;
    render(focus?'focus':'intro',focus);
    const observer=new ResizeObserver(()=>{
      const size=[vp.clientWidth,vp.clientHeight];if(!size[0]||!size[1])return;
      if(previousSize&&size.some((n,i)=>n!==previousSize[i])){
        if(vertical!==(size[0]<620))render(selected&&visible.has(selected)?'focus':'intro',selected);
        else if(selected&&visible.has(selected))frameNode(selected,'focus');else startCamera();
      }else if(!previousSize){if(focus)frameNode(focus,'focus');else startCamera()}
      previousSize=size;
    });
    observer.observe(vp);
    return ()=>{observer.disconnect();disposable.abort();if(shell.parentElement===container)shell.remove()};
  }
  window.SOPProgressMap={mount};
})();
