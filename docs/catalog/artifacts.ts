import { blockCatalog, type BlockCapability } from "@zeron/blocks/catalog";
import { artifactCollectionFor, type ArtifactCollection } from "./artifact-collections";
import { registryNameForBlockSlug } from "./registry-name-for-block-slug";

import type { PageShellType } from "./layout-starters";

export const artifactKinds = ["block", "page", "flow", "prototype", "layout"] as const;
export type ArtifactKind = (typeof artifactKinds)[number];

export const artifactProducts = ["zenfuse", "zaiops", "zlr", "zentrix", "shared"] as const;
export type ArtifactProduct = (typeof artifactProducts)[number];

export const artifactProductLabels: Record<"en" | "zh", Record<ArtifactProduct, string>> = {
  en: { zenfuse: "Zenfuse", zaiops: "ZAIops", zlr: "ZLR", zentrix: "Zentrix", shared: "Shared" },
  zh: { zenfuse: "Zenfuse", zaiops: "ZAIops", zlr: "ZLR", zentrix: "Zentrix", shared: "通用" },
};

export const pageArchetypes = [
  "layout-starters",
  "dashboards",
  "lists-catalogs",
  "details",
  "workspaces-canvas",
  "settings-auth",
] as const;
export type PageArchetype = (typeof pageArchetypes)[number];

export const artifactReadiness = ["copy-ready", "adapter-required", "demo-only"] as const;
export type ArtifactReadiness = (typeof artifactReadiness)[number];

export const artifactDataModes = ["static", "mock", "controlled", "api-ready"] as const;
export type ArtifactDataMode = (typeof artifactDataModes)[number];

export interface ArtifactEntry {
  slug: string;
  registryName: string;
  title: string;
  titleEn?: string;
  description: string;
  kind: ArtifactKind;
  collection: ArtifactCollection;
  product: ArtifactProduct;
  pageArchetype?: PageArchetype;
  shell?: PageShellType;
  layoutStarterId?: string;
  pagePattern?: "resource-list" | "resource-detail" | "catalog" | "catalog-detail" | "settings" | "auth";
  domains: string[];
  patterns: string[];
  searchTerms: string[];
  readiness: ArtifactReadiness;
  dataMode: ArtifactDataMode;
  devices: Array<"desktop" | "responsive" | "mobile">;
  /** Mirrors the capability that is published in Registry metadata. */
  installation: BlockCapability;
  featured?: boolean;
}

const capabilitiesByRegistryName = new Map<string, BlockCapability>(blockCatalog.map((block) => [block.name, block.installation]));

function installationFor(registryName: string): BlockCapability {
  const capability = capabilitiesByRegistryName.get(registryName);
  if (!capability) throw new Error(`Missing installation capability for docs artifact: ${registryName}`);
  return capability;
}

/**
 * User-facing taxonomy for the current registry assets.
 * Registry item types remain `registry:block`; `kind` is only used for
 * discovery, documentation and progressive asset splitting.
 */
