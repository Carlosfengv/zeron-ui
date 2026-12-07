"use client";
import { AgentQueueDemo } from "./AgentQueueDemo";
import { FallbackChainDemo } from "./FallbackChainDemo";

import { AgentRunDemo } from "./AgentRunDemo";
import { AgentRunsDemo } from "./AgentRunsDemo";
import { CreditTopUpDemo } from "./CreditTopUpDemo";
import { ArtifactDemo } from "./ArtifactDemo";
import { ToolCallsDemo } from "./ToolCallsDemo";
import { CitedAnswerDemo } from "./CitedAnswerDemo";
import { ChatThreadDemo } from "./ChatThreadDemo";
import { ChatWorkspaceDemo } from "./ChatWorkspaceDemo";
import { ChatMarkdownDemo } from "./ChatMarkdownDemo";
import { SectionedDataTableDemo } from "./SectionedDataTableDemo";
import { GroupedDataTableDemo } from "./GroupedDataTableDemo";
import { AgentTasksDemo } from "./AgentTasksDemo";
import { LocalModelsDemo } from "./LocalModelsDemo";
import { AppearanceSettingsDemo } from "./AppearanceSettingsDemo";
import { UsageTimelineDemo } from "./UsageTimelineDemo";
import { UsageForecastDemo } from "./UsageForecastDemo";
import { UsageBudgetForecastDemo } from "./UsageBudgetForecastDemo";
import { ContextWindowDemo } from "./ContextWindowDemo";
import { ContextWindowCompactDemo } from "./ContextWindowCompactDemo";
import { ModelSelectorDemo } from "./ModelSelectorDemo";
import { FleetHealthDemo } from "./FleetHealthDemo";
import { WebsiteAnalyticsDemo } from "./WebsiteAnalyticsDemo";

import { SalesConversionFunnelDemo } from "./SalesConversionFunnelDemo";

import { DesignStackDemo } from "./DesignStackDemo";

import { FileUploadDemo } from "./FileUploadDemo";

import { GettingStartedDemo } from "./GettingStartedDemo";

import { ModelRouterDemo } from "./ModelRouterDemo";
import { ProjectMonitorDemo } from "./ProjectMonitorDemo";
import { IntegrationMonitorsDemo } from "./IntegrationMonitorsDemo";
import { SecurityOverviewDemo } from "./SecurityOverviewDemo";
import { SupportAnalyticsDemo } from "./SupportAnalyticsDemo";
import { TransactionDetailsDemo } from "./TransactionDetailsDemo";
import { CostEstimateDemo } from "./CostEstimateDemo";
import { ResourceCostDemo } from "./ResourceCostDemo";
import { AccountActivityDemo } from "./AccountActivityDemo";
import { PlanUsageDemo } from "./PlanUsageDemo";
import { DeploymentDetailDemo } from "./DeploymentDetailDemo";
import { useMemo, useState } from "react";
import { Login01 } from "@zeron/blocks/login-01";
import { Signup01 } from "@zeron/blocks/signup-01";
import { AiGatewayOverviewDemo } from "@docs/pages/blocks/ai-gateway-overview-01/AiGatewayOverviewDemo";
import {
  AiGatewaySessionList,
  aiGatewaySessionListDemoQuery,
  createAiGatewaySessionListDemoData,
  type AiGatewaySessionListQuery,
} from "@zeron/blocks/ai-gateway-session-list-01";
import { ClusterEnvironmentDetailDemo as ClusterEnvironmentDetail } from "@docs/components/blocks/OperationsWorkspaceDemos";
import { ClusterEnvironmentListDemo, MonitoringAlertListDemo } from "./OperationsListDemos";
import { InspectionReportListDemo as InspectionReportList } from "@docs/components/blocks/OperationsWorkspaceDemos";
import { ServiceManagementDemo as ServiceManagement } from "@docs/components/blocks/OperationsWorkspaceDemos";
import { TrafficRules } from "@zeron/blocks/traffic-rules-01";
import { McpDetail } from "@zeron/blocks/mcp-detail-01";
import { ModelDetail } from "@zeron/blocks/model-detail-01";
import { ModelDetail02 } from "@zeron/blocks/model-detail-02";
import { PersonalModelUsage } from "@zeron/blocks/personal-model-usage-01";
import {
  CreditUsage,
  creditUsageDemoData,
  type CreditUsageCycle,
} from "@zeron/blocks/credit-usage-01";
import { StorageUsage, storageUsageDemoData } from "@zeron/blocks/storage-usage-01";
import { PersonalUsage } from "@zeron/blocks/personal-usage-01";
import { ResourceSettings } from "@zeron/blocks/resource-settings-01";
import { ProviderCreateForm } from "@zeron/blocks/provider-create-form-01";
import {
  FilterRuleBuilder,
  filterRuleBuilderDemoDraft,
  filterRuleBuilderDemoFields,
  filterRuleBuilderDemoPresets,
  filterRuleBuilderDemoValue,
} from "@zeron/blocks/filter-rule-builder-01";
import { RuleFlowEditorDemo as RuleFlowEditor } from "./RuleFlowEditorDemo";
import { ResourceCatalog } from "@zeron/blocks/resource-catalog-01";
import {
  defaultResourceDetailPageData,
  ResourceDetailPage,
} from "@zeron/blocks/resource-detail-page-01";
import { ResourceListPage } from "@zeron/blocks/resource-list-page-01";
import {
  defaultResourceListItems,
  ResourceListTable,
} from "@zeron/blocks/resource-list-table-01";
import { MemberDepartment } from "@zeron/blocks/member-department-01";
import { InfiniteLogTable } from "@zeron/blocks/infinite-log-table-01";
import { type FileManagerItem } from "@zeron/blocks/file-manager-01";
import { FileManagerDemo as FileManager } from "./FileManagerDemo";
import { ResourceMetricList } from "@zeron/blocks/resource-metric-list-01";
import { ResourceStatusAll } from "@zeron/blocks/resource-status-all-01";
import { TopNavAppShell } from "@zeron/blocks/top-nav-app-shell-01";
import { ZaiopsOperationsDemo, PersonalSettingsDemo, UserAccountDemo } from "./AccountBlocksDemo";
import { ZlrWorkspace } from "@zeron/blocks/zlrlist";
import { AgentMessageTraceDemo } from "./AgentMessageTraceDemo";
import { AgentTrace } from "@zeron/blocks/agent-trace-01";
import { AgentSessionDetail } from "@zeron/blocks/agent-session-detail-01";
import { Button } from "@zeron/ui/button";
import { DetailBlockPreviewShell } from "@docs/pages/blocks/_components/DetailBlockPreviewShell";
import type { StandaloneBlockSlug } from "./standalone-blocks";
import { PreviewToolbarProvider, PreviewToolbarSlot } from "@docs/components/content/PreviewToolbar";

