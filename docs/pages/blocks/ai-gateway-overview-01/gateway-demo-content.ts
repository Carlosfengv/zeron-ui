import {
  createAiGatewayOverviewDemoData,
  defaultAiGatewaySidebarConfig,
  type AiGatewayOverviewLabels,
  type AiGatewayOverviewRange,
  type AiGatewaySidebarNavigationGroup,
} from "@zeron/blocks/ai-gateway-overview-01";

export const workspaces = [
  { id: "sandbox", name: defaultAiGatewaySidebarConfig.workspace.name, en: "Personal workspace", zh: "个人工作区" },
  { id: "staging", name: "Model Lab", en: "Staging · Developer", zh: "预发布环境 · 开发者" },
  { id: "production", name: "AI Platform", en: "Production · Admin", zh: "生产环境 · 管理员" },
] as const;

export type WorkspaceId = typeof workspaces[number]["id"];

export const gatewayAlerts = {
  sandbox: [
    { status: "danger", source: "OpenAI", zh: "最近 5 分钟的请求错误率达到 8.2%，超过 5% 阈值。", en: "The request error rate reached 8.2% over the last 5 minutes, above the 5% threshold." },
    { status: "warning", source: "Anthropic", zh: "P95 延迟达到 6.1 秒，超过 5 秒阈值。", en: "P95 latency reached 6.1 seconds, above the 5-second threshold." },
  ],
  staging: [
    { status: "warning", source: "Google", zh: "本分钟已使用 85% 的请求配额。", en: "85% of this minute’s request quota has been used." },
  ],
  production: [
    { status: "danger", source: "Anthropic", zh: "连续 3 次健康检查失败，已切换到备用服务商。", en: "Three consecutive health checks failed. Traffic switched to the fallback provider." },
    { status: "warning", source: "OpenAI", zh: "本月预算已使用 90%。", en: "90% of the monthly budget has been spent." },
    { status: "warning", source: "Mistral", zh: "最近 10 分钟的请求超时率达到 3.5%。", en: "3.5% of requests timed out in the last 10 minutes." },
  ],
} as const;

export const localeOptions = [
  { value: "zh-CN", label: "简体中文" },
  { value: "en", label: "English" },
];

export const englishAccountLabels = {
  theme: "Theme", system: "System", light: "Light", dark: "Dark", language: "Language",
  settings: "Personal settings", signOut: "Sign out", working: "Working…", actionError: "Please try again.",
};

const chineseNavigation: Record<string, string> = {
  overview: "概览", observability: "AI 能力观测", traces: "调用追踪", sessions: "会话",
  logs: "日志", mcp: "MCP", config: "配置", setup: "接入配置", "api-keys": "API 密钥", settings: "工作区设置",
};

export function gatewayNavigation(zh: boolean) {
  const groups: readonly AiGatewaySidebarNavigationGroup[] = defaultAiGatewaySidebarConfig.groups;
  return {
    navigationGroups: groups.map(({ id, label }) => ({
      value: id, label: zh && label ? chineseNavigation[id] ?? label : label,
    })),
    navigation: groups.flatMap((group) => group.items.map(({ id, label, iconName, href }) => ({
      group: group.id, value: id, label: zh ? chineseNavigation[id] ?? label : label, iconName, href,
    }))),
  };
}

export const chineseOverviewLabels: AiGatewayOverviewLabels = {
  title: "概览",
  description: "查看 AI 网关的流量、费用、延迟、Token 用量和稳定性。",
  rangeLabel: "时间范围", refresh: "刷新指标", locationLabel: "当前位置", loadingLabel: "正在加载网关总览",
  requests: "请求量", totalCost: "总费用", p95Latency: "P95 延迟", tokens: "Token 用量", errorRate: "错误率",
  inputTokens: "输入", outputTokens: "输出", requestsOverTime: "请求趋势", costOverTime: "费用趋势",
  tokensOverTime: "Token 用量趋势", requestsByProvider: "各服务商请求量", latencyOverTime: "P95 延迟趋势",
  errorsOverTime: "错误率趋势", metricSeries: "运行指标", metricSeriesDescription: "网关上报的关键运行指标。",
  latencyDistribution: "延迟分布", costByProvider: "各服务商费用", slowestOperations: "耗时最长的操作",
  topUsers: "高频用户", noUsersTitle: "暂无用户用量", noUsersDescription: "请求包含用户标识后，即可查看每位用户的用量。",
  noDataTitle: "暂无网关数据", noDataDescription: "所选时间范围内暂无监控数据。",
  errorTitle: "无法加载网关指标", retry: "重试", unavailable: "不可用", requestsUnit: "次请求", errorsUnit: "次错误",
  lastWindow: "所选时间范围", peakPerDay: "区间峰值", refreshing: "正在刷新指标，当前显示上次结果。",
  stale: "数据已过期，当前显示上次结果。", previousData: "当前显示上次结果。", unassignedCost: "未归属费用",
  inconsistentCost: "服务商费用之和超过总额，请核对统计范围。",
};

const metricNames: Record<string, string> = {
  "cache-hit": "缓存命中率", ttft: "首个 Token 延迟", "tokens-per-request": "每次请求的 Token 用量",
};

export function gatewayDemoData(range: AiGatewayOverviewRange, workspace: WorkspaceId, revision: number, zh: boolean) {
  const data = createAiGatewayOverviewDemoData(range, workspace);
  data.window.generatedAt = new Date(Date.parse(data.window.generatedAt) + revision * 1000).toISOString();
  if (zh) {
    data.metrics = data.metrics.map((metric) => ({
      ...metric,
      label: metricNames[metric.id] ?? metric.label,
      aggregation: metric.aggregation === "Average" ? "平均值" : metric.aggregation,
    }));
  }
  return data;
}
