(() => {
  'use strict';
  const model=window.SOPStudioModel;
  const sizes={width:172,height:66,column:224,row:91};
  const routeColors={overview:'neutral',side:'side',attend:'host',sponsor:'host',booth:'booth',interview:'guest'};
  const NS='http://www.w3.org/2000/svg';
  function el(tag,cls,text){
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(text!==undefined)node.textContent=text;
    return node;
  }
  function svg(tag,attrs){
    const node=document.createElementNS(NS,tag);
    for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
    return node;
  }

  // Lay out the projected DAG, with a separate group of rows for each event.
  function layout(person,events,mobile,viewportWidth,collapsed){
    const nodes=[],records=new Map(),edges=[];
    const cardWidth=mobile?Math.max(172,Math.min(302,viewportWidth-82)):sizes.width;
    let nextY=44;
    function add(id,title,x,y,kind,parents,tone,extra={}){
      if(mobile){
        if(kind==='event'&&nodes.length>1)nextY+=15;
        const indent=kind==='person'?0:kind==='event'?8:16;
        x=(viewportWidth-cardWidth)/2+cardWidth/2+indent;
        y=nextY;nextY+=kind==='task'?78:76;
      }
      const node={id,title,x,y,parents,tone,width:cardWidth,height:sizes.height};
      nodes.push(node);records.set(id,{...extra,kind,node});
      for(const p of parents)edges.push({from:p,to:id,tone});
      return node;
    }
    const firstY=mobile?150:48;
    const root=add('person',person.name,96,mobile?48:firstY+(events.length-1)*sizes.row/2,'person',[],'root');
    const occupied=new Map();
    events.forEach((event,index)=>{
      const byId=new Map(event.nodes.map(n=>[n.id,n]));
      const incoming=new Map(),children=new Map(event.nodes.map(n=>[n.id,[]]));
      const order=[],rank=new Map(),tree=new Map(event.nodes.map(n=>[n.id,[]])),roots=[];
      for(const task of event.nodes){
        const parents=[...new Set(task.parents||[])].filter(id=>byId.has(id));
        incoming.set(task.id,parents);
        for(const id of parents)children.get(id).push(task.id);
        if(!parents.length){order.push(task.id);roots.push(task.id);}
      }
      const pending=new Map([...incoming].map(([id,parents])=>[id,parents.length]));
      for(let i=0;i<order.length;i++){
        const id=order[i],parents=incoming.get(id);
        const main=parents.reduce((best,p)=>best===null||rank.get(p)>rank.get(best)?p:best,null);
        rank.set(id,main===null?1:rank.get(main)+1);
        if(main!==null)tree.get(main).push(id);
        for(const child of children.get(id)){
          pending.set(child,pending.get(child)-1);
          if(pending.get(child)===0)order.push(child);
        }
      }
      const rows=new Map(),stack=[...roots].reverse(),walk=[];
      let nextRow=0;
      while(stack.length){
        const id=stack.pop(),kids=tree.get(id);walk.push(id);
        if(!kids.length)rows.set(id,nextRow++);
        for(let i=kids.length-1;i>=0;i--)stack.push(kids[i]);
      }
      for(const id of walk.reverse())if(!rows.has(id))rows.set(id,rows.get(tree.get(id)[0]));
      const tone=routeColors[event.scope]||'neutral',eventId='event-'+index;
      const eventX=mobile?96:96+sizes.column;
      const eventNode=add(eventId,event.title,eventX,firstY+index*sizes.row,'event',[root.id],tone,{event});
      if(mobile){eventNode.ownerCaption=event.nodes.length+' 项任务';if(collapsed.has(event.scope))return;}
      const ids=new Map(order.map((id,i)=>[id,'task-'+index+'-'+i]));
      // Compress each column independently. The initial view can show every event even if
      // a later step in the first event branches into many tasks.
      const levels=new Map();
      for(const id of order){
        const depth=rank.get(id);
        if(!levels.has(depth))levels.set(depth,[]);levels.get(depth).push(id);
      }
      const top=new Map();
      for(const [depth,level] of levels){
        level.sort((a,b)=>rows.get(a)-rows.get(b));
        const start=occupied.get(depth)||0;
        level.forEach((id,i)=>top.set(id,firstY+(start+i)*sizes.row));
        occupied.set(depth,start+level.length);
      }
      for(const id of order){
        const task=byId.get(id),parents=incoming.get(id),partners=task.coOwners||[];
        const node=add(ids.get(id),task.title,eventX+rank.get(id)*sizes.column,top.get(id),
          'task',parents.length?parents.map(p=>ids.get(p)):[eventId],tone,{event,task});
        node.ownerIds=partners.map(p=>p.id);
        if(!partners.length)node.ownerCaption=task.branchTitle||'';
      }
    });
    return {nodes,edges,records};
  }

  function connectors(world,graph,mobile){
    const group=svg('svg',{class:'pp-lines','aria-hidden':'true',width:1,height:1});
    world.prepend(group);
    const half=sizes.width/2,tracks=[];
    const left=Math.min(...graph.nodes.map(n=>n.x-n.width/2));
    for(const edge of graph.edges){
      const source=graph.records.get(edge.from),target=graph.records.get(edge.to);
      const a=source.node,b=target.node;
      let d;
      if(mobile){
        if(b.y-a.y<90){
          const y1=a.y+a.height/2,y2=b.y-b.height/2,mid=(y1+y2)/2;
          d='M '+a.x+' '+y1+' C '+a.x+' '+mid+' '+b.x+' '+mid+' '+b.x+' '+y2;
        }else{
          let i=tracks.findIndex(end=>end<=a.y);if(i<0)i=tracks.length;
          tracks[i]=b.y;
          const lane=left-7-Math.min(i,6)*4;
          d='M '+(a.x-a.width/2)+' '+a.y+' H '+lane+' V '+b.y+' H '+(b.x-b.width/2);
        }
      }else{
        const x1=a.x+half,x2=b.x-half,mid=(x1+x2)/2;
        if(b.x-a.x<=sizes.column+1){
          d='M '+x1+' '+a.y+' C '+mid+' '+a.y+' '+mid+' '+b.y+' '+x2+' '+b.y;
        }else{
          // Pass between rows when an upstream task connects across several columns.
          const y=a.y+(b.y>=a.y?1:-1)*sizes.row/2;
          d='M '+x1+' '+a.y+' H '+(x1+21)+' V '+y+' H '+(x2-21)+' V '+b.y+' H '+x2;
        }
      }
      const path=svg('path',{d,class:'pp-line pp-tone-'+edge.tone});
      path.dataset.from=edge.from;path.dataset.to=edge.to;group.append(path);
    }
  }

  function mount(container,{personId,openTask,inspectTask}={}){
    const board=el('section','pp-board'),head=el('header','pp-head');
    let mark=el('span','pp-avatar');
    const ident=el('div','pp-person'),name=el('h2','pp-name'),jobTitle=el('span','pp-job-title'),role=el('p','pp-role'),summary=el('div','pp-summary');
    const stats=el('span','pp-stats'),legend=el('span','pp-legend','@ 为共同负责人');
    const byline=el('div','pp-byline');byline.append(name,jobTitle);ident.append(byline,role);summary.append(stats,legend);head.append(mark,ident,summary);
    const filters=el('div','pp-filters');filters.setAttribute('role','group');filters.setAttribute('aria-label','筛选活动路线');
    const surface=el('div','pp-surface');board.setAttribute('aria-label','个人任务脑图');
    board.append(head,filters,surface);container.replaceChildren(board);
    const controller=new AbortController();
    let handle=null,selection=null,person=null,events=[],records=null,compact=null,layoutWidth=0,scheduled=false,disposed=false;
    const collapsed=new Set();
    const scopeName=()=>JSON.stringify(['personal',personId,selection,compact]);

    function selectEvent(scope){
      const restoreAll=scope===null&&collapsed.size>0;
      if(selection===scope&&!restoreAll)return;
      const refocus=filters.contains(document.activeElement);
      selection=scope;if(scope)collapsed.delete(scope);else collapsed.clear();
      drawFilters();drawGraph();
      if(refocus)filters.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
    }
    function drawFilters(){
      filters.replaceChildren();filters.hidden=events.length<2;
      if(filters.hidden)return;
      for(const event of [{scope:null,title:'全部路线'},...events]){
        const b=el('button','pp-filter',event.title);b.type='button';
        b.setAttribute('aria-pressed',String(event.scope===selection));
        if(event.scope!==null){
          const count=el('span','pp-filter-count',String(event.nodes.length));count.setAttribute('aria-hidden','true');b.append(count);
          b.title=event.title+'，'+event.nodes.length+' 项任务';
        }
        b.onclick=()=>selectEvent(event.scope);filters.append(b);
      }
    }
    function activate(id){
      const record=records?.get(id);
      if(record?.kind==='task')openTask?.(record.event.scope,record.task.id);
      else if(record?.kind==='event'){
        if(compact){
          const scope=record.event.scope;
          const refocus=surface.contains(document.activeElement);
          if(collapsed.has(scope))collapsed.delete(scope);else collapsed.add(scope);
          drawGraph(handle.getCamera());
          if(refocus){
            const event=[...surface.querySelectorAll('[data-personal-kind=event]')].find(node=>node.dataset.sourceScope===scope);
            event?.querySelector('.sc-choice').focus({preventScroll:true});
          }
        }else selectEvent(record.event.scope);
      }
      else if(record?.kind==='person')selectEvent(null);
    }
    function frame(graph,previous){
      const cam=handle.getCamera();
      handle.setCamera({...cam,depthLimit:graph.nodes.length});
      if(previous?.scope===cam.scope){handle.setCamera({...previous,depthLimit:graph.nodes.length});return;}
      if(compact){
        handle.setCamera({...cam,depthLimit:graph.nodes.length,z:1,tx:0,ty:3});
        return;
      }
      handle.fit();
      const full=handle.getCamera();
      if(full.z>=.8)return;
      const z=Math.min(1.02,Math.max(.82,(surface.clientWidth-48)/(sizes.column*3+sizes.width))),margin=26;
      handle.setCamera({...full,z,tx:margin-(96-sizes.width/2)*z,ty:margin-(48-sizes.height/2)*z});
    }
    function drawGraph(previous=null){
      handle?.destroy();handle=null;records=null;
      if(!person||!events.length){
        const empty=el('div','pp-empty');
        empty.append(el('strong','',person?'还没有指派任务':'人员库暂无成员'),
          el('p','',person?'在活动脑图中把任务指派给'+person.name+'后，任务会显示在这里。':'请先在人员库中添加一位成员。'));
        surface.replaceChildren(empty);return;
      }
      const subset=selection?events.filter(e=>e.scope===selection):events;
      board.classList.toggle('pp-mobile',compact);
      layoutWidth=surface.clientWidth;
      const graph=layout(person,subset,compact,layoutWidth,collapsed);records=graph.records;
      handle=window.SOPStudioCanvas.mount(surface,{
        graph:{scope:scopeName(),nodes:graph.nodes},people:model.people(),editing:false,onActivate:activate,ownersLabel:'共同负责人'
      });
      // This graph has its own event grouping and its own links. Reuse the board's camera and keyboard navigation.
      connectors(surface.querySelector('.sc-world'),graph,compact);
      const hint=surface.querySelector('.sc-hint span');if(hint)hint.textContent=(compact?'上下拖动':'拖动画布')+' · 点任务回到原图';
      for(const cell of surface.querySelectorAll('.sc-node')){
        const rec=records.get(cell.dataset.nodeId),b=cell.querySelector('.sc-choice');
        cell.dataset.personalKind=rec.kind;
        if(rec.kind==='task'){
          cell.dataset.sourceId=rec.task.id;cell.dataset.sourceScope=rec.event.scope;
          const collaboration=(rec.task.coOwners||[]).map(p=>p.name).join('、');
          const label=[rec.event.title,rec.task.branchTitle,rec.task.title,collaboration?'共同负责 '+collaboration:'',
            rec.task.output?'交付物 '+rec.task.output:''].filter(Boolean).join(' · ');
          b.title=label+' · 回到原节点';b.setAttribute('aria-label',rec.task.title+'，回到'+rec.event.title+'原节点'+(collaboration?'，共同负责 '+collaboration:''));
          if(inspectTask&&rec.event.scope!=='overview'){
            const sheet=el('button','pp-sheet');sheet.type='button';sheet.title='查看工作单';sheet.setAttribute('aria-label','查看'+rec.task.title+'工作单');
            const icon=svg('svg',{viewBox:'0 0 20 20','aria-hidden':'true'});icon.append(svg('path',{d:'M5 2.5h7l3.5 3.5v11.5H5z M12 2.5v4h3.5 M7.6 10h5.3m-5.3 3h4'}));sheet.append(icon);
            sheet.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')e.stopPropagation();});
            sheet.addEventListener('pointerdown',e=>e.stopPropagation());cell.append(sheet);
          }
        }else if(rec.kind==='event'){
          cell.dataset.sourceScope=rec.event.scope;
          if(compact){const open=!collapsed.has(rec.event.scope);b.setAttribute('aria-expanded',String(open));b.title=(open?'收起':'展开')+rec.event.title;}
          else b.title='查看'+rec.event.title+'的个人任务';
        }else{
          b.title='查看全部活动路线';
          b.querySelector('.sc-emblem')?.replaceWith(window.SOPStudioPeople.avatar(person,'pp-node-avatar'));
        }
      }
      frame(graph,previous);
    }
    surface.addEventListener('click',e=>{
      if(e.defaultPrevented)return;
      const cell=e.target.closest('.sc-node');if(!cell)return;
      const record=records?.get(cell.dataset.nodeId);
      if(e.target.closest('.pp-sheet')&&record?.kind==='task')inspectTask?.(record.event.scope,record.task.id);
      else if(e.target.closest('.sc-choice'))activate(cell.dataset.nodeId);
    },{signal:controller.signal});

    function refresh(){
      if(disposed)return;
      const previous=handle?.getCamera(),data=personId?model.personal(personId):null;
      person=data?.person||null;events=(data?.events||[]).filter(e=>e.nodes.length);
      if(!events.some(e=>e.scope===selection))selection=null;
      if(person){
        model.applyPersonColor(board,person);
        const portrait=window.SOPStudioPeople.avatar(person,'pp-avatar');
        mark.replaceWith(portrait);mark=portrait;
        name.textContent=person.name;
        jobTitle.textContent=person.jobTitle||'';jobTitle.hidden=!person.jobTitle;
        role.textContent=person.role||'';role.title=person.role||'';role.hidden=!person.role||person.role===person.jobTitle;
      }
      head.hidden=!person;
      const total=events.reduce((n,event)=>n+event.nodes.length,0);
      stats.textContent=events.length+' 条路线 · '+total+' 项任务';
      legend.hidden=!events.some(event=>event.nodes.some(n=>n.coOwners?.length));
      compact=surface.clientWidth<620;drawFilters();drawGraph(previous);
    }
    function schedule(){
      if(scheduled||disposed)return;
      scheduled=true;queueMicrotask(()=>{scheduled=false;refresh();});
    }
    window.addEventListener('sop-studio-change',schedule,{signal:controller.signal});
    const resize=new ResizeObserver(()=>{
      if(disposed||!surface.clientWidth)return;
      const next=surface.clientWidth<620;
      if(next!==compact){compact=next;drawGraph();}
      else if(compact&&handle&&Math.abs(surface.clientWidth-layoutWidth)>1)drawGraph(handle.getCamera());
    });
    refresh();resize.observe(surface);
    return ()=>{disposed=true;controller.abort();resize.disconnect();handle?.destroy();board.remove();};
  }
  window.SOPPersonal={mount};
})();