const centeredDemoClass = "flex h-full min-h-0 w-full items-center justify-center overflow-auto bg-surface-base p-4 sm:p-8";

const fileManagerDemoItems: FileManagerItem[] = [
  { id: "design", kind: "folder", name: "Design", parentId: null, modifiedAt: "2026-08-18" },
  { id: "reports", kind: "folder", name: "Reports", parentId: null, modifiedAt: "2026-08-14" },
  { id: "brief", kind: "file", name: "Project brief.pdf", parentId: null, extension: "pdf", size: 2_450_000, modifiedAt: "2026-08-20" },
  { id: "roadmap", kind: "file", name: "Roadmap.xlsx", parentId: null, extension: "xlsx", size: 645_000, modifiedAt: "2026-08-19" },
];

function AiGatewaySessionListDemo() {
  const [query, setQuery] = useState<AiGatewaySessionListQuery>(() => ({
    ...aiGatewaySessionListDemoQuery,
  }));
  const data = useMemo(() => createAiGatewaySessionListDemoData(query), [query]);

  return (
    <AiGatewaySessionList
      actions={{ onQueryChange: setQuery }}
      className="h-full min-h-0"
      data={data}
      now={data.generatedAt}
      query={query}
    />
  );
}

function CreditUsageDemo() {
  const [cycle, setCycle] = useState<CreditUsageCycle>("current");
  const [autoSwitchEnabled, setAutoSwitchEnabled] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  return (
    <div className="flex h-full w-full items-center justify-center overflow-auto bg-surface-base p-4 sm:p-8">
      <div className="w-full max-w-[520px]">
        <CreditUsage
          actions={{
            onAutoSwitchChange: setAutoSwitchEnabled,
            onCycleChange: setCycle,
            onSetLimit: () => setFeedback("Limit controls opened."),
            onUpgrade: () => setFeedback("Upgrade flow opened."),
          }}
          autoSwitchEnabled={autoSwitchEnabled}
          cycle={cycle}
          data={creditUsageDemoData}
        />
        <p aria-live="polite" className="mt-3 min-h-5 text-center text-caption text-fg-muted">
          {feedback}
        </p>
      </div>
    </div>
  );
}

