(() => {
  'use strict';

  const storageKey = 'event-sop-atlas.studio.v1';
  const scopes = ['overview', 'side', 'attend', 'sponsor', 'booth', 'interview'];
  const routes = scopes.filter(s => s !== 'overview');
  const routeTitles=Object.freeze({
    side:'自办边会',booth:'作为赞助商参会（有展位）',sponsor:'作为赞助商参会（无展位）',
    attend:'仅参会',interview:'国外新闻采访'
  });
  const clone = value => JSON.parse(JSON.stringify(value));
  const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const unique = list => [...new Set(list)];
  const seededPeople = [
    ['evan', 'Evan', '方案牵头、场地与现场总控、VIP 用户权益、车队与车辆贴标对接、KOL 关系维护', '#087F79'],
    ['kevin', 'Kevin', '预算申请', '#4769C6'],
    ['joyce', 'Joyce', '财务发放预算、核对赞助回款', '#37905A'],
    ['kai', 'KAI Steven', '拉赞助与商务洽谈', '#CC761F'],
    ['rowen', 'Rowen', '品牌物料与设备对接', '#80892D'],
    ['nevel', 'Nevel', '设计对接', '#9358BE'],
    ['loren', 'Loren', 'KOL 活动线上宣发、KOL 关系维护、赞助方传播资源对接', '#C74E8C'],
    ['jay', 'Jay', '官推预告、现场播报、会后回顾、海报制作', '#2D96BC'],
    ['javen', 'Javen', '制作活动邀请视频、交付线上发布素材', '#527A83'],
    ['ethan', 'Ethan', '展台游戏设计、海报制作、VIP 用户权益、KOL 邀请函模板、嘉宾 Luma 报名与素材、KOL 关系维护、Luma 签到权限、会后 KOC 铺量', '#C04C46'],
    ['sergey', 'Sergey', '国外新闻采访受访人', '#536F94'],
    ['will', 'Will', '', '#397AA1'],
    ['part-time', '兼职 1', '活动场地预订协助、入口验票', '#4779AE'],
    ['part-time-2', '兼职 2', '', '#CE6348'],
    ['part-time-3', '兼职 3', '', '#B68A25'],
    ['part-time-4', '兼职 4', '', '#8C68AC'],
    ['part-time-5', '兼职 5', '', '#429266'],
    ['part-time-6', '兼职 6', '', '#C65384']
  ].map(([id,name,role,color]) => ({ id,name,role,color }));
  const seededId = new Map(seededPeople.map(p => [p.name,p.id]));
  seededId.set('兼职','part-time');
  const confirmedAliases={kai:['KAI Steven','KAI','Steven'],loren:['Loren']};
  const normalizeName=value=>String(value||'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
  const aliasKeys=new Map(Object.entries(confirmedAliases).flatMap(([id,names])=>names.map(name=>[normalizeName(name),id])));
  const templatePersonId = name => seededId.get(name) || aliasKeys.get(normalizeName(name));
  const seededColor = new Map(seededPeople.map(p => [p.id,p.color]));
  const profileFields=['displayName','jobTitle','avatar'];
  function directoryKey(person,roster) {
    const records=window.SOP_PERSON_PROFILES;
    if(!records)return null;
    const direct=person.profileId || person.id;
    if(has(records,direct))return direct;
    const name=normalizeName(person.name),candidate=aliasKeys.get(name);
    if(!candidate||!has(records,candidate))return null;
    // A short first name on a custom record is insufficient to identify a coworker.
    const alias=normalizeName(person.displayName),role=person.role||'';
    const corroborated=candidate==='kai'
      ? name==='kai steven'||(alias!==name && aliasKeys.get(alias)==='kai')||/商务|拉赞助|销售|sales/i.test(role)
      : /KOL|线上宣发|传播资源/i.test(role);
    if(!corroborated)return null;
    const conflict=roster.some(other=>other.id!==person.id && (
      other.id===candidate||other.profileId===candidate||aliasKeys.get(normalizeName(other.name))===candidate
    ));
    return conflict?null:candidate;
  }
  function relativeAvatar(value) {
    const path=value.split(/[?#]/,1)[0];
    return !!path && !/^(?:\/|[a-z][a-z\d+.-]*:)/i.test(path) && !/[\\\x00-\x1f\x7f]/.test(value);
  }
  function profileText(key,value) {
    const text=typeof value==='string' ? value.trim() : '';
    return key==='avatar' && text && !relativeAvatar(text) ? '' : text;
  }
  function profiledPerson(person,roster) {
    const key=directoryKey(person,roster),directory=key&&window.SOP_PERSON_PROFILES[key],record={...person};
    if(key){
      record.directoryId=key;
      if(confirmedAliases[key])record.aliases=confirmedAliases[key];
      if(directory.avatar)record.directoryAvatar=directory.avatar;
    }
    for(const key of ['department','larkJobTitle','profileLabel']) {
      if(directory?.[key]) record[key]=directory[key];
    }
    for(const key of profileFields) {
      const value=has(person,key) ? person[key] : directory?.[key];
      if(value!==undefined) record[key]=profileText(key,value);
    }
    if(!record.avatar && confirmedAliases[key] && directory?.avatar)record.avatar=directory.avatar;
    return record;
  }
  const isColor = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
  const channels = color => color.slice(1).match(/../g).map(hex => parseInt(hex,16));
  const toHex = rgb => '#' + rgb.map(v => Math.round(v).toString(16).padStart(2,'0')).join('').toUpperCase();

  function allocatePersonColor(id, people) {
    const used = people.filter(p=>isColor(p.color)).map(p=>channels(p.color));
    let hash = 2166136261;
    for (const c of id) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619) >>> 0;
    let best, bestDistance = -1;
    // Pick a reproducible color with the greatest separation from existing assignees.
    for (let i=0; i<96 || bestDistance<=0; i++) {
      hash = (Math.imul(hash,1664525) + 1013904223) >>> 0;
      const rgb = [16,8,0].map(shift => 32 + Math.floor(((hash >>> shift) & 255) * 0.74));
      if (Math.max(...rgb)-Math.min(...rgb)<48) continue;
      const distance = used.reduce((closest,[r,g,b]) => Math.min(closest,
        2*(r-rgb[0])**2 + 4*(g-rgb[1])**2 + 3*(b-rgb[2])**2),Infinity);
      if (distance>bestDistance) {best=rgb;bestDistance=distance;}
    }
    return toHex(best);
  }
  function fillPersonColors(people) {
    for (const p of people) {
      if (!isColor(p.color)) p.color = seededColor.get(p.id);
    }
    // Old saves did not store colors. ID order makes migration independent of roster order.
    const missing = people.filter(p=>!p.color).sort((a,b)=>a.id.localeCompare(b.id,'en'));
    for (const p of missing) p.color = allocatePersonColor(p.id,people);
  }
  function applyPersonColor(element,person) {
    const color = isColor(person?.color) ? person.color : seededColor.get(person?.id) || '#667684';
    const rgb = channels(color);
    element.style.setProperty('--person-color',color);
    element.style.setProperty('--person-tint',toHex(rgb.map(v=>255*0.88 + v*0.12)));
    element.style.setProperty('--person-ink',toHex(rgb.map(v=>v*0.44)));
    return element;
  }

  function emptyNode(id, title, parents = []) {
    return { id,title,details:'',ownerIds:[],parents,x:null,y:null,width:null,height:null };
  }
  function defaultOverview() {
    const rows = [
      ['plan','拟定活动方案',null,'plan',null,null,['evan'],'明确参与目标、规模与预算，自办边会和参加主办方活动可同时筹备。'],
      ['host','参加主办方活动','plan','host',null,null,[],'确定参会目标，再判断是否出资购买主办方权益。'],
      ['side','自办边会','plan','side','side',null,['evan'],'从方案、预算开始，组织自己的场地、赞助和嘉宾邀约。'],
      ['fund','是否出资赞助？','host','host',null,null,[],'比较普通参会与向主办方出资赞助的收益和成本。'],
      ['stand','是否设自有展台？','fund','host',null,null,[],'确认赞助包是否含展位、搭建费用与现场人员安排。','是'],
      ['attend','仅参会','fund','host','attend',null,[],'不出资赞助，仅参会。','否'],
      ['sponsor','赞助 · 无展台','stand','host','sponsor',null,[],'向主办方出资，按约定使用权益和入场名额。','否'],
      ['booth','赞助 · 有展台','stand','booth','booth',null,[],'向主办方出资，并设置自己的展台。','是'],
      ['design','展台设计','booth','booth','booth','host-booth-2',['nevel'],'确定展台视觉、点位图和设计稿。'],
      ['game','展台游戏设计','booth','booth','booth','host-booth-3',['ethan'],'明确玩法、规则和奖品机制。'],
      ['assets','展台物料','booth','booth','booth','host-booth-5',['rowen','nevel'],'核对品牌物料和制作文件，完成打样、生产与清点。'],
      ['budget','确定方案与预算','side','side','side','plan-1',['evan','kevin','joyce'],'Evan 牵头方案，预算申请找 Kevin，获批后的发放找财务 Joyce。'],
      ['venue','活动场地预订','budget','side','side','venue-2',['evan','part-time','rowen'],'场地负责人锁定预订，兼职协助预订和入口验票，设备对接人确认供应商服务。'],
      ['sales','合作项目方赞助','budget','side','side','sponsor-1',['kai','loren'],'商务对接人洽谈赞助金额与合作条件，传播对接人确认双方的渠道和排期。签约后，现金回款交财务核对。'],
      ['guests','活动嘉宾','budget','side','side','guest-work',[],'嘉宾名单确定后，Ethan 对接 Luma 报名和素材海报，Loren、Evan、Ethan 共同维护 KOL 关系。'],
      ['brand','品牌物料','budget','side','side','brand-brief',['rowen'],'Rowen 统筹库存调拨和新制需求，按活动需要选择出库仓、制作物品并跟进规格与验收。'],
      ['kol','KOL 活动线上宣发','budget','side','side','kol-1',['loren'],'Loren 统筹线上宣发，按活动需要选择赞助方联合宣发、签约 KOL 或互动 KOL 渠道。'],
      ['vip','VIP 用户权益','budget','side','side','vip-1',['evan','ethan'],'找 Evan 和 Ethan 共同确认 VIP 用户权益、领取条件和现场兑现安排。'],
      ['interview','国外新闻采访','plan','neutral','interview',null,[],'确认海外媒体邀约，准备提纲，由 Sergey 接受采访，再跟进报道刊发。']
    ];
    return rows.map(([id,title,parent,tone,route,stageId,owners,details,edgeLabel]) => {
      const n = emptyNode(id,title,parent ? [parent] : []);
      Object.assign(n,{tone,details,ownerIds:owners});
      if (route) n.route = route;
      if (stageId) n.stageId = stageId;
      if (edgeLabel) n.edgeLabel = edgeLabel;
      return n;
    });
  }
  function templateBranches(scope) {
    if(scope==='side') return window.SOP_BRANCHES;
    if(scope==='interview') return window.SOP_INTERVIEW_BRANCHES;
    return window.SOP_HOST_BRANCHES;
  }
  function defaultGraph(scope) {
    if(scope==='overview') return {scope,nodes:defaultOverview()};
    const side = scope==='side';
    const hostPath = window.SOP_HOST_PATHS[scope];
    const branches = templateBranches(scope);
    const included = hostPath ? new Set(hostPath) : null;
    const nodes = [];
    for(const b of branches) {
      for(const stage of b.stages) {
        if(included && !included.has(stage.id)) continue;
        const n = emptyNode(stage.id,stage.title,stage.needs.filter(id=>!included || included.has(id)));
        n.stageId = stage.id;
        if(stage.optional===true) n.optional=true;
        if(stage.foldChildren===true) n.foldChildren=true;
        if(stage.ownerCaption) n.ownerCaption=stage.ownerCaption;
        if(stage.optionalParents) n.optionalParents=[...stage.optionalParents];
        n.tone = side ? 'side' : scope === 'interview' ? 'neutral' : b.id === 'host-booth' ? 'booth' : 'host';
        n.details = ['负责岗位：'+stage.owner,'交付物：'+stage.output].join('\n');
        n.ownerIds = unique((stage.contacts || []).flatMap(([,names])=>[names].flat()).map(templatePersonId).filter(Boolean));
        nodes.push(n);
      }
    }
    return {scope,nodes};
  }
  function validScope(scope) {
    if(!scopes.includes(scope)) throw new Error('活动路线无效。');
    return scope;
  }
  function checkText(value, label, required = false) {
    if(typeof value !== 'string' || (required && !value.trim())) throw new Error('请填写'+label+'。');
    return value.trim();
  }
  function checkId(id) {
    if(typeof id!=='string'||!id||['__proto__','constructor','prototype'].includes(id)) throw new Error('记录编号无效。');
  }
  function checkList(list,label) {
    if(!Array.isArray(list) || list.some(id=>typeof id!=='string') || unique(list).length!==list.length) throw new Error(label+'格式无效。');
  }
  function checkDimension(value,min,max,label) {
    if(value!==null && (!Number.isFinite(value) || value<min || value>max))
      throw new Error('节点'+label+'应为 '+min+' 至 '+max+' 像素。');
  }
  function personList(state) { return state.people ?? seededPeople; }
  function graphData(state,scope) {
    const saved=state.graphs[validScope(scope)];
    if(saved) return saved;
    const graph=defaultGraph(scope);
    if(state.people) {
      const people=new Set(state.people.map(p=>p.id));
      const byProfile=new Map(state.people.filter(p=>p.profileId).map(p=>[p.profileId,p.id]));
      for(const n of graph.nodes) n.ownerIds=unique(n.ownerIds.map(id=>people.has(id)?id:byProfile.get(id)).filter(Boolean));
    }
    return graph;
  }
  function checkGraph(g,scope,people) {
    if(!g || g.scope!==scope || !Array.isArray(g.nodes)) throw new Error('脑图格式无效。');
    const ids = new Set(g.nodes.map(n=>n.id)), allowed = new Set(people.map(p=>p.id));
    if(ids.size!==g.nodes.length) throw new Error('脑图有重复节点。');
    const indegree = new Map(), children = new Map(g.nodes.map(n=>[n.id,[]]));
    for(const n of g.nodes) {
      checkId(n.id);checkText(n.title,'节点名称',true);checkText(n.details,'节点说明');
      checkList(n.parents,'上游关系');checkList(n.ownerIds,'负责人');
      if(n.optionalParents!==undefined) checkList(n.optionalParents,'按需渠道交接');
      if(n.ownerIds.some(id=>!allowed.has(id))) throw new Error('所选负责人已不存在。');
      if([n.x,n.y].some(v=>v!==null && !Number.isFinite(v))) throw new Error('节点位置无效。');
      checkDimension(n.width,116,520,'宽度');
      checkDimension(n.height,46,320,'高度');
      if(n.route != null && !routes.includes(n.route)) throw new Error('节点目标路线无效。');
      if(n.parents.some(id=>!ids.has(id))) throw new Error('指定的上游节点不存在。');
      indegree.set(n.id,n.parents.length);
      n.parents.forEach(id=>children.get(id).push(n.id));
    }
    const queue = g.nodes.filter(n=>n.parents.length===0).map(n=>n.id);
    for(let i=0;i<queue.length;i++){
      for(const child of children.get(queue[i])) {
        const count = indegree.get(child)-1;indegree.set(child,count);
        if(!count) queue.push(child);
      }
    }
    if(queue.length!==g.nodes.length) throw new Error('这条连接会形成循环，请选择其他上游节点。');
  }
  function canAddDependency(nodes,parentId,childId) {
    if(!nodes.has(parentId)) return false;
    // An edited draft may already run from the intended child back to the parent.
    const pending=[parentId], seen=new Set();
    while(pending.length) {
      const id=pending.pop();
      if(id===childId) return false;
      if(seen.has(id)) continue;
      seen.add(id);
      pending.push(...nodes.get(id).parents);
    }
    return true;
  }
  function addMigratedEdge(nodes,parentId,childId) {
    const child=nodes.get(childId);
    if(child && !child.parents.includes(parentId) && canAddDependency(nodes,parentId,childId)) child.parents.push(parentId);
  }
  function readGraph(scope,state=read()) {
    const graph=clone(graphData(state,scope));
    const nodes=new Map(graph.nodes.map(n=>[n.id,n]));
    for(const n of graph.nodes) {
      if(Array.isArray(n.optionalParents)) {
        n.optionalParents=n.optionalParents.filter(id=>!n.parents.includes(id) && canAddDependency(nodes,id,n.id));
      }
    }
    return graph;
  }
  function extendSavedGraph(graph,template,newIds,people) {
    const nodes=new Map(graph.nodes.map(n=>[n.id,n])), inserted=new Set();
    let next=null;
    for(const n of [...template].reverse()) {
      if(nodes.has(n.id)) {next=nodes.get(n.id);continue;}
      if(!newIds.includes(n.id)) continue;
      const added={...n,parents:[],ownerIds:n.ownerIds.filter(id=>people.has(id))};
      graph.nodes.splice(next ? graph.nodes.indexOf(next) : graph.nodes.length,0,added);
      nodes.set(added.id,added);inserted.add(added.id);next=added;
    }
    // Keep every old edge. First attach new stages to their surviving prerequisites,
    // then connect their outputs to downstream stages when the draft permits it.
    for(const n of template) {
      if(inserted.has(n.id)) n.parents.forEach(parent=>addMigratedEdge(nodes,parent,n.id));
    }
    for(const n of template) {
      if(!inserted.has(n.id)) {
        n.parents.filter(parent=>inserted.has(parent)).forEach(parent=>addMigratedEdge(nodes,parent,n.id));
      }
    }
  }
  function sideTemplateBeforeV8() {
    // Earlier migrations must restore the handoffs that existed in their own release.
    const oldParents={
      'material-1':['venue-3','brand-brief'],
      'kol-1':['plan-3'],
      'kol-2':['kol-1','comms-1'],
      'kol-invite-template':['kol-1']
    };
    const nodes=defaultGraph('side').nodes;
    for(const n of nodes) {
      if(has(oldParents,n.id)) n.parents=oldParents[n.id];
      delete n.optionalParents;
    }
    return nodes;
  }
  function migrateSideWork(state) {
    const people=new Set(personList(state).map(p=>p.id));
    const previousRoles={loren:'KOL 对接',ethan:'展台游戏设计、海报制作'};
    for(const p of state.people || []) {
      if(has(previousRoles,p.id) && p.role===previousRoles[p.id]) p.role=seededPeople.find(person=>person.id===p.id).role;
    }
    if(state.graphs.overview) {
      const graph=state.graphs.overview, template=defaultOverview();
      const guests=graph.nodes.find(n=>n.id==='guests');
      if(guests) {
        guests.ownerIds=guests.ownerIds.filter(id=>id!=='loren');
        if(guests.details==='编排嘉宾与伙伴的邀约名单，KOL 邀约找 Loren。')
          guests.details=template.find(n=>n.id==='guests').details;
      }
      extendSavedGraph(graph,template,['brand','kol','vip'],people);
    }
    if(state.graphs.side) {
      const graph=state.graphs.side;
      for(const n of graph.nodes) {
        if(['guest-1','guest-2','comms-2'].includes(n.id)) n.ownerIds=n.ownerIds.filter(id=>id!=='loren');
      }
      extendSavedGraph(graph,sideTemplateBeforeV8(),['brand-brief','kol-1','kol-2','vip-1','vip-2'],people);
    }
    state.version=3;
  }
  function migrateVipFleet(state) {
    const people=new Set(personList(state).map(p=>p.id));
    const evan=state.people?.find(p=>p.id==='evan');
    if(evan?.role==='方案牵头、场地与现场总控') evan.role=seededPeople.find(p=>p.id==='evan').role;
    const overview=state.graphs.overview, side=state.graphs.side;
    const shortcut=overview?.nodes.find(n=>n.id==='vip');
    if(shortcut?.details==='找 Ethan 确认 VIP 用户权益、领取条件和现场兑现安排。')
      shortcut.details=defaultOverview().find(n=>n.id==='vip').details;
    const detailNodes=side?.nodes.filter(n=>n.id==='vip-1' || n.id==='vip-2') || [];
    for(const n of [shortcut,...detailNodes]) {
      if(n?.ownerIds.length===1 && n.ownerIds[0]==='ethan' && people.has('evan')) n.ownerIds=['evan','ethan'];
    }
    // The fleet is an optional example under the VIP branch. Respect a deleted branch.
    if(detailNodes.some(n=>n.id==='vip-1')) extendSavedGraph(side,defaultGraph('side').nodes,['vip-fleet'],people);
    state.version=4;
  }
  function migrateFleetSteps(state) {
    const side=state.graphs.side;
    const fleet=side?.nodes.find(n=>n.id==='vip-fleet');
    if(fleet) {
      const template=defaultGraph('side').nodes;
      if(fleet.title==='Alpha 车队（示例）') fleet.title=template.find(n=>n.id==='vip-fleet').title;
      fleet.optional=true;
      fleet.foldChildren=true;
      const people=new Set(personList(state).map(p=>p.id));
      extendSavedGraph(side,template,['vip-fleet-rental','vip-fleet-art','vip-fleet-install'],people);
    }
    state.version=5;
  }
  function migrateKolInvitations(state) {
    const ethan=state.people?.find(p=>p.id==='ethan');
    if(ethan?.role==='展台游戏设计、海报制作、VIP 用户权益') ethan.role=seededPeople.find(p=>p.id==='ethan').role;
    const side=state.graphs.side;
    if(side?.nodes.some(n=>n.id==='kol-1')) {
      const people=new Set(personList(state).map(p=>p.id));
      extendSavedGraph(side,sideTemplateBeforeV8(),['kol-invite-template','kol-invite-send'],people);
    }
    state.version=6;
  }
  function migrateInterview(state) {
    const sergey=seededPeople.find(p=>p.id==='sergey');
    if(state.people && !state.people.some(p=>p.id===sergey.id)) {
      const existing=state.people.find(p=>p.name.trim().toLowerCase()==='sergey');
      if(existing) {
        const oldId=existing.id;
        existing.id=sergey.id;
        for(const graph of Object.values(state.graphs)) {
          for(const node of graph.nodes) node.ownerIds=node.ownerIds.map(id=>id===oldId?sergey.id:id);
        }
        if(!existing.role) existing.role=sergey.role;
      } else state.people.push({...sergey});
    }
    if(state.graphs.overview) {
      extendSavedGraph(state.graphs.overview,defaultOverview(),['interview'],new Set(personList(state).map(p=>p.id)));
    }
    state.version=7;
  }
  function migrateSideBranches(state) {
    const priorRoles={
      evan:'方案牵头、场地与现场总控、VIP 用户权益、车队与车辆贴标对接',
      ethan:'展台游戏设计、海报制作、VIP 用户权益、KOL 邀请函模板',
      loren:'KOL 活动线上宣发'
    };
    for(const p of state.people || []) {
      if(has(priorRoles,p.id) && p.role===priorRoles[p.id]) p.role=seededPeople.find(seed=>seed.id===p.id).role;
    }
    const side=state.graphs.side, overview=state.graphs.overview;
    const shortcut=overview?.nodes.find(n=>n.id==='guests');
    const oldGuestLink=shortcut?.route==='side' && shortcut.stageId==='guest-1';
    if(overview) {
      const templates=new Map(defaultOverview().map(n=>[n.id,n]));
      const previousDetails={
        guests:'编排来宾与合作伙伴的邀约名单，逐人确认出席安排。',
        brand:'找 Rowen 确认品牌物料、使用位置与展示要求，交给设计和制作。',
        kol:'找 Loren 确认参与传播的 KOL、发布内容和档期，跟进上线链接。'
      };
      for(const n of overview.nodes) {
        if(has(previousDetails,n.id) && n.details===previousDetails[n.id]) n.details=templates.get(n.id).details;
      }
      if(shortcut?.title==='邀请嘉宾') shortcut.title=templates.get('guests').title;
    }
    if(side) {
      const before=new Map(side.nodes.map(n=>[n.id,n]));
      const additions=[];
      if(before.has('guest-1')) additions.push('guest-work','guest-luma','guest-poster','guest-kol-care');
      if(before.has('brand-brief')) additions.push('brand-stock','brand-warehouse','brand-shenzhen','brand-chengdu','brand-produce','brand-shirt','brand-bag','brand-mascot');
      if(before.has('kol-1')) additions.push('kol-coord','kol-sponsor','kol-signed','kol-interactive');
      const template=defaultGraph('side').nodes;
      // For an existing node, change only the exact previous template parent list below.
      const insertTemplate=template.map(n=>{
        if(before.has(n.id)) return {...n,parents:[]};
        if(n.id==='kol-coord' && before.has('kol-1')) return {...n,parents:[...before.get('kol-1').parents]};
        return n;
      });
      extendSavedGraph(side,insertTemplate,additions,new Set(personList(state).map(p=>p.id)));
      const nodes=new Map(side.nodes.map(n=>[n.id,n]));
      const requiredChanges=[
        ['material-1',['venue-3','brand-brief'],['venue-3','brand-produce']],
        ['kol-1',['plan-3'],['kol-coord']],
        ['kol-2',['kol-1','comms-1'],['kol-coord','comms-1']],
        ['kol-invite-template',['kol-1'],['kol-coord']]
      ];
      for(const [id,oldParents,newParents] of requiredChanges) {
        const n=before.get(id);
        if(n && oldParents.length===n.parents.length && oldParents.every((p,i)=>p===n.parents[i]) &&
            newParents.every(p=>canAddDependency(nodes,p,id))) n.parents=newParents;
      }
      const guestWork=nodes.get('guest-work');
      if(guestWork && !before.has('guest-work')) {
        const owners=oldGuestLink ? shortcut.ownerIds : before.get('guest-1').ownerIds;
        guestWork.ownerIds=[...owners];
      }
      if(!overview && guestWork?.ownerIds.length) {
        const initial=graphData(state,'overview');
        initial.nodes.find(n=>n.id==='guests').ownerIds=[...guestWork.ownerIds];
        state.graphs.overview=initial;
      }
      const followup=nodes.get('kol-2');
      if(followup && !has(followup,'optionalParents')) {
        const channels=template.find(n=>n.id==='kol-2').optionalParents;
        followup.optionalParents=followup.parents.includes('kol-coord') ? channels.filter(id=>nodes.has(id)) : [];
      }
      const registration=nodes.get('comms-1');
      if(registration?.title==='搭建报名入口') registration.title=template.find(n=>n.id==='comms-1').title;
      checkGraph(side,'side',personList(state));
    } else if(oldGuestLink && shortcut.ownerIds.length) {
      const initial=graphData(state,'side');
      initial.nodes.find(n=>n.id==='guest-work').ownerIds=[...shortcut.ownerIds];
      state.graphs.side=initial;
    }
    if(oldGuestLink && (!side || side.nodes.some(n=>n.id==='guest-work'))) shortcut.stageId='guest-work';
    state.version=8;
  }
  function migratePartTimeRole(state) {
    if(!state.people || state.people.some(p=>p.id==='part-time')) return;
    const role=seededPeople.find(p=>p.id==='part-time');
    const existing=state.people.find(p=>p.name.trim()==='兼职' || p.name.trim()===role.name);
    if(!existing) {state.people.push({...role});return;}
    const oldId=existing.id;
    existing.id=role.id;
    if(!existing.role) existing.role=role.role;
    for(const graph of Object.values(state.graphs)) {
      for(const n of graph.nodes) n.ownerIds=n.ownerIds.map(id=>id===oldId?role.id:id);
    }
  }
  function migrateSponsorAndVenue(state) {
    migratePartTimeRole(state);
    const loren=state.people?.find(p=>p.id==='loren');
    if(loren?.role==='KOL 活动线上宣发、KOL 关系维护') loren.role=seededPeople.find(p=>p.id==='loren').role;
    state.version=9;
    if(!state.graphs.side && !state.graphs.overview) return;
    const people=new Set(personList(state).map(p=>p.id));
    const side=graphData(state,'side'), overview=graphData(state,'overview');
    const before=new Map(side.nodes.map(n=>[n.id,n]));
    const root=before.get('sponsor-1'), negotiation=before.get('sponsor-2'), booking=before.get('venue-2');
    const sales=overview.nodes.find(n=>n.id==='sales'), venue=overview.nodes.find(n=>n.id==='venue');
    const shortcuts=new Map(defaultOverview().map(n=>[n.id,n]));
    const salesLink=sales?.route==='side' && sales.stageId==='sponsor-1';
    if(root?.title==='设计赞助权益') root.title=shortcuts.get('sales').title;
    if(salesLink && sales.title==='拉赞助') sales.title=shortcuts.get('sales').title;
    if(salesLink && sales.details==='盘清权益、筛选伙伴并跟进洽谈。') sales.details=shortcuts.get('sales').details;
    if(salesLink && root) {
      // A partial draft can have a custom assignment on only one side of the shortcut.
      const isDefault=n=>n.ownerIds.includes('kai') && n.ownerIds.every(id=>id==='kai' || id==='loren');
      if(isDefault(sales) && !isDefault(root)) sales.ownerIds=[...root.ownerIds];
      else if(isDefault(root) && !isDefault(sales)) root.ownerIds=[...sales.ownerIds];
    }
    for(const n of [salesLink && sales,root,negotiation]) {
      if(n && people.has('loren') && !n.ownerIds.includes('loren')) n.ownerIds.push('loren');
    }
    const template=defaultGraph('side').nodes;
    const byId=new Map(template.map(n=>[n.id,n]));
    if(booking?.title==='锁定场地服务') booking.title=byId.get('venue-2').title;
    if(booking?.details==='负责岗位：场地与采购\n交付物：场地订单与供应商服务单') booking.details=byId.get('venue-2').details;
    const sameBooking=booking && venue?.route==='side' && ['venue-1','venue-2'].includes(venue.stageId);
    if(sameBooking && venue.title==='订场地') venue.title=shortcuts.get('venue').title;
    if(sameBooking && venue.details==='核对场地档期、容量和服务边界。') venue.details=shortcuts.get('venue').details;
    if(booking) {
      const assigned=unique([...booking.ownerIds,...(sameBooking ? venue.ownerIds : [])]);
      booking.ownerIds=unique(['evan','part-time',...assigned]).filter(id=>people.has(id));
      if(sameBooking) {venue.stageId='venue-2';venue.ownerIds=[...booking.ownerIds];}
    }
    const additions=[];
    if(negotiation) additions.push('sponsor-terms');
    if(booking) additions.push('venue-hospitality','venue-display','venue-design','venue-produce','venue-gate-plan','onsite-ticket');
    // The two inbound handoffs below are changed only when the previous template was intact.
    extendSavedGraph(side,template.map(n=>before.has(n.id)?{...n,parents:[]}:n),additions,people);
    const nodes=new Map(side.nodes.map(n=>[n.id,n]));
    const terms=nodes.get('sponsor-terms');
    if(terms && !before.has('sponsor-terms')) terms.ownerIds=[...negotiation.ownerIds];
    for(const [id,oldParent] of [['sponsor-3','sponsor-2'],['onsite-3','onsite-2']]) {
      const n=nodes.get(id), next=byId.get(id)?.parents;
      if(n?.parents.length===1 && n.parents[0]===oldParent && next?.every(p=>canAddDependency(nodes,p,id))) n.parents=[...next];
    }
    checkGraph(side,'side',personList(state));
    state.graphs.side=side;
    state.graphs.overview=overview;
  }
  function migrateFinanceProfiles(state) {
    if(state.people) {
      for(const id of ['will','joyce']) {
        if(state.people.some(p=>p.id===id || p.profileId===id)) continue;
        const local=state.people.find(p=>p.name.trim().toLowerCase()===id);
        if(local) local.profileId=id;
        else if(id==='will') state.people.push({...seededPeople.find(p=>p.id===id)});
      }
    }
    state.version=10;
  }
  function migrateHospitalityOwners(state) {
    const node=state.graphs.side?.nodes.find(n=>n.id==='venue-hospitality');
    if(!node || node.ownerIds.length) return;
    const people=new Set(personList(state).map(p=>p.id));
    node.ownerIds=['evan','rowen'].filter(id=>people.has(id));
  }
  function migrateWarehouseOwners(state) {
    const warehouseIds=new Set(['brand-stock','brand-warehouse','brand-shenzhen','brand-chengdu']);
    const people=new Set(personList(state).map(p=>p.id));
    const owners=['evan','rowen'].filter(id=>people.has(id));
    for(const node of state.graphs.side?.nodes || []) {
      if(warehouseIds.has(node.id) && node.ownerIds.every(id=>id==='rowen')) node.ownerIds=[...owners];
    }
    migrateHospitalityOwners(state);
    state.version=11;
  }
  function migrateNumberedCrew(state) {
    migrateHospitalityOwners(state);
    if(state.people) {
      const slots=seededPeople.filter(p=>/^part-time(?:-|$)/.test(p.id));
      const slotAvatars=new Set(slots.map(p=>window.SOP_PERSON_PROFILES?.[p.id]?.avatar).filter(Boolean));
      const slotName=name=>name.normalize('NFKC').replace(/\s+/g,'');
      const byName=new Map(state.people.map(p=>[slotName(p.name),p]));
      const ids=new Set(state.people.map(p=>p.id));
      const legacy=state.people.find(p=>p.id==='part-time');
      if(legacy && slotName(legacy.name)==='兼职') {
        const available=slots.find(p=>!byName.has(slotName(p.name)));
        if(available) {
          legacy.name=available.name;
          byName.set(slotName(available.name),legacy);
        }
      }
      for(const [index,slot] of slots.entries()) {
        // A saved ID belongs to the person and their assignments, even if their number changed.
        const existing=byName.get(slotName(slot.name));
        if(existing) {
          existing.profileId=slot.id;
          if(existing===legacy && existing.color==='#A15D2F')existing.color=slot.color;
          const savedAvatar=profileText('avatar',existing.avatar);
          if(!savedAvatar || slotAvatars.has(savedAvatar))delete existing.avatar;
          continue;
        }
        let id=slot.id;
        if(ids.has(id)) {
          const base='crew-slot-'+(index+1);
          id=base;
          for(let suffix=2;ids.has(id);suffix++)id=base+'-'+suffix;
        }
        state.people.push(id===slot.id?{...slot}:{...slot,id,profileId:slot.id});
        ids.add(id);
      }
    }
    state.version=12;
  }
  function migrateSideCommunications(state) {
    const seeds=new Map(seededPeople.map(p=>[p.id,p]));
    let videoOwner='javen';
    if(state.people) {
      const person=state.people.find(p=>p.id==='javen' || p.profileId==='javen')
        || state.people.find(p=>normalizeName(p.name)==='javen');
      if(person) {
        videoOwner=person.id;
        if(videoOwner!=='javen')person.profileId='javen';
      } else state.people.push({...seeds.get('javen')});
      const oldRoles={
        jay:'官推宣发、海报制作',
        ethan:'展台游戏设计、海报制作、VIP 用户权益、KOL 邀请函模板、嘉宾 Luma 报名与素材、KOL 关系维护'
      };
      for(const p of state.people) {
        if(has(oldRoles,p.id) && p.role===oldRoles[p.id])p.role=seeds.get(p.id).role;
      }
    }
    const side=state.graphs.side;
    if(side) {
      const people=new Set(personList(state).map(p=>p.id));
      const saved=new Map(side.nodes.map(n=>[n.id,n]));
      const template=defaultGraph('side').nodes;
      const byId=new Map(template.map(n=>[n.id,n]));
      const oldVenueLabels=[
        ['venue-display','场地 Logo 展示','负责岗位：场地对接人\n交付物：Logo 展示点位与规格清单'],
        ['venue-design','设计 KT 板与易拉宝','负责岗位：场地展示设计\n交付物：确认的效果图、屏幕展示稿与印刷文件'],
        ['venue-produce','联系厂家制作','负责岗位：场地展示制作对接\n交付物：制作订单、到场时间与验收记录']
      ];
      for(const [id,title,details] of oldVenueLabels) {
        const n=saved.get(id);
        if(n?.title===title)n.title=byId.get(id).title;
        if(n?.details===details)n.details=byId.get(id).details;
      }
      const material=saved.get('brand-produce');
      if(material && material.ownerIds.length===0)material.ownerIds=byId.get('brand-produce').ownerIds.filter(id=>people.has(id));
      const additions=[];
      if(saved.has('plan-3'))additions.push('social-official','social-before','social-live','social-after','social-koc');
      if(saved.has('vip-1'))additions.push('vip-checkup','vip-checkup-book','vip-checkup-guide','vip-checkup-redeem');
      if(saved.has('guest-luma')) {
        additions.push('guest-invite-video','guest-video-publish');
        if(saved.has('onsite-2') || saved.has('onsite-ticket'))additions.push('onsite-luma-access');
      }
      for(const n of template) {
        if(n.ownerIds.includes('javen'))n.ownerIds=n.ownerIds.map(id=>id==='javen'?videoOwner:id);
      }
      extendSavedGraph(side,template,additions,people);
      checkGraph(side,'side',personList(state));
    }
    state.version=13;
  }
  const newState = ()=>({version:13,people:null,graphs:{}});
  function decode(raw) {
    if(raw===null) return newState();
    const s=JSON.parse(raw);
    if(!s || ![1,2,3,4,5,6,7,8,9,10,11,12,13].includes(s.version) || !s.graphs || typeof s.graphs!=='object' || Array.isArray(s.graphs)) throw new Error('保存版本或格式无法识别。');
    if(s.people!==null && !Array.isArray(s.people)) throw new Error('人员池格式无效。');
    const ps=personList(s);
    ps.forEach(p=>{checkId(p.id);checkText(p.name,'姓名',true);checkText(p.role,'职责')});
    if(new Set(ps.map(p=>p.id)).size!==ps.length) throw new Error('人员池有重复编号。');
    if(s.version===1){
      const kai=s.people?.find(person=>person.id==='kai' && person.name==='KAI');
      if(kai) kai.name='KAI Steven';
      s.version=2;
    }
    if(s.people) fillPersonColors(s.people);
    for(const [scope,g] of Object.entries(s.graphs)) {
      for(const n of g.nodes) {n.width ??= null;n.height ??= null;}
      checkGraph(g,validScope(scope),ps);
    }
    if(s.version===2) migrateSideWork(s);
    if(s.version===3) migrateVipFleet(s);
    if(s.version===4) migrateFleetSteps(s);
    if(s.version===5) {
      migrateKolInvitations(s);
      for(const scope of ['overview','side']) {
        if(s.graphs[scope]) checkGraph(s.graphs[scope],scope,ps);
      }
    }
    if(s.version===6) migrateInterview(s);
    if(s.version===7) migrateSideBranches(s);
    if(s.version===8) migrateSponsorAndVenue(s);
    if(s.version===9) migrateFinanceProfiles(s);
    if(s.version===10) migrateWarehouseOwners(s);
    if(s.version===11) migrateNumberedCrew(s);
    if(s.version===12) migrateSideCommunications(s);
    return s;
  }
  let cache=null, current=newState(), readError=null;
  const past=[],future=[];
  const historyLimit=100;
  function clearHistory() { past.length=0;future.length=0; }
  function read(){
    let raw;
    try { raw=window.localStorage.getItem(storageKey); }
    catch { readError='浏览器无法读取本地存储，编辑尚未保存。';return current; }
    if(raw===cache && !readError) return current;
    clearHistory();
    try { const next=decode(raw);cache=raw;current=next;readError=null; }
    catch { readError='已有的本地脑图无法读取。已保留原始数据，修复或备份后方可保存。'; }
    return current;
  }
  function notify(scope,type) {
    window.dispatchEvent(new CustomEvent('sop-studio-change',{detail:{scope,type}}));
  }
  function persist(raw) {
    try {
      if(window.localStorage.getItem(storageKey)!==cache) {
        clearHistory();
        throw new Error('另一窗口刚刚更新了脑图，请重试本次修改。');
      }
      if(raw===null) window.localStorage.removeItem(storageKey);
      else window.localStorage.setItem(storageKey,raw);
    } catch(e) {
      if(e.name==='QuotaExceededError') throw new Error('本地存储已满，此次修改未保存。');
      throw e;
    }
  }
  function transact(scope,type,run) {
    const working=clone(read());
    if(readError) throw new Error(readError);
    const result = run(working);
    const serialized=JSON.stringify(working);
    if(serialized!==cache) {
      const before=cache;
      persist(serialized);
      past.push({before,after:serialized,scope});
      if(past.length>historyLimit) past.shift();
      future.length=0;
      current=working;cache=serialized;notify(scope,type);
    }
    return result===undefined ? undefined : clone(result);
  }
  function restoreHistory(direction) {
    read();
    if(readError) throw new Error(readError);
    const undo=direction==='undo',from=undo?past:future,to=undo?future:past;
    if(!from.length) return false;
    const entry=from[from.length-1],next=undo?entry.before:entry.after;
    const nextState=decode(next);
    persist(next);
    from.pop();to.push(entry);cache=next;current=nextState;
    notify(entry.scope,direction);return true;
  }
  function getNode(g,id) {
    const n=g.nodes.find(n=>n.id===id);
    if(!n) throw new Error('没有找到这个节点，可能已在另一窗口删除。');
    return n;
  }
  function mutateGraph(scope,type,change) {
    validScope(scope);
    return transact(scope,type,s=>{
      const g=graphData(s,scope);
      const value=change(g,s);
      checkGraph(g,scope,personList(s));
      s.graphs[scope]=g;
      return value;
    });
  }
  function syncShortcutOwners(state,scope,node) {
    if(!node.stageId) return;
    const fromOverview=scope==='overview';
    const otherScope=fromOverview ? node.route : 'overview';
    if(!otherScope) return;
    const other=graphData(state,otherScope);
    const linked=other.nodes.filter(n=>fromOverview
      ? n.id===node.stageId
      : n.route===scope && n.stageId===node.stageId);
    if(!linked.length) return;
    for(const n of linked) n.ownerIds=[...node.ownerIds];
    checkGraph(other,otherScope,personList(state));
    state.graphs[otherScope]=other;
  }
  function patchNode(node,patch) {
    for(const key of ['title','details','ownerIds','parents','x','y','width','height','edgeLabel','tone','route','stageId']){
      if(!has(patch,key)) continue;
      const value=patch[key];
      if(key==='title'||key==='details') node[key]=checkText(value,key==='title'?'节点名称':'节点说明',key==='title');
      else if(['parents','ownerIds'].includes(key)) {checkList(value,key==='parents'?'上游关系':'负责人');node[key]=[...value];}
      else if(value===null && ['route','tone','edgeLabel','stageId'].includes(key)) delete node[key];
      else node[key]=value;
    }
    return node;
  }
  function newId(prefix){
    const id=window.crypto?.randomUUID?.() || (Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));
    return prefix+'-'+id;
  }
  function update(scope,id,patch){
    return mutateGraph(scope,'update',(g,state)=>{
      const n=patchNode(getNode(g,id),patch);
      if(has(patch,'ownerIds')) syncShortcutOwners(state,scope,n);
      return n;
    });
  }
  function add(scope,parentId,patch){
    return mutateGraph(scope,'add',g=>{
      const parent=parentId==null?null:getNode(g,parentId);
      const n=emptyNode(newId('node'),'新节点',parent?[parent.id]:[]);
      if(parent?.tone) n.tone=parent.tone;
      patchNode(n,patch || {});
      g.nodes.push(n);return n;
    });
  }
  function remove(scope,id){
    return mutateGraph(scope,'remove',g=>{
      const n=getNode(g,id);
      for(const child of g.nodes){
        if(child.optionalParents?.includes(id)) child.optionalParents=child.optionalParents.filter(parent=>parent!==id);
        if(child.parents.includes(id)){
          child.parents=unique(child.parents.flatMap(parent=>parent===id ? n.parents : [parent]));
          delete child.edgeLabel;
        }
      }
      g.nodes=g.nodes.filter(node=>node.id!==id);
    });
  }
  function reparent(scope,id,parentId){
    return mutateGraph(scope,'reparent',g=>{
      const n=getNode(g,id);n.parents=parentId==null ? [] : [getNode(g,parentId).id];
      delete n.edgeLabel;return n;
    });
  }
  function savePerson(patch){
    const {id,name,role}=patch;
    return transact('people','savePerson',s=>{
      if(!s.people) s.people=clone(seededPeople);
      const p=id?s.people.find(p=>p.id===id):{id:newId('person')};
      if(!p) throw new Error('人员已不存在。');
      const nextName=checkText(name??p.name,'姓名',true);
      if(s.people.some(other=>other.id!==p.id && other.name.toLowerCase()===nextName.toLowerCase())) throw new Error('人员池中已有这个名字。');
      p.name=nextName;p.role=checkText(role??p.role??'','职责');
      const current=profiledPerson(p,s.people), directory=window.SOP_PERSON_PROFILES?.[current.directoryId];
      for(const key of profileFields) {
        if(!has(patch,key) || patch[key]===undefined) continue;
        const value=checkText(patch[key]??'',key==='avatar'?'头像路径':key==='jobTitle'?'职位':'显示名称');
        if(key==='avatar' && value && !relativeAvatar(value)) throw new Error('头像请使用本站的相对文件路径。');
        if(value===(current[key] || '')) continue;
        if(value===profileText(key,directory?.[key])) delete p[key];
        else p[key]=value;
      }
      if(!id) {p.color=allocatePersonColor(p.id,s.people);s.people.push(p);}
      return profiledPerson(p,s.people);
    });
  }
  function removePerson(id){
    return transact('people','removePerson',s=>{
      const ps=personList(s);
      if(!ps.some(p=>p.id===id)) throw new Error('人员已不存在。');
      for(const scope of scopes){
        const used=graphData(s,scope).nodes.find(n=>n.ownerIds.includes(id));
        if(used) throw new Error('「'+used.title+'」仍在使用这位对接人，请先调整节点分工。');
      }
      s.people=ps.filter(p=>p.id!==id);
    });
  }
  window.addEventListener('storage',e=>{
    if(e.key===null||e.key===storageKey){clearHistory();read();notify('all','external')}
  });
  function status(){read();return {error:readError};}
  function exportData(){
    const state=read();
    return readError ? window.localStorage.getItem(storageKey) : JSON.stringify(state);
  }
  function nearestPersonalParents(candidates,projectedParents) {
    if(candidates.length<2) return candidates;
    // One candidate may already be upstream of another through a different branch.
    const earlier=new Set(), pending=candidates.flatMap(id=>projectedParents.get(id));
    while(pending.length) {
      const id=pending.pop();
      if(earlier.has(id)) continue;
      earlier.add(id);
      for(const parent of projectedParents.get(id)) pending.push(parent);
    }
    return candidates.filter(id=>!earlier.has(id));
  }
  function personalNodes(graph,personId,people,metadata,include) {
    const remaining=new Map(), children=new Map(graph.nodes.map(n=>[n.id,[]]));
    for(const n of graph.nodes) {
      remaining.set(n.id,n.parents.length);
      for(const id of n.parents) children.get(id).push(n);
    }
    const queue=graph.nodes.filter(n=>!remaining.get(n.id)), result=[];
    const frontier=new Map(), projectedParents=new Map();
    for(let i=0;i<queue.length;i++) {
      const n=queue[i];
      const upstream=unique(n.parents.flatMap(id=>frontier.get(id)));
      if(n.ownerIds.includes(personId) && include(n)) {
        const parents=nearestPersonalParents(upstream,projectedParents);
        const meta=graph.scope==='overview'?null:metadata.get(n.stageId);
        result.push({...n,parents,sourceParents:n.parents,
          coOwners:n.ownerIds.filter(id=>id!==personId && people.has(id)).map(id=>people.get(id)),
          branchTitle:meta?.branchTitle || (graph.scope==='overview'?'活动总图':'新增事项'),
          output:meta?.output || ''});
        projectedParents.set(n.id,parents);
        frontier.set(n.id,[n.id]);
      } else {
        frontier.set(n.id,upstream);
      }
      for(const child of children.get(n.id)) {
        const count=remaining.get(child.id)-1;
        remaining.set(child.id,count);
        if(!count) queue.push(child);
      }
    }
    return result;
  }
  function personal(personId) {
    const state=read(),roster=personList(state),people=new Map(roster.map(p=>[p.id,profiledPerson(p,roster)]));
    const person=people.get(personId);
    if(!person) return {person:null,events:[]};
    const eventTitles=[...Object.entries(routeTitles),['overview','活动总图分工']];
    const events=[], detailIds=new Map();
    const overviewDefaults=new Map(defaultOverview().map(n=>[n.id,n]));
    function independentOverview(n) {
      const base=overviewDefaults.get(n.id);
      if(n.route && n.stageId) {
        if(detailIds.get(n.route)?.has(n.stageId)) return false;
        // Keep authored work while suppressing a built-in shortcut to a deleted step.
        return !base || base.stageId!==n.stageId || base.route!==n.route;
      }
      if(n.route && base?.route===n.route && !base.stageId) {
        return !base.ownerIds.includes(personId) || base.title!==n.title || base.details!==n.details;
      }
      return true;
    }
    for(const [scope,title] of eventTitles) {
      const graph=readGraph(scope,state);
      const metadata=new Map();
      if(scope!=='overview') {
        detailIds.set(scope,new Set(graph.nodes.map(n=>n.id)));
        const hostPath=window.SOP_HOST_PATHS[scope];
        for(const b of templateBranches(scope)) {
          for(const stage of b.stages) {
            if(!hostPath || hostPath.includes(stage.id)) metadata.set(stage.id,{branchTitle:b.title,output:stage.output});
          }
        }
      }
      const nodes=personalNodes(graph,personId,people,metadata,scope==='overview'?independentOverview:()=>true);
      if(nodes.length) events.push({scope,title,nodes});
    }
    return clone({person,events});
  }
  window.SOPStudioModel={
    graph:readGraph,people:()=>{const roster=personList(read());return clone(roster.map(p=>profiledPerson(p,roster)))},personal,routeTitles,
    update,add,remove,reparent,savePerson,removePerson,templatePersonId,applyPersonColor,status,exportData,
    undo:()=>restoreHistory('undo'),redo:()=>restoreHistory('redo'),
    canUndo:()=>{read();return !readError && past.length>0},
    canRedo:()=>{read();return !readError && future.length>0}
  };
})();
