(() => {
  'use strict';

  const branches = [
    {
      id: 'host-plan', title: '参与决策', summary: '先确定参加主办方活动想达成什么，再判断要不要购买赞助权益。',
      stages: [
        {
          id: 'host-plan-1', title: '拟定参与方案', owner: '活动负责人',
          contacts: [['活动方案牵头', 'Evan']],
          output: '参会目标、人员规模与初步预算',
          tasks: [
            '核对主办方公布的日期、地点和参会条件，写明目标人群与希望达成的结果。',
            '估算票务、人力和差旅成本，列出需要主办方进一步确认的机会。'
          ]
        },
        {
          id: 'host-plan-2', title: '判断是否赞助', owner: '项目统筹',
          contacts: [['预算申请', 'Kevin']],
          output: '普通参会或出资赞助的选择记录',
          tasks: [
            '索取主办方赞助包，把可获得的权益、总成本与普通参会收益放在一起比较。',
            '记录是否向主办方出资及决定依据。选择赞助时，按预算流程申请额度。'
          ]
        }
      ]
    },
    {
      id: 'host-attend', title: '普通参会', summary: '确认入场资格，提前约好人和议程。',
      stages: [
        {
          id: 'host-attend-1', title: '确认参会名额', owner: '参会统筹',
          output: '持票人名单与入场凭证',
          tasks: [
            '确认票种、可入场区域和领证方式，按人申请或采购所需名额。',
            '核对姓名、证件要求和票码归属，把确认函发给实际参会人。'
          ]
        },
        {
          id: 'host-attend-2', title: '安排约见与行程', owner: '参会统筹',
          output: '议程、会面安排与分工',
          tasks: [
            '挑出要参加的议程，预约重点伙伴，确认会面地点和联系方式。',
            '安排每场会面的主谈人和记录人，留出转场时间。'
          ]
        }
      ]
    },
    {
      id: 'host-sponsor', title: '向主办方赞助', summary: '确认我们出资买到的权益、使用名额和对外付款条件。',
      stages: [
        {
          id: 'host-sponsor-1', title: '确认赞助权益', owner: '赞助项目对接',
          output: '主办方确认的报价与权益表',
          tasks: [
            '逐项核对金额、含税口径、入场名额、品牌露出、发言机会和可选展位。',
            '与主办方写明每项权益由谁交付、何时交付、采用什么凭证验收。'
          ]
        },
        {
          id: 'host-sponsor-2', title: '确认是否设展台', owner: '项目统筹',
          output: '设展或无展台的确认记录',
          tasks: [
            '确认权益是否含展位、是否有额外搭建费用、人员与工期能否覆盖。',
            '与主办方书面确认本次是否设自有展台，同步最终权益和费用。'
          ]
        },
        {
          id: 'host-sponsor-3', title: '办理赞助付款', owner: '项目财务',
          contacts: [['预算申请', 'Kevin'], ['预算发放（财务）', 'Joyce']],
          output: '合同、对外付款凭证及主办方确认',
          tasks: [
            '按已确认权益复核合同、收款主体、付款节点及票据要求，提交内部审批。',
            '按合同向主办方付款，保存付款凭证和对方收款确认。'
          ]
        },
        {
          id: 'host-sponsor-4', title: '落实露出与名额', owner: '赞助项目对接',
          contacts: [['品牌物料', 'Rowen'], ['露出素材设计', 'Nevel']],
          output: '素材签收、名额分配与履约排期',
          tasks: [
            '按约定规格交付官方标识、品牌介绍和露出素材，请主办方回传稿件或版位确认。',
            '分配赞助名额并核对票码，落实已约定的露出时段、议程和对接人。'
          ]
        }
      ]
    },
    {
      id: 'host-booth', title: '自有展台', summary: '依据主办方的展位规则做设计与游戏，完成报审、制作和搭建。',
      stages: [
        {
          id: 'host-booth-1', title: '取得展位规范', owner: '展台统筹',
          output: '主办方展位图、规格与时限',
          tasks: [
            '向主办方取得展位号、实测尺寸、电力网络、限高及允许的搭建方式。',
            '确认图纸报审、人员证件、进撤场和卸货窗口，把时限交给设计与执行。'
          ]
        },
        {
          id: 'host-booth-2', title: '展台视觉设计', owner: '设计对接',
          contacts: [['展台视觉设计', 'Nevel'], ['品牌物料', 'Rowen'], ['海报制作', ['Jay', 'Ethan']]],
          output: '展台效果图、点位图与设计稿',
          tasks: [
            '按展位尺寸排布品牌主视觉、展台海报、屏幕和二维码，标出观众动线。',
            '校对品牌标识、文字和尺寸，整理供主办方报审的效果图及点位图。'
          ]
        },
        {
          id: 'host-booth-3', title: '设计展台游戏', owner: '互动策划',
          contacts: [['展台游戏玩法、规则与奖品机制', 'Ethan']],
          output: '游戏规则、体验动线与人手清单',
          tasks: [
            '写清如何参与、怎样获奖、奖品数量和发放上限，确定单轮时长与排队办法。',
            '试跑一轮，登记需要的台面、设备、道具和断网备用玩法。'
          ]
        },
        {
          id: 'host-booth-4', title: '报审展台方案', owner: '展台统筹',
          output: '批准的搭建方案及制作版本',
          tasks: [
            '合并视觉图纸、互动布置和用电需求，按要求提交主办方或指定搭建方。',
            '回收书面许可及修改意见，标明获准投产的版本与尺寸。'
          ]
        },
        {
          id: 'host-booth-5', title: '制作展台物料', owner: '物料统筹',
          contacts: [['品牌物料', 'Rowen'], ['制作稿设计', 'Nevel']],
          output: '签样生产稿、成品与分箱清单',
          tasks: [
            '按获批版本打样，分别交付效果图与实尺生产文件，确认材质、版号和交期。',
            '清点展台标识、游戏道具、奖品、备用件和播放文件，按点位分箱贴签。'
          ]
        },
        {
          id: 'host-booth-6', title: '进场搭建验收', owner: '展台执行',
          contacts: [['现场总控', 'Evan'], ['设备对接', 'Rowen']],
          output: '搭建签认、联测记录与交班表',
          tasks: [
            '凭工作证按指定窗口进场，核对展台点位、稳固性、取电和通行空间。',
            '测试屏幕、网络、二维码与互动道具，开场前跑通一轮并确认岗位。'
          ]
        }
      ]
    },
    {
      id: 'host-run', title: '参会执行与复盘', summary: '按参与方式完成会谈、权益验收或展台运营，统一归档并跟进线索。',
      stages: [
        {
          id: 'host-run-1', title: '参会与现场对接', owner: '参会人员',
          output: '议程笔记与会面记录',
          tasks: ['凭证入场，按约定完成议程和会谈，记录对方需求、承诺事项与跟进人。']
        },
        {
          id: 'host-run-2', title: '运营展台互动', owner: '展台执行',
          contacts: [['现场总控', 'Evan'], ['现场设备', 'Rowen']],
          output: '互动记录、展位影像和撤场签认',
          tasks: [
            '按班次接待、讲解与运行游戏，登记奖品发放和同意跟进的来宾。',
            '让外包摄影按拍摄清单记录展台全景、品牌露出和互动，注明可用范围。',
            '结束后清点撤货，按主办方时限恢复展位并回收交接记录。'
          ]
        },
        {
          id: 'host-run-3', title: '核验赞助权益', owner: '赞助项目对接',
          output: '权益验收记录与待补交清单',
          tasks: [
            '逐项核验对方承诺的露出、议程和名额，留存链接、照片或票务记录。',
            '把缺项及凭证发给主办方，确认补交方式和日期。'
          ]
        },
        {
          id: 'host-run-4', title: '参与复盘跟进', owner: '项目统筹',
          output: '参会复盘与后续行动清单',
          tasks: [
            '结合本次路径汇总实际成本、有效会面、线索及已兑现的权益。',
            '把后续联系、补交和改进事项分给负责人，约定期限并归档。'
          ]
        }
      ]
    }
  ];

  const start = ['host-plan-1', 'host-plan-2'];
  const sponsor = ['host-sponsor-1', 'host-sponsor-2', 'host-sponsor-3', 'host-sponsor-4'];
  const booth = branches.find(b => b.id === 'host-booth').stages.map(s => s.id);
  window.SOP_HOST_PATHS = {
    attend: [...start, 'host-attend-1', 'host-attend-2', 'host-run-1', 'host-run-4'],
    sponsor: [...start, ...sponsor, 'host-run-3', 'host-run-4'],
    booth: [...start, ...sponsor, ...booth, 'host-run-2', 'host-run-3', 'host-run-4']
  };

  const nodes = new Map();
  branches.forEach(b => b.stages.forEach(s => {
    s.needs = [];
    s.next = [];
    nodes.set(s.id, s);
  }));
  function connect(from, ...targets) {
    for (const to of targets) {
      nodes.get(from).next.push(to);
      nodes.get(to).needs.push(from);
    }
  }
  connect('host-plan-1', 'host-plan-2');
  connect('host-plan-2', 'host-attend-1', 'host-sponsor-1');
  connect('host-attend-1', 'host-attend-2');
  connect('host-attend-2', 'host-run-1');
  connect('host-run-1', 'host-run-4');
  connect('host-sponsor-1', 'host-sponsor-2');
  connect('host-sponsor-2', 'host-sponsor-3', 'host-booth-1');
  connect('host-sponsor-3', 'host-sponsor-4');
  connect('host-sponsor-4', 'host-run-3');
  connect('host-booth-1', 'host-booth-2', 'host-booth-3');
  connect('host-booth-2', 'host-booth-4');
  connect('host-booth-3', 'host-booth-4');
  connect('host-booth-4', 'host-booth-5');
  connect('host-booth-5', 'host-booth-6');
  connect('host-booth-6', 'host-run-2');
  connect('host-run-2', 'host-run-3');
  connect('host-run-3', 'host-run-4');
  window.SOP_HOST_BRANCHES = branches;
})();