function FilterRuleBuilderDemo() {
  const [feedback, setFeedback] = useState("Draft a rule or apply the current filter set.");

  return (
    <div className="flex h-full w-full items-start justify-center overflow-auto bg-surface-base p-4 sm:p-8">
      <div className="w-full max-w-3xl">
        <FilterRuleBuilder
          defaultDraft={filterRuleBuilderDemoDraft}
          defaultValue={filterRuleBuilderDemoValue}
          fields={filterRuleBuilderDemoFields}
          onApply={(filters) => setFeedback(`${filters.length} filters applied.`)}
          onCancel={(filters) => setFeedback(`Changes cancelled. ${filters.length} filters restored.`)}
          presets={filterRuleBuilderDemoPresets}
          resultCount={128}
        />
        <p aria-live="polite" className="mt-3 min-h-5 text-center text-caption text-fg-muted">{feedback}</p>
      </div>
    </div>
  );
}

export function StandaloneBlockDemo({ slug }: { slug: StandaloneBlockSlug }) {
  return <PreviewToolbarProvider floating>
    <StandaloneBlockContent key={slug} slug={slug} />
    <PreviewToolbarSlot />
  </PreviewToolbarProvider>;
}

function StandaloneBlockContent({ slug }: { slug: StandaloneBlockSlug }) {
  switch (slug) {
    case "agent-queue-01":
      return <AgentQueueDemo />;
    case "fallback-chain-01":
      return <FallbackChainDemo />;
    case "agent-run-01":
      return <AgentRunDemo />;
    case "agent-runs-01":
      return <AgentRunsDemo />;
    case "cited-answer-01":
      return <CitedAnswerDemo />;
    case "tool-calls-01":
      return <ToolCallsDemo />;
    case "credit-top-up-01":
      return <CreditTopUpDemo />;
    case "artifact-01":
      return <ArtifactDemo />;
    case "chat-workspace-01":
      return <ChatWorkspaceDemo />;
    case "chat-thread-01":
      return <ChatThreadDemo />;
    case "chat-markdown-01":
      return <ChatMarkdownDemo />;
    case "grouped-data-table-02":
      return <SectionedDataTableDemo />;
    case "grouped-data-table-01":
      return <GroupedDataTableDemo />;
    case "agent-tasks-01":
      return <AgentTasksDemo />;
    case "appearance-settings-01":
      return <AppearanceSettingsDemo />;
    case "context-window-01":
      return <ContextWindowDemo />;
    case "context-window-02":
      return <ContextWindowCompactDemo />;
    case "model-selector-01":
      return <ModelSelectorDemo />;
    case "fleet-health-01":
      return <FleetHealthDemo />;
    case "design-stack-01":
      return <DesignStackDemo />;
    case "file-upload-01":
      return <FileUploadDemo />;
    case "login-01":
      return <Login01 />;
    case "signup-01":
      return <Signup01 />;
    case "ai-gateway-overview-01":
      return <AiGatewayOverviewDemo />;
    case "ai-gateway-session-list-01":
      return <AiGatewaySessionListDemo />;
    case "agent-message-trace-01":
      return <AgentMessageTraceDemo />;
    case "agent-trace-01":
      return <AgentTrace className="h-full min-h-0 rounded-none border-0" />;
    case "agent-session-detail-01":
      return <AgentSessionDetail className="h-full min-h-0" />;
    case "cluster-environment-detail-01":
      return <ClusterEnvironmentDetail className="h-full" />;
    case "cluster-environment-list-01":
      return <ClusterEnvironmentListDemo />;
    case "inspection-report-list-01":
      return <InspectionReportList className="h-full min-h-0" />;
    case "monitoring-alert-list-01":
      return <MonitoringAlertListDemo />;
    case "service-management-01":
      return <ServiceManagement className="h-full min-h-0" />;
    case "traffic-rules-01":
      return <TrafficRules className="h-full min-h-0" />;
    case "mcp-detail-01":
      return <DetailBlockPreviewShell active="mcp"><McpDetail /></DetailBlockPreviewShell>;
    case "model-detail-01":
      return <DetailBlockPreviewShell active="models"><ModelDetail /></DetailBlockPreviewShell>;
    case "model-detail-02":
      return <ModelDetail02 className="h-full min-h-0" />;
    case "personal-settings-01":
      return <PersonalSettingsDemo />;
    case "personal-model-usage-01":
      return <PersonalModelUsage />;
    case "local-models-01":
      return <LocalModelsDemo />;
    case "storage-usage-01":
      return <div className={centeredDemoClass}><div className="w-full max-w-4xl"><StorageUsage data={storageUsageDemoData} /></div></div>;
    case "model-router-01":
      return <ModelRouterDemo />;
    case "project-monitor-01":
      return <ProjectMonitorDemo />;
    case "integration-monitors-01":
      return <IntegrationMonitorsDemo />;
    case "security-overview-01":
      return <SecurityOverviewDemo />;
    case "support-analytics-01":
      return <SupportAnalyticsDemo />;
    case "sales-conversion-funnel-01":
      return <SalesConversionFunnelDemo />;
    case "website-analytics-01":
      return <WebsiteAnalyticsDemo />;
    case "transaction-details-01":
      return <TransactionDetailsDemo />;
    case "cost-estimate-01":
      return <CostEstimateDemo />;
    case "usage-timeline-01":
      return <UsageTimelineDemo />;
    case "resource-cost-01":
      return <ResourceCostDemo />;
    case "usage-forecast-02":
      return <UsageBudgetForecastDemo />;
    case "usage-forecast-01":
      return <UsageForecastDemo />;
    case "account-activity-01":
      return <AccountActivityDemo />;
    case "plan-usage-01":
      return <PlanUsageDemo />;
    case "getting-started-01":
      return <GettingStartedDemo />;
    case "deployment-detail-01":
      return <DeploymentDetailDemo />;
    case "credit-usage-01":
      return <CreditUsageDemo />;
    case "personal-usage-01":
      return <PersonalUsage />;
    case "resource-settings-01":
      return <ResourceSettings />;
    case "provider-create-form-01":
      return <div className="h-full bg-surface-base"><ProviderCreateForm /></div>;
    case "filter-rule-builder-01":
      return <FilterRuleBuilderDemo />;
    case "rule-flow-editor-01":
      return <div className="h-full min-h-0 overflow-hidden bg-surface-raised p-3 sm:p-6"><RuleFlowEditor /></div>;
    case "resource-catalog-01":
      return <ResourceCatalog />;
    case "resource-detail-page-01":
      return (
        <ResourceDetailPage
          className="h-full min-h-0"
          data={defaultResourceDetailPageData}
        />
      );
    case "resource-list-page-01":
      return <ResourceListPage className="h-full min-h-0" />;
    case "resource-list-table-01":
      return <div className="h-full overflow-auto bg-surface-raised p-3 sm:p-6"><ResourceListTable resources={defaultResourceListItems} /></div>;
    case "member-department-01":
      return <div className="h-full overflow-hidden bg-surface-raised p-3 sm:p-6"><MemberDepartment className="h-full" /></div>;
    case "infinite-log-table-01":
      return <div className="h-full overflow-hidden bg-surface-raised"><InfiniteLogTable className="h-full border-0" /></div>;
    case "file-manager-01":
      return <div className="h-full overflow-auto bg-surface-raised p-3 sm:p-6"><FileManager className="h-full" items={fileManagerDemoItems} /></div>;
    case "resource-metric-list-01":
      return <div className={centeredDemoClass}><ResourceMetricList /></div>;
    case "resource-status-all-01":
      return <div className={centeredDemoClass}><ResourceStatusAll /></div>;
    case "top-nav-app-shell-01":
      return (
        <TopNavAppShell
          className="h-full rounded-none border-0"
          brand="Zentrix"
          context="Capability center"
          activeHref="#mcp"
          actions={<Button type="button" size="md" variant="neutral" className="whitespace-nowrap px-2">Sign in</Button>}
          navigation={[
            { label: "Home", href: "#home" },
            { label: "Models", href: "#models" },
            { label: "MCP", href: "#mcp" },
          ]}
        >
          <section className="p-5 sm:p-6">
            <p className="text-caption text-fg-muted">MCP marketplace</p>
            <h1 className="mt-1 text-title text-fg-default">Extend your agents with reusable capabilities.</h1>
            <p className="mt-2 max-w-lg text-body text-fg-muted">A calm, top-led application frame for products where navigation should not compete with the working surface.</p>
          </section>
        </TopNavAppShell>
      );
    case "user-account-01":
      return <div className={centeredDemoClass}><UserAccountDemo /></div>;
    case "zaiops-operations-01":
      return <ZaiopsOperationsDemo />;
    case "zlrlist":
      return <ZlrWorkspace />;
  }
}
