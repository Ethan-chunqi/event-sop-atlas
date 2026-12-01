(() => {
  'use strict';

  const ns = 'http://www.w3.org/2000/svg';
  const tones = { plan:'#65988b', host:'#719db8', side:'#72a996', booth:'#c39a63' };
  const symbols = {
    plan:'M5 4h14v16H5z M8 8h8 M8 12h8 M8 16h5',
    host:'M3 20h18 M5 20V8l7-4 7 4v12 M9 11v4 M15 11v4',
    side:'M3 19h18 M5 19V8h14v11 M4 8l2-4h12l2 4 M8 12h8',
    decision:'M12 2.8 21.2 12 12 21.2 2.8 12z M12 7.7v5.8 M12 16v.1',
    sheet:'M5 3h9l5 5v13H5z M14 3v5h5 M8.5 12h7 M8.5 16h5'
  };
  // Each clickable node opens the relevant route. Decisions describe scope, independent of the current workbook.
  const nodes = [
    ['plan','拟定活动方案','plan','plan'],
    ['host','参加主办方活动','host','host'],
    ['side','自办边会','side','side','side'],
    ['fund','是否出资赞助？','host','decision'],
    ['stand','是否设自有展台？','host','decision'],
    ['attend','仅参会','host','sheet','attend','不出资赞助，仅参会'],
    ['sponsor','赞助 · 无展台','host','sheet','sponsor','出资赞助，不设自有展台'],
    ['booth','赞助 · 有展台','booth','sheet','booth','出资赞助，并设自有展台'],
    ['design','展台设计','booth','sheet','booth'],
    ['game','展台游戏设计','booth','sheet','booth'],
    ['assets','展台物料','booth','sheet','booth'],
    ['budget','确定方案与预算','side','plan','side'],
    ['venue','订场地','side','sheet','side'],
    ['sales','拉赞助','side','sheet','side'],
    ['guests','邀请嘉宾','side','sheet','side']
  ];
  const focusStages = {
    design:'host-booth-2', game:'host-booth-3', assets:'host-booth-5',
    budget:'plan-1', venue:'venue-1', sales:'sponsor-1', guests:'guest-1'
  };
  function make(tag, style, text) {
    const n = document.createElement(tag);
    if (style) n.className = style;
    if (text) n.textContent = text;
    return n;
  }
  function svg(tag, attrs) {
    const n = document.createElementNS(ns,tag);
    Object.entries(attrs).forEach(([key,value]) => n.setAttribute(key,value));
    return n;
  }
  function icon(name) {
    const n=svg('svg',{viewBox:'0 0 24 24',class:'rm-icon','aria-hidden':'true'});
    n.append(svg('path',{d:symbols[name]})); return n;
  }

  // Coordinates are centers. Desktop branches spread horizontally; on phones the workstreams use parallel vertical spines.
  function layout(width, compact) {
    const r={};
    function place(id,x,y,w,h=46){r[id]={x:x*width,y,w,h};}
    if (compact) {
      const w = width;
      place('plan', .5,33,142,44);
      place('host', .29,107,Math.min(160,w*.53),44);
      place('side', .795,107,Math.min(119,w*.37),44);
      place('fund', .29,178,Math.min(155,w*.52),44);
      place('budget', .795,178,Math.min(120,w*.37),44);
      place('attend', .13,262,Math.min(83,w*.24),44);
      place('stand', .445,262,Math.min(147,w*.36),50);
      place('sponsor', .145,344,Math.min(103,w*.27),48);
      place('booth', .47,344,Math.min(112,w*.29),48);
      ['design','game','assets'].forEach((id,i)=>place(id,.415,416+i*60,Math.min(132,w*.38),44));
      ['venue','sales','guests'].forEach((id,i)=>place(id,.836,247+i*59,Math.min(105,w*.30),42));
      return {r,h:580};
    }
    place('plan',.5,47,174,54);
    place('host',.308,143,Math.min(191,width*.22),52);
    place('side',.801,143,Math.min(172,width*.19),52);
    place('fund',.308,225,Math.min(169,width*.20),48);
    place('budget',.801,225,Math.min(175,width*.21),48);
    place('attend',.115,320,Math.min(134,width*.145),47);
    place('stand',.419,320,Math.min(178,width*.215),48);
    place('sponsor',.214,419,Math.min(150,width*.165),48);
    place('booth',.506,419,Math.min(151,width*.17),48);
    ['design','game','assets'].forEach((id,i)=>place(id,.30+i*.167,510,Math.min(151,width*.153),45));
    ['venue','sales','guests'].forEach((id,i)=>place(id,.681+i*.118,320,Math.min(119,width*.108),47));
    return {r,h:553};
  }
  function mount(container,onChoose,getContacts) {
    const outer=make('section','rm-map');
    outer.setAttribute('aria-label','主会参会、赞助和自办边会的工作路线');
    const scroll=make('div','rm-scroll'), frame=make('div','rm-frame');
    const drawing=svg('svg',{class:'rm-connectors','aria-hidden':'true',focusable:'false'});
    const nodeLayer=make('div','rm-node-layer'),labels=make('div','rm-label-layer');
    const hint=make('div','rm-hint','主办方活动和自办边会可以同时筹备。点击带文档图标的节点进入对应 SOP。');
    frame.append(drawing,labels,nodeLayer);scroll.append(frame);outer.append(scroll,hint);container.replaceChildren(outer);
    const tiles=new Map();
    nodes.forEach(([id,title,tone,symbol,route,detail])=>{
      const n=make(route?'button':'div','rm-node rm-'+tone+' rm-'+symbol+'-node');
      n.dataset.rmId=id;
      if(route){
        n.type='button';n.dataset.route=route;
        n.setAttribute('aria-label',(detail||title)+'，进入'+({side:'自办边会',booth:'有展台赞助',sponsor:'无展台赞助',attend:'仅参会'})[route]+' SOP');
        n.title=n.getAttribute('aria-label');
        const stageId=focusStages[id];
        if(stageId)n.dataset.stageId=stageId;
        n.addEventListener('click',()=>stageId?onChoose(route,stageId):onChoose(route));
      }
      const words=make('span','rm-words'), titleEl=make('span','rm-title',title);
      words.append(titleEl);
      if(getContacts && ['design','game','assets','venue','sales','guests'].includes(id)){
        const pair=getContacts(focusStages[id])?.[0];
        if(pair){
          const name=Array.isArray(pair[1])?pair[1].join(' 或 '):pair[1];
          const hint=(id==='guests'?'KOL · ':'')+name;
          words.append(make('small','rm-person',hint));
          n.setAttribute('aria-label',n.getAttribute('aria-label')+'，'+pair[0]+'找'+name);
          n.title=pair[0]+'找'+name;
        }
      }
      n.append(icon(symbol),words);
      if(route&&symbol!=='sheet')n.append(icon('sheet'));
      tiles.set(id,n);nodeLayer.append(n);
    });
    let priorWidth=0;
    function draw(){
      const width=frame.clientWidth;
      if(!width||width===priorWidth)return;
      priorWidth=width;const compact=width<760;
      const {r,h}=layout(width,compact);
      outer.classList.toggle('rm-compact',compact);frame.style.height=h+'px';
      drawing.setAttribute('viewBox','0 0 '+width+' '+h);
      drawing.replaceChildren();labels.replaceChildren();
      const defs=svg('defs',{});
      for(const [name,stroke] of Object.entries(tones)){
        const m=svg('marker',{id:'rm-arrow-'+name,viewBox:'0 0 8 8',refX:6,refY:4,markerWidth:5.7,markerHeight:5.7,orient:'auto',markerUnits:'userSpaceOnUse'});
        m.append(svg('path',{d:'M1 1 6 4 1 7',fill:'none',stroke,'stroke-width':1.7,'stroke-linecap':'round','stroke-linejoin':'round'}));defs.append(m);
      }
      drawing.append(defs);
      for(const [id,{x,y,w,h:height}] of Object.entries(r)){
        Object.assign(tiles.get(id).style,{left:(x-w/2)+'px',top:(y-height/2)+'px',width:w+'px',height:height+'px'});
      }
      function path(d,tone,to,from){
        const n=svg('path',{d,fill:'none',stroke:tones[tone],'stroke-width':1.8,'stroke-linecap':'round','stroke-linejoin':'round'});
        if(to){n.setAttribute('marker-end','url(#rm-arrow-'+tone+')');n.dataset.to=to;n.dataset.from=from;}
        drawing.append(n);
      }
      function mark(text,x,y,tone){
        const label=make('span','rm-edge-label rm-'+tone,text);
        label.style.left=x+'px';label.style.top=y+'px';labels.append(label);
      }
      function branch(from,to,tone,answer){
        const a=r[from],b=r[to],x=a.x,y=a.y+a.h/2+1,ex=b.x,ey=b.y-b.h/2-2;
        const bend=(y+ey)/2,dir=Math.sign(ex-x),rad=Math.min(8,Math.abs(ex-x)/2,(ey-y)/4);
        const line=dir?'M '+x+' '+y+' V '+(bend-rad)+' Q '+x+' '+bend+' '+(x+dir*rad)+' '+bend+' H '+(ex-dir*rad)+' Q '+ex+' '+bend+' '+ex+' '+(bend+rad)+' V '+ey:'M '+x+' '+y+' V '+ey;
        path(line,tone,to,from);
        if(answer)mark(answer,(x+ex)/2,bend,tone);
      }
      function spine(from,children,tone,spineX){
        const start=r[from],first=r[children[0]],last=r[children[children.length-1]];
        const y0=start.y+start.h/2+1,bend=Math.min(y0+13,first.y-10);
        path('M '+start.x+' '+y0+' V '+(bend-5)+' Q '+start.x+' '+bend+' '+(start.x-5)+' '+bend+' H '+(spineX+5)+' Q '+spineX+' '+bend+' '+spineX+' '+(bend+5)+' V '+last.y,tone);
        children.forEach(id=>{
          const b=r[id];path('M '+spineX+' '+b.y+' H '+(b.x-b.w/2-2),tone,id,from);
        });
      }
      branch('plan','host','host');branch('plan','side','side');
      branch('host','fund','host');branch('fund','attend','host','否');branch('fund','stand','host','是');
      branch('stand','sponsor','host','否');branch('stand','booth','booth','是');
      branch('side','budget','side');
      if(compact){
        spine('budget',['venue','sales','guests'],'side',width*.656);
        spine('booth',['design','game','assets'],'booth',width*.17);
      }else{
        ['venue','sales','guests'].forEach(id=>branch('budget',id,'side'));
        ['design','game','assets'].forEach(id=>branch('booth',id,'booth'));
      }
    }
    const observer=new ResizeObserver(draw);observer.observe(frame);draw();
    return ()=>{observer.disconnect();if(outer.parentElement===container)outer.remove();};
  }
  window.SOPRouteMap={mount};
})();