const artifactCatalogEntries: ReadonlyArray<Omit<ArtifactEntry, "installation" | "collection" | "registryName">> = [
  { slug: "fallback-chain-01", title: "模型回退链", titleEn: "Fallback Chain", description: "一次请求的顺序模型回退、耗时、费用和最终响应。", kind: "block", product: "shared", domains: ["ai gateway", "observability"], patterns: ["model fallback", "routing diagram", "live status"], searchTerms: ["模型回退", "限流", "超时", "降级", "模型路由", "fallback-chain-01", "attempt", "retry", "latency"], readiness: "adapter-required", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "agent-run-01", title: "Agent 运行面板", titleEn: "Agent Run", description: "多 Agent 委派树、实时状态、Token 容量与节点详情。", kind: "block", product: "shared", domains: ["ai agent", "observability"], patterns: ["delegation tree", "live status", "agent details"], searchTerms: ["agent run", "运行面板", "任务树", "状态", "委派", "token", "delegation", "multi-agent", "agent-run-01"], readiness: "adapter-required", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "agent-runs-01", title: "Agent 运行用量", description: "项目费用趋势、Agent 活动、模型分布与 Session 费用明细。", kind: "block", product: "shared", domains: ["ai agent", "billing", "observability"], patterns: ["usage analytics", "cost timeline", "session history"], searchTerms: ["运行", "用量", "费用", "缓存", "session", "agent", "runs", "model", "agent-runs-01"], readiness: "adapter-required", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "credit-top-up-01", title: "额度充值", description: "近期用量趋势、月度额度分布、耗尽预测与充值套餐选择。", kind: "block", product: "shared", domains: ["billing", "analytics"], patterns: ["credit top-up", "usage charts", "package selection"], searchTerms: ["额度", "充值", "套餐", "credit", "top up", "billing", "credit-top-up-01"], readiness: "adapter-required", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "artifact-01", title: "内容创作", description: "生成内容的代码、效果预览、版本切换与恢复。", kind: "block", product: "shared", domains: ["ai agent", "chat", "development"], patterns: ["artifact", "live preview", "version history", "resizable panels"], searchTerms: ["artifact", "生成", "内容", "预览", "版本", "html", "markdown", "artifact-01"], readiness: "adapter-required", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "tool-calls-01", title: "工具调用", description: "搜索与读取汇总、文件变更、命令确认、执行输出与失败重试。", kind: "block", product: "shared", domains: ["ai agent", "chat", "development"], patterns: ["tool calls", "approval", "code diff", "streaming"], searchTerms: ["工具", "调用", "命令", "确认", "tool", "calls", "toolcalls", "terminal", "tool-calls-01"], readiness: "adapter-required", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "cited-answer-01", title: "引用回答", description: "行内引用、来源悬停追溯、原文摘录与继续追问。", kind: "block", product: "shared", domains: ["ai agent", "research"], patterns: ["citations", "answer", "source preview", "quote"], searchTerms: ["引用", "回答", "来源", "引文", "cited", "answer", "citation", "sources", "quote"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "chat-markdown-01", title: "Markdown 回复", description: "统一 AI 回复排版、代码与表格、任务列表、脚注和流式生成。", kind: "block", product: "shared", domains: ["ai agent", "chat"], patterns: ["markdown", "response", "streaming", "typography"], searchTerms: ["Markdown", "回复", "排版", "代码", "表格", "markdown", "response", "chat", "typography", "chat-markdown-01"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "grouped-data-table-02", title: "多维分组表格", description: "维度切换、独立表头、组内显示更多与新增入口。", kind: "block", product: "shared", domains: ["resources", "operations"], patterns: ["table", "grouping", "dimensions", "filter"], searchTerms: ["分组", "表格", "展开", "显示更多", "grouped", "grouping", "table", "pipeline"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "grouped-data-table-01", title: "分组表格", description: "单表分组、独立展开、组内显示更多与搜索筛选。", kind: "block", product: "shared", domains: ["resources", "operations"], patterns: ["table", "grouping", "pipeline", "filter"], searchTerms: ["分组", "表格", "展开", "显示更多", "grouped", "grouping", "table", "pipeline"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "chat-workspace-01", title: "对话工作区", description: "可拖拽的对话与多内容预览，支持代码审阅、文档、图片和网页。", kind: "block", product: "shared", domains: ["ai agent", "chat", "development"], patterns: ["workspace", "artifact preview", "diff review", "resizable panels"], searchTerms: ["工作区", "预览", "审阅", "网页", "图片", "Markdown", "workspace", "artifact", "diff", "chat-workspace-01"], readiness: "adapter-required", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "chat-thread-01", title: "对话线程", description: "流式会话、消息编辑与版本切换、历史加载和检查点恢复。", kind: "block", product: "shared", domains: ["ai agent", "chat"], patterns: ["conversation", "streaming", "checkpoint", "message versions"], searchTerms: ["聊天", "对话", "线程", "消息", "恢复", "chat", "thread", "conversation", "checkpoint"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "model-selector-01", title: "模型选择", description: "模型评分对比、扩展思考与联网搜索。", kind: "block", product: "shared", domains: ["ai", "conversation"], patterns: ["model picker", "popover", "settings"], searchTerms: ["模型", "选择", "速度", "思考", "搜索", "model", "selector", "picker", "thinking", "search", "model-selector-01"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "agent-tasks-01", title: "Agent 任务", description: "任务状态筛选、执行动态时间线与任务操作。", kind: "block", product: "shared", domains: ["ai agent", "monitoring"], patterns: ["task queue", "status", "timeline", "filters"], searchTerms: ["任务", "队列", "待处理", "运行", "agent", "tasks", "running", "activity", "agent-tasks-01"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "agent-queue-01", title: "Agent 队列", description: "实时展示排队任务、工作槽进度、吞吐量和积压深度。", kind: "block", product: "shared", domains: ["ai agent", "monitoring"], patterns: ["worker slots", "queue depth", "rate limits"], searchTerms: ["队列", "任务", "工作槽", "并发", "限流", "积压", "agent queue", "throughput", "agent-queue-01"], readiness: "adapter-required", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "local-models-01", title: "本地模型", description: "GPU 服务器、模型配置、显存分配与容量适配。", kind: "block", product: "shared", domains: ["gpu", "inference", "model management"], patterns: ["settings", "memory allocation", "capacity planning"], searchTerms: ["本地模型", "GPU", "显存", "服务器", "local models", "precision", "context window", "local-models-01"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "usage-timeline-01", title: "账户用量时间线", description: "提供商分组、额度周期、用量进度与重置事件。", kind: "block", product: "shared", domains: ["billing", "analytics"], patterns: ["timeline", "quota", "time-range"], searchTerms: ["账户", "用量", "额度", "周期", "时间轴", "usage", "quota", "timeline", "reset"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "usage-forecast-01", title: "账户用量预测", description: "多账户额度预测、耗尽风险、重置周期与近期消耗趋势。", kind: "block", product: "shared", domains: ["billing", "analytics"], patterns: ["forecast", "chart", "table", "quota"], searchTerms: ["账户", "用量", "预测", "额度", "usage", "forecast", "quota", "reset", "usage-forecast-01"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "usage-forecast-02", title: "预算用量预测", description: "API、存储、席位预算与月底预测、超额费用和告警阈值。", kind: "block", product: "shared", domains: ["billing", "analytics"], patterns: ["forecast", "chart", "budget", "alerts"], searchTerms: ["预算", "用量", "预测", "超额", "席位", "存储", "usage", "forecast", "budget", "api", "storage", "seats", "usage-forecast-02"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "account-activity-01", title: "账号活动分析", description: "跨账号小时矩阵、周趋势、范围选择与额度周期。", kind: "block", product: "shared", domains: ["analytics", "monitoring"], patterns: ["heatmap", "chart", "quota", "time-range"], searchTerms: ["账号", "额度", "活跃度", "account", "activity", "quota", "heatmap"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "plan-usage-01", title: "套餐与用量", description: "订阅套餐、用量预测、限额设置、付款方式与历史账单。", kind: "block", product: "shared", domains: ["billing", "settings"], patterns: ["subscription", "chart", "comparison", "invoices"], searchTerms: ["套餐", "用量", "订阅", "账单", "plan", "usage", "billing", "subscription", "invoice", "payment"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "context-window-01", title: "上下文窗口", description: "上下文容量、缓存、分类 token 矩阵与内容查看。", kind: "block", product: "shared", domains: ["ai agent", "observability"], patterns: ["metrics", "context", "tabs", "token allocation"], searchTerms: ["上下文", "窗口", "缓存", "记忆", "context", "window", "tokens", "cache", "memory", "compact"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "context-window-02", title: "上下文窗口 · 精简版", description: "紧凑的上下文用量、分类矩阵、文件展开与对话操作。", kind: "block", product: "shared", domains: ["ai agent", "observability"], patterns: ["metrics", "context", "token allocation"], searchTerms: ["上下文", "窗口", "精简", "context", "window", "compact", "tokens", "files", "conversation"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "fleet-health-01", title: "集群健康", description: "实时推理吞吐、集群用量与 GPU 遥测矩阵。", kind: "block", product: "shared", domains: ["gpu", "monitoring", "inference"], patterns: ["metrics", "live chart", "device matrix"], searchTerms: ["集群", "健康", "显存", "温度", "GPU", "fleet", "health", "telemetry", "fleet-health-01"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "website-analytics-01", title: "网站分析", description: "访客、注册、转化率、跳出率、趋势对比与页面来源排行。", kind: "block", product: "shared", domains: ["website", "analytics"], patterns: ["metrics", "chart", "ranking", "comparison"], searchTerms: ["网站", "分析", "流量", "访客", "来源", "analytics", "website", "visitors", "traffic", "website-analytics-01"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "sales-conversion-funnel-01", title: "销售转化漏斗", description: "成交总数、转化率、阶段数量与团队堆叠面积。", kind: "block", product: "shared", domains: ["sales", "analytics"], patterns: ["metrics", "funnel", "stacked chart"], searchTerms: ["销售", "转化", "漏斗", "团队", "sales", "conversion", "funnel", "stacked", "sales-conversion-funnel-01"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "design-stack-01", title: "设计工具清单", description: "可编辑的设计工具清单，包含分类、网站、续费日期、多选删除和撤销重做。", kind: "block", product: "shared", domains: ["tools", "inventory"], patterns: ["editable grid", "table", "selection", "undo redo"], searchTerms: ["设计工具", "工具清单", "Design Stack", "design-stack-01", "Container", "DataGrid", "表格", "编辑", "撤销", "重做"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive"], featured: true },
  { slug: "appearance-settings-01", title: "外观设置", description: "主题预览、强调色、界面密度与动效偏好。", kind: "block", product: "shared", domains: ["settings"], patterns: ["preferences", "theme", "selection"], searchTerms: ["外观", "主题", "强调色", "密度", "appearance", "theme", "accent", "density", "motion"], readiness: "adapter-required", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  {"slug": "file-upload-01", "title": "文件上传", "description": "拖拽上传、逐项进度与队列操作。", "kind": "block", "product": "shared", "domains": ["files"], "patterns": ["upload", "queue", "progress"], "searchTerms": ["文件", "上传", "拖拽", "file", "upload", "dropzone"], "readiness": "adapter-required", "dataMode": "controlled", "devices": ["desktop", "responsive", "mobile"], "featured": true},
  { slug: "getting-started-01", title: "入门任务清单", description: "可折叠的入门任务清单，包含完成数量、任务状态与宿主操作入口。", kind: "block", product: "shared", domains: ["onboarding"], patterns: ["checklist", "disclosure", "task status"], searchTerms: ["入门", "任务", "清单", "onboarding", "checklist", "getting started"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "cost-estimate-01", title: "费用估算", description: "用量、区域、年付折扣和最低消费的可控费用估算器。", kind: "block", product: "shared", domains: ["billing", "analytics"], patterns: ["form", "chart", "estimate"], searchTerms: ["费用", "成本", "估算", "cost", "pricing", "estimate"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "resource-cost-01", title: "算力资源成本", description: "结合多层级资源树、成本占比、交付周期和容量状态的 AI 算力清单。", kind: "block", product: "shared", domains: ["billing", "analytics", "cloud compute"], patterns: ["chart", "table", "tree", "resource cost"], searchTerms: ["算力", "成本", "云主机", "多层级", "GPU", "compute", "cost", "hierarchical table", "resource-cost-01"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "support-analytics-01", title: "客服工单分析", description: "工单趋势、服务指标、渠道筛选与最近工单处理。", kind: "block", product: "shared", domains: ["analytics", "support"], patterns: ["metrics", "chart", "tabs", "tickets"], searchTerms: ["客服", "工单", "support", "ticket", "SLA", "analytics"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "transaction-details-01", title: "交易详情", description: "突出金额、交易字段、可折叠账单与附件操作。", kind: "block", product: "shared", domains: ["billing"], patterns: ["details", "attachments"], searchTerms: ["交易", "账单", "附件", "发票", "transaction", "invoice", "billing", "payment"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "integration-monitors-01", title: "集成监控", description: "集成的状态分类、检查结果、筛选分页与管理操作。", kind: "block", product: "shared", domains: ["operations", "security"], patterns: ["monitoring", "list", "tabs", "filter"], searchTerms: ["集成", "监控", "检查", "integration", "monitor", "compliance"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "security-overview-01", title: "安全概览", description: "安全评分、风险趋势、六维态势与受影响资产的扫描概览。", kind: "block", product: "shared", domains: ["security", "analytics"], patterns: ["metrics", "chart", "tabs", "scan"], searchTerms: ["安全", "风险", "扫描", "资产", "security", "findings", "posture", "scan"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "deployment-detail-01", title: "部署详情", description: "网站预览、部署信息、域名、代码来源与阶段检查结果。", kind: "block", product: "shared", domains: ["deployment", "monitoring"], patterns: ["detail", "status", "activity"], searchTerms: ["部署", "构建", "域名", "deployment", "build", "checks"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  { slug: "user-account-01", title: "User Account", description: "Controlled appearance, language, settings, notifications and sign-out entry points.", kind: "block", product: "shared", domains: ["account"], patterns: ["menu", "dialog"], searchTerms: ["User Account", "用户账号", "账号", "通知"], readiness: "adapter-required", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true },
  {
    slug: "login-01",
    pageArchetype: "settings-auth", shell: "standalone", layoutStarterId: "centered-auth-flow", pagePattern: "auth",
    title: "Login", description: "A responsive authentication page with credential and provider sign-in paths.",
    kind: "flow", product: "shared", domains: ["authentication", "account"], patterns: ["login", "form", "oauth"], searchTerms: ["login", "sign in", "authentication", "登录", "认证"], readiness: "adapter-required", dataMode: "api-ready", devices: ["desktop", "responsive", "mobile"], featured: true,
  },
  {
    slug: "signup-01",
    pageArchetype: "settings-auth", shell: "standalone", layoutStarterId: "centered-auth-flow", pagePattern: "auth",
    title: "Signup", description: "A responsive account creation page with email and provider signup paths.",
    kind: "flow", product: "shared", domains: ["authentication", "account"], patterns: ["signup", "form", "oauth"], searchTerms: ["signup", "register", "create account", "注册", "认证"], readiness: "adapter-required", dataMode: "api-ready", devices: ["desktop", "responsive", "mobile"], featured: true,
  },
  {
    slug: "ai-gateway-overview-01",
    pageArchetype: "dashboards", shell: "sidebar", layoutStarterId: "sidebar-resource-list",
    title: "AI Gateway Overview", description: "A complete AI gateway workspace with responsive navigation and analytics for traffic, spend, tokens, latency, reliability and provider usage.",
    kind: "page", product: "zenfuse", domains: ["ai gateway", "analytics", "observability"], patterns: ["sidebar", "dashboard", "metrics", "charts", "histogram"], searchTerms: ["gateway", "sidebar", "navigation", "requests", "cost", "tokens", "latency", "provider", "AI 网关", "侧边栏", "费用", "延迟"], readiness: "copy-ready", dataMode: "api-ready", devices: ["desktop", "responsive", "mobile"], featured: true,
  },
  {
    slug: "ai-gateway-session-list-01",
    pageArchetype: "lists-catalogs", shell: "sidebar", layoutStarterId: "sidebar-resource-list",
    title: "AI Gateway Session List", description: "A filterable session workspace with shared AI gateway navigation, outcomes, models, tokens, cost, and recent activity.",
    kind: "page", product: "zentrix", domains: ["ai gateway", "observability"], patterns: ["sidebar", "data table", "filter", "pagination"], searchTerms: ["gateway", "sidebar", "session", "trace", "tokens", "cost", "网关", "侧边栏", "会话", "筛选"], readiness: "adapter-required", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true,
  },
  {
    slug: "agent-message-trace-01",
    title: "Agent Message Trace", description: "A live execution waterfall with usage metrics and a resizable span inspector.",
    kind: "block", product: "zenfuse", domains: ["ai agent", "observability"], patterns: ["live waterfall", "usage metrics", "virtualized trace", "resizable inspector", "tool calls"], searchTerms: ["agent", "message", "trace", "span", "tool call", "timeline", "live", "cost", "tokens", "inspector", "智能体", "消息", "调用链", "工具调用", "实时", "费用"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true,
  },
  {
    slug: "agent-trace-01",
    pageArchetype: "workspaces-canvas", shell: "sidebar", layoutStarterId: "sidebar-resource-list",
    title: "Agent Trace", description: "A turn-aware agent execution trace with local JSON upload and raw-record inspection.",
    kind: "page", product: "zenfuse", domains: ["ai agent", "observability"], patterns: ["trace", "timeline", "debugging"], searchTerms: ["agent", "trace", "tool call", "message", "轨迹", "调用链", "消息"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive"], featured: true,
  },
  {
    slug: "agent-session-detail-01",
    pageArchetype: "details", shell: "sidebar", layoutStarterId: "sidebar-resource-list",
    title: "Agent Session Detail", description: "A session detail workspace with agent navigation, switchable sessions and an embedded execution trace.",
    kind: "page", product: "shared", domains: ["ai agent", "sessions"], patterns: ["detail", "sidebar", "trace"], searchTerms: ["agent", "session", "trace", "会话", "详情", "智能体"], readiness: "adapter-required", dataMode: "controlled", devices: ["desktop", "responsive"], featured: true,
  },
  {
    slug: "provider-create-form-01",
    title: "Provider Create Flow", description: "A guided provider setup with credential validation, model discovery and a final review.",
    kind: "flow", product: "zentrix", domains: ["model provider", "configuration"], patterns: ["wizard", "validation"], searchTerms: ["provider", "create", "模型服务商", "创建流程"], readiness: "adapter-required", dataMode: "controlled", devices: ["desktop", "responsive"], featured: true,
  },
  {
    slug: "filter-rule-builder-01",
    title: "Filter Rule Builder", description: "A controlled filter workspace with presets, readable rule summaries and validated draft editing.",
    kind: "block", product: "shared", domains: ["filtering", "rules", "search"], patterns: ["filter builder", "condition editor", "presets"], searchTerms: ["filter", "rule", "condition", "preset", "筛选", "规则", "条件", "预设"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true,
  },
  {
    slug: "rule-flow-editor-01",
    title: "Rule Flow Editor", description: "A controlled visual rule editor with draggable trigger, condition, and action nodes.",
    kind: "flow", product: "shared", domains: ["automation", "rules", "workflow"], patterns: ["flowchart", "condition builder", "node editor"], searchTerms: ["rule", "workflow", "flowchart", "condition", "规则", "流程图", "条件"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive"], featured: true,
  },
  {
    slug: "cluster-environment-detail-01",
    pageArchetype: "details", shell: "sidebar", layoutStarterId: "resource-detail-skeleton",
    title: "Cluster Environment Detail", description: "An inspection workspace that combines environment context, resource health and incident follow-up.",
    kind: "page", product: "zaiops", domains: ["operations", "cluster", "monitoring"], patterns: ["detail", "health report"], searchTerms: ["cluster", "environment", "detail", "集群", "详情", "巡检"], readiness: "adapter-required", dataMode: "api-ready", devices: ["desktop", "responsive"], featured: true,
  },
  {
    slug: "cluster-environment-list-01",
    pageArchetype: "lists-catalogs", shell: "sidebar", layoutStarterId: "sidebar-resource-list",
    title: "Cluster Environment List", description: "A filterable cluster overview with health, freshness and status states.",
    kind: "page", product: "zaiops", domains: ["operations", "cluster", "monitoring"], patterns: ["list", "data table", "filter"], searchTerms: ["cluster", "environment", "list", "table", "集群", "列表", "分页表格"], readiness: "adapter-required", dataMode: "api-ready", devices: ["desktop", "responsive"], featured: true,
  },
  {
    slug: "inspection-report-list-01",
    pageArchetype: "lists-catalogs", shell: "sidebar", layoutStarterId: "sidebar-resource-list",
    title: "Inspection Report List", description: "A filterable inspection report workspace with priority, freshness and contextual actions.",
    kind: "page", product: "zaiops", domains: ["operations", "inspection", "reporting"], patterns: ["list", "filter", "status"], searchTerms: ["inspection", "report", "list", "巡检", "报告", "列表"], readiness: "adapter-required", dataMode: "api-ready", devices: ["desktop", "responsive"], featured: true,
  },
  {
    slug: "monitoring-alert-list-01",
    pageArchetype: "lists-catalogs", shell: "sidebar", layoutStarterId: "sidebar-resource-list",
    title: "Monitoring Alert List", description: "A filterable monitoring alert workspace with severity states and AI analysis actions.",
    kind: "page", product: "zaiops", domains: ["operations", "monitoring", "alerts"], patterns: ["list", "filter", "status"], searchTerms: ["monitoring", "alert", "severity", "监控", "告警", "列表"], readiness: "adapter-required", dataMode: "api-ready", devices: ["desktop", "responsive"], featured: true,
  },
  {
    slug: "service-management-01",
    pageArchetype: "lists-catalogs", shell: "sidebar", layoutStarterId: "sidebar-resource-list",
    title: "Service Management", description: "A shared service workspace for progress, vendor authorizations, and cluster operation history.",
    kind: "page", product: "zaiops", domains: ["operations", "service", "support"], patterns: ["workspace", "list", "status"], searchTerms: ["service", "authorization", "operation", "服务", "授权", "操作记录"], readiness: "adapter-required", dataMode: "api-ready", devices: ["desktop", "responsive"], featured: true,
  },
  {
    slug: "traffic-rules-01",
    pageArchetype: "workspaces-canvas", shell: "sidebar", layoutStarterId: "sidebar-resource-list",
    title: "Traffic Rules", description: "A gateway policy workspace for traffic rules, global limits, request validation, and execution workflows.",
    kind: "page", product: "zentrix", domains: ["gateway", "routing", "policy"], patterns: ["workspace", "rule builder", "table", "validation"], searchTerms: ["traffic", "rule", "routing", "limit", "流量规则", "路由", "限额"], readiness: "adapter-required", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true,
  },
  {
    slug: "personal-settings-01",
    pageArchetype: "settings-auth", shell: "sidebar", layoutStarterId: "page-sidebar-workspace", pagePattern: "settings",
    title: "Personal Settings", description: "A multi-view settings workspace for model services, API keys, credentials and usage.",
    kind: "prototype", product: "shared", domains: ["settings", "account"], patterns: ["settings", "sidebar"], searchTerms: ["settings", "api key", "account", "个人设置", "凭证"], readiness: "demo-only", dataMode: "mock", devices: ["desktop", "responsive"], featured: true,
  },
  {
    slug: "personal-model-usage-01",
    pageArchetype: "settings-auth", shell: "sidebar", layoutStarterId: "page-sidebar-workspace",
    title: "Personal Model Usage", description: "A standalone billing dashboard with usage filters, spending trends, attribution and call details.",
    kind: "page", product: "zentrix", domains: ["settings", "billing", "model usage"], patterns: ["analytics", "data table", "sidebar"], searchTerms: ["model usage", "billing", "spend", "token", "模型用量", "消费", "计费"], readiness: "adapter-required", dataMode: "api-ready", devices: ["desktop", "responsive"], featured: true,
  },
  {
    slug: "project-monitor-01",
    title: "项目监控", description: "项目概览、资源用量、存储分布与请求报告。",
    kind: "block", product: "shared", domains: ["monitoring", "storage"], patterns: ["metrics", "charts", "tabs"], searchTerms: ["项目监控", "存储", "请求", "project monitor"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true,
  },
  {
    slug: "model-router-01",
    title: "Model Router", description: "Animated gateway traffic, live metrics, draft strategies and fallback controls.",
    kind: "block", product: "shared", domains: ["gateway", "routing", "policy"], patterns: ["metrics", "settings", "flow"], searchTerms: ["model router", "gateway", "fallback", "模型路由", "流量", "回退"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true,
  },
  {
    slug: "credit-usage-01",
    title: "Credit Usage", description: "A compact cycle summary for credit consumption, model attribution, projected depletion and plan controls.",
    kind: "block", product: "shared", domains: ["settings", "billing", "usage"], patterns: ["metrics", "settings", "segmented progress"], searchTerms: ["credit", "usage", "billing", "quota", "model", "额度", "用量", "计费"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true,
  },
  {
    slug: "storage-usage-01",
    title: "Storage Usage", description: "A compact storage summary with category segments, remaining capacity, and a wrapping legend.",
    kind: "block", product: "shared", domains: ["storage", "usage"], patterns: ["metrics", "segmented progress"], searchTerms: ["storage", "usage", "capacity", "quota", "存储", "容量", "用量"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true,
  },
  {
    slug: "personal-usage-01",
    pageArchetype: "settings-auth", shell: "sidebar", layoutStarterId: "page-sidebar-workspace",
    title: "Personal Usage", description: "A standalone dashboard for personal activity, calls and token usage.",
    kind: "page", product: "zentrix", domains: ["settings", "usage"], patterns: ["analytics", "sidebar"], searchTerms: ["personal usage", "activity", "token", "调用", "个人使用情况"], readiness: "adapter-required", dataMode: "api-ready", devices: ["desktop", "responsive"],
  },
  {
    slug: "resource-settings-01",
    pageArchetype: "settings-auth", shell: "sidebar", layoutStarterId: "page-sidebar-workspace", pagePattern: "settings",
    title: "Model Service Settings", description: "A standalone model-service settings page with contextual navigation.",
    kind: "page", product: "zentrix", domains: ["settings", "model service"], patterns: ["settings", "table", "sidebar"], searchTerms: ["model service", "provider", "settings", "模型服务", "设置"], readiness: "adapter-required", dataMode: "api-ready", devices: ["desktop", "responsive"],
  },
  {
    slug: "resource-catalog-01",
    pageArchetype: "lists-catalogs", shell: "topnav", layoutStarterId: "top-nav-app-shell-01", pagePattern: "catalog",
    title: "Model & MCP Marketplace", description: "A responsive marketplace with search, sorting, filters and resource cards.",
    kind: "page", product: "zentrix", domains: ["model", "mcp", "marketplace"], patterns: ["catalog", "search", "filter"], searchTerms: ["model", "mcp", "marketplace", "模型", "广场", "资源目录"], readiness: "adapter-required", dataMode: "api-ready", devices: ["desktop", "responsive"], featured: true,
  },
  {
    slug: "mcp-detail-01",
    pageArchetype: "details", shell: "host", layoutStarterId: "two-column-primary-aside", pagePattern: "catalog-detail",
    title: "MCP Detail", description: "A resource detail page with safe connection generation and a minimal tool test panel.",
    kind: "page", product: "zentrix", domains: ["mcp", "integration"], patterns: ["detail", "connection"], searchTerms: ["mcp", "detail", "connection", "工具", "连接", "详情"], readiness: "adapter-required", dataMode: "api-ready", devices: ["desktop", "responsive"],
  },
  {
    slug: "resource-detail-page-01",
    pageArchetype: "details", shell: "sidebar", layoutStarterId: "resource-detail-skeleton", pagePattern: "resource-detail",
    title: "Resource Detail Page", description: "A full-width generic resource detail page with shared navigation, editable metadata and protection settings.",
    kind: "page", product: "zentrix", domains: ["resource management"], patterns: ["detail", "sidebar", "metadata", "tabs"], searchTerms: ["detail", "resource", "sidebar", "generic", "详情", "资源", "侧边栏", "通用"], readiness: "adapter-required", dataMode: "controlled", devices: ["desktop", "responsive"], featured: true,
  },
  {
    slug: "model-detail-01",
    pageArchetype: "details", shell: "host", layoutStarterId: "two-column-primary-aside",
    title: "Model Detail", description: "A model detail page with API-key handoff, samples, benchmark data and endpoint information.",
    kind: "page", product: "zentrix", domains: ["model", "integration"], patterns: ["detail", "api reference"], searchTerms: ["model", "api key", "endpoint", "模型", "详情", "接口"], readiness: "adapter-required", dataMode: "api-ready", devices: ["desktop", "responsive"],
  },
  {
    slug: "model-detail-02",
    pageArchetype: "details", shell: "topnav", layoutStarterId: "top-nav-app-shell-01", pagePattern: "catalog-detail",
    title: "Model Analytics Detail", description: "A complete model analytics page with routing, pricing, performance, uptime and usage evidence.",
    kind: "page", product: "zentrix", domains: ["model", "analytics", "monitoring"], patterns: ["detail", "dashboard", "charts", "local navigation"], searchTerms: ["model analytics", "provider", "pricing", "uptime", "benchmark", "模型分析", "供应商", "价格", "可用性"], readiness: "adapter-required", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true,
  },
  {
    slug: "resource-list-page-01",
    pageArchetype: "lists-catalogs", shell: "sidebar", layoutStarterId: "sidebar-resource-list", pagePattern: "resource-list",
    title: "Resource List Page", description: "The standard Sidebar Basic application layout with its project overview replaced by a controlled resource DataTable.",
    kind: "page", product: "shared", domains: ["resource", "operations"], patterns: ["sidebar", "data table", "filter", "bulk action"], searchTerms: ["resource", "list", "page", "sidebar", "资源", "列表", "页面", "侧边栏"], readiness: "adapter-required", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true,
  },
  {
    slug: "resource-list-table-01",
    title: "Resource List Table", description: "A searchable, selectable resource inventory with status filters and reusable row actions.",
    kind: "block", product: "shared", domains: ["resource", "operations"], patterns: ["data table", "filter", "bulk action"], searchTerms: ["resource", "list", "table", "filter", "资源", "表格", "筛选"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive"], featured: true,
  },
  {
    slug: "member-department-01",
    layoutStarterId: "page-sidebar-workspace",
    title: "Member & Department", description: "A member directory and expandable department workspace with account status filters and responsive organization details.",
    kind: "block", product: "shared", domains: ["organization", "member management"], patterns: ["department tree", "data table", "filter"], searchTerms: ["member", "department", "organization", "account status", "成员", "部门", "组织架构"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive", "mobile"], featured: true,
  },
  {
    slug: "infinite-log-table-01",
    title: "Infinite Log Table", description: "A schema-driven virtualized log explorer with dynamic fields and filters, seek pagination, Live tailing, and record detail.",
    kind: "page", product: "shared", domains: ["observability", "monitoring"], patterns: ["infinite table", "log explorer", "live tail"], searchTerms: ["log", "infinite", "cursor", "schema", "日志", "观测", "字段", "筛选"], readiness: "copy-ready", dataMode: "api-ready", devices: ["desktop", "responsive", "mobile"], featured: true,
  },
  {
    slug: "file-manager-01",
    title: "File Manager", description: "A token-native file-management workspace with icon, list, and Finder-style column views.",
    kind: "block", product: "shared", domains: ["storage", "files", "content"], patterns: ["file browser", "tree", "column view"], searchTerms: ["file", "folder", "storage", "browser", "finder", "文件", "文件夹", "文件管理"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive"], featured: true,
  },
  {
    slug: "resource-metric-list-01",
    title: "Resource Metric List", description: "A compact resource inventory with status distribution bars for infrastructure health.",
    kind: "block", product: "zaiops", domains: ["resource", "monitoring"], patterns: ["metrics", "status"], searchTerms: ["metric", "resource", "status", "资源", "指标", "状态"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive"],
  },
  {
    slug: "resource-status-all-01",
    title: "Resource Status Overview", description: "A status summary with circular distribution, detailed counts and determinate coverage.",
    kind: "block", product: "zaiops", domains: ["resource", "monitoring"], patterns: ["status", "summary"], searchTerms: ["resource", "status", "summary", "资源", "状态", "概览"], readiness: "copy-ready", dataMode: "controlled", devices: ["desktop", "responsive"],
  },
  {
    slug: "top-nav-app-shell-01",
    pageArchetype: "layout-starters", shell: "topnav", layoutStarterId: "top-nav-app-shell-01",
    title: "TopNav App Shell", description: "A focused application frame with a centered TopNav and content area.",
    kind: "layout", product: "shared", domains: ["navigation", "application shell"], patterns: ["top navigation", "shell"], searchTerms: ["top nav", "layout", "shell", "navigation", "顶部导航", "应用框架", "布局"], readiness: "copy-ready", dataMode: "static", devices: ["desktop", "responsive"],
  },
  {
    slug: "zaiops-operations-01",
    pageArchetype: "dashboards", shell: "sidebar", layoutStarterId: "sidebar-resource-list",
    title: "ZAIops Operations", description: "An operations home page with environment overview, responsive sidebar and organization switching.",
    kind: "page", product: "zaiops", domains: ["operations", "navigation"], patterns: ["sidebar", "dashboard"], searchTerms: ["zaiops", "operations", "layout", "sidebar", "运维", "侧边栏", "工作台", "布局"], readiness: "copy-ready", dataMode: "static", devices: ["desktop", "responsive"], featured: true,
  },
  {
    slug: "zlrlist",
    pageArchetype: "lists-catalogs", shell: "sidebar", layoutStarterId: "sidebar-resource-list",
    title: "ZLR Protection Groups", description: "A protection-group workspace with site switching, list/detail views and row actions.",
    kind: "prototype", product: "zlr", domains: ["recovery", "protection group"], patterns: ["workspace", "list-detail"], searchTerms: ["zlr", "protection group", "recovery", "保护组", "容灾", "列表详情"], readiness: "demo-only", dataMode: "mock", devices: ["desktop", "responsive"], featured: true,
  },
];

export const artifactCatalog: readonly ArtifactEntry[] = artifactCatalogEntries.map((artifact) => ({
  ...artifact,
  registryName: registryNameForBlockSlug(artifact.slug),
  collection: artifactCollectionFor(artifact.slug),
  installation: installationFor(registryNameForBlockSlug(artifact.slug)),
}));

export function getArtifact(slug: string) {
  return artifactCatalog.find((artifact) => artifact.slug === slug);
}
