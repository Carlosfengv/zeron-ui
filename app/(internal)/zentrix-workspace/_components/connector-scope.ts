import type { ResourceDetailPageData } from "@zeron/blocks/resource-detail-page-01";
import type { ResourceListItem } from "@zeron/blocks/resource-list-table-01";

/** Sample assignments for the connector previews. Never infer grants from category membership. */
export function demoConnectorScope(resource: ResourceListItem): ResourceDetailPageData["scopeResources"] {
  if (resource.id.startsWith("custom-")) return [];
  if (resource.id === "gitlab" || resource.id === "github") {
    return [
      { id: "review", name: "代码审查助手", type: "智能体", iconName: "brain", description: "汇总代码变更和待处理的审查意见" },
      { id: "pipeline", name: "流水线巡检", type: "工作流", iconName: "workflow", description: "检查构建结果，整理失败任务和日志" },
      { id: "release", name: "发布看板", type: "应用", iconName: "grid", description: "展示各仓库的版本标签和部署进度" },
      { id: "issues", name: "项目问答助手", type: "智能体", iconName: "message-circle", description: "按项目检索议题、里程碑和负责人" },
      { id: "weekly", name: "研发周报", type: "工作流", iconName: "file-text", description: "每周汇总已合并的变更和已解决的议题" },
    ];
  }
  return [
    { id: "search", name: "项目问答助手", type: "智能体", iconName: "message-circle", description: `在 ${resource.name} 中搜索项目资料` },
    { id: "digest", name: "团队周报", type: "工作流", iconName: "workflow", description: "汇总本周更新，生成团队周报" },
    { id: "library", name: "资源中心", type: "应用", iconName: "square-library", description: "集中展示项目成员有权查看的内容" },
  ];
}
