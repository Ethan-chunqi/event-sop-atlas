window.SOP_INTERVIEW_BRANCHES = [
  {
    id: "interview-media",
    title: "媒体采访",
    summary: "从确认海外媒体邀约，到安排受访和跟进刊发。",
    stages: [
      {
        id: "interview-request",
        title: "确认采访邀约",
        owner: "媒体对接人",
        output: "已确认的采访安排",
        tasks: [
          "与记者确认媒体、主题、受众和采访形式。",
          "确定采访语言、双方所在时区、时长及地点或视频链接，和受访人核对档期。",
        ],
        needs: [],
        next: ["interview-brief"],
      },
      {
        id: "interview-brief",
        title: "准备采访提纲",
        owner: "媒体对接人",
        output: "受访人确认的采访提纲",
        tasks: [
          "收集记者的问题，整理可公开的信息、关键数据和例子。",
          "将提纲、记者信息和当天安排发给受访人，确认需要补充的内容。",
        ],
        needs: ["interview-request"],
        next: ["interview-session"],
      },
      {
        id: "interview-session",
        title: "接受国外媒体采访",
        owner: "受访人",
        contacts: [["接受采访", "Sergey"]],
        output: "采访记录与待补充问题",
        tasks: [
          "按约定出席，围绕记者的问题说明观点，并举例说明。",
          "记录需要进一步核实的问题，与记者约定补充资料的时间。",
        ],
        needs: ["interview-brief"],
        next: ["interview-coverage"],
      },
      {
        id: "interview-coverage",
        title: "跟进报道刊发",
        owner: "媒体对接人",
        output: "报道链接与采访归档",
        tasks: [
          "向记者提供约定的补充资料，核对姓名、职务及事实信息。",
          "跟进刊发时间，收录报道链接并同步给受访人。",
        ],
        needs: ["interview-session"],
        next: [],
      },
    ],
  },
];
