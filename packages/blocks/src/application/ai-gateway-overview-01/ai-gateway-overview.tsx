"use client";

import { Alert, AlertTitle, AlertDescription, AlertAction } from "@zeron/ui/alert";

import { useRef, useState, type ReactNode } from "react";
import { ChartLegend } from "@zeron/ui/chart-primitives";
import { Badge } from "@zeron/ui/badge";
import { Button } from "@zeron/ui/button";
import { Card, CardContent, CardHeader } from "@zeron/ui/card";
import { Container, ContainerBody, ContainerHeader } from "@zeron/ui/container";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyIllustration,
  EmptyMedia,
  EmptyTitle,
} from "@zeron/ui/empty";
import { InlineNotice, InlineNoticeAction, InlineNoticeContent } from "@zeron/ui/inline-notice";
import { MetricCard } from "@zeron/ui/metric-card";
import {
  PageActions,
  PageBody,
  PageContent,
  PageDescription,
  PageHeader,
  PageHeaderContent,
  PageLayout,
  PageTitle,
} from "@zeron/ui/page-layout";
import { SidebarProvider, SidebarTrigger } from "@zeron/ui/sidebar";
import { Skeleton } from "@zeron/ui/skeleton";
import { TabItem, Tabs, TabsList } from "@zeron/ui/tabs";
import { useIcon, type IconName } from "@zeron/ui/system/icon-context";
import { cn } from "@zeron/ui/system/utils";
import {
  AiGatewayWorkspaceSidebar,
  resolveAiGatewaySidebarConfig,
} from "../ai-gateway-workspace-sidebar";
import {
  CostBarChart,
  ErrorRateChart,
  LatencyDistributionChart,
  LatencySparkline,
  MetricSeriesChart,
  ProviderCostDonut,
  providerChartColor,
  ProviderRequestsChart,
  RequestsAreaChart,
  TokensAreaChart,
} from "./ai-gateway-overview-charts";
import type {
  AiGatewayMetricSeries,
  AiGatewayOverviewLabels,
  AiGatewayOverviewProps,
  AiGatewayOverviewRange,
  AiGatewayProviderUsage,
  AiGatewaySlowOperation,
  AiGatewayTopUser,
} from "./ai-gateway-overview-types";

const defaultLabels: AiGatewayOverviewLabels = {
  title: "Overview",
  description: "Monitor AI gateway traffic, spend, latency, tokens, and reliability.",
  rangeLabel: "Time range",
  refresh: "Refresh metrics",
  requests: "Requests",
  totalCost: "Total cost",
  p95Latency: "p95 latency",
  tokens: "Tokens",
  errorRate: "Error rate",
  inputTokens: "Input",
  outputTokens: "Output",
  requestsOverTime: "Requests over time",
  costOverTime: "Cost over time",
  tokensOverTime: "Tokens over time",
  requestsByProvider: "Requests by provider",
  latencyOverTime: "p95 latency",
  errorsOverTime: "Error rate",
  metricSeries: "Metric series",
  metricSeriesDescription: "Key operational signals reported by the gateway.",
  latencyDistribution: "Latency distribution",
  costByProvider: "Cost by provider",
  slowestOperations: "Slowest operations",
  topUsers: "Top users",
  noUsersTitle: "No user attribution yet",
  noUsersDescription: "User-level usage appears here when identity metadata is available.",
  noDataTitle: "No gateway data",
  noDataDescription: "There is no telemetry for the selected time range.",
  errorTitle: "Gateway metrics could not be loaded.",
  retry: "Retry",
  unavailable: "Unavailable",
  requestsUnit: "requests",
  errorsUnit: "errors",
  locationLabel: "Current location",
  loadingLabel: "Loading gateway overview",
  lastWindow: "Selected window",
  peakPerDay: "Peak per interval",
  refreshing: "Refreshing metrics. The previous results remain visible.",
  stale: "Data is out of date. The previous results remain visible.",
  previousData: "Showing the previous results.",
};

const rangeLabels: Record<AiGatewayOverviewRange, string> = {
  "1d": "1d",
  "7d": "7d",
  "30d": "30d",
  "90d": "90d",
};

function formatter(locale: string, options?: Intl.NumberFormatOptions) {
  return new Intl.NumberFormat(locale, options);
}

function DashboardCard({
  children,
  className,
  contentClassName,
  description,
  title,
}: {
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  description?: ReactNode;
  title: string;
}) {
  return (
    <Card className={cn("min-w-0 rounded-2xl bg-hover pb-2", className)}>
      <CardHeader className="gap-1 px-4 pt-4">
        <h2 className="text-body font-medium text-fg-default">{title}</h2>
        {description ? <div className="text-label text-fg-muted">{description}</div> : null}
      </CardHeader>
      <CardContent className={cn("min-w-0 px-4 pt-4", contentClassName)}>{children}</CardContent>
    </Card>
  );
}

function SummaryTile({
  icon,
  label,
  meta,
  tone = "default",
  value,
}: {
  icon: IconName | "currency";
  label: string;
  meta?: string;
  tone?: "default" | "critical";
  value: ReactNode;
}) {
  const FallbackIcon = useIcon(icon === "currency" ? "circle" : icon);

  return (
    <section className="flex min-w-0 flex-col rounded-2xl bg-hover p-4">
      <MetricCard
        className="w-full border-0 bg-transparent p-0 shadow-none"
        label={label}
        labelClassName="text-label font-medium"
        leading={
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-surface-floating text-label font-medium text-fg-default">
            {icon === "currency" ? "$" : <FallbackIcon aria-hidden size={16} strokeWidth={1.5} />}
          </span>
        }
        meta={meta}
        tone={tone}
        value={value}
      />
    </section>
  );
}

function MetricPanel({
  locale,
  metric,
  timeZone,
}: {
  locale: string;
  metric: AiGatewayMetricSeries;
  timeZone: string;
}) {
  const value = metric.currentValue === null
    ? "—"
    : `${formatter(locale, { maximumFractionDigits: 1 }).format(metric.currentValue)}${metric.unit}`;

  return (
    <Card className="min-w-0 rounded-xl bg-surface-floating pb-3">
      <CardHeader className="px-3 pt-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate text-label font-medium text-fg-default">{metric.label}</h3>
            <p className="mt-0.5 text-label text-fg-subtle">{metric.aggregation}</p>
          </div>
          <span className="shrink-0 text-body font-medium tabular-nums text-fg-default">{value}</span>
        </div>
      </CardHeader>
      <CardContent className="px-3 pt-2">
        <MetricSeriesChart locale={locale} metric={metric} timeZone={timeZone} />
      </CardContent>
    </Card>
  );
}

function LoadingDashboard({ label }: { label?: string }) {
  return (
    <div aria-label={label} className="grid gap-4" role="status">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-3">
        {Array.from({ length: 5 }, (_, index) => (
          <div className="rounded-2xl bg-hover p-4" key={index}>
            <Skeleton className="h-7 w-28" />
            <Skeleton className="mt-5 h-9 w-24" />
            <Skeleton className="mt-2 h-4 w-20" />
          </div>
        ))}
      </div>
      {Array.from({ length: 5 }, (_, index) => (
        <div className="rounded-2xl bg-hover p-4" key={index}>
          <Skeleton className="h-5 w-40" />
          <Skeleton className="mt-5 h-52 w-full" />
        </div>
      ))}
    </div>
  );
}

function DataRow({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick?: () => void;
}) {
  if (onClick) {
    return (
      <button className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2 text-left hover:bg-hover focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-focus-ring" onClick={onClick} type="button">
        {children}
      </button>
    );
  }

  return <div className="flex items-center justify-between gap-3 px-2 py-2">{children}</div>;
}

function ProviderCostList({
  formatCost,
  onSelect,
  providers,
}: {
  formatCost: (value: number) => string;
  onSelect?: (providerId: string) => void;
  providers: AiGatewayProviderUsage[];
}) {
  return <ChartLegend onSelect={onSelect} items={providers.map((provider) => ({ id: provider.id, label: provider.name, color: providerChartColor(provider.id), value: formatCost(provider.costMicros) }))} />;
}

function OperationsList({
  formatLatency,
  onSelect,
  operations,
}: {
  formatLatency: (value: number | null) => string;
  onSelect?: (operationId: string) => void;
  operations: AiGatewaySlowOperation[];
}) {
  return (
    <div className="divide-y divide-border">
      {operations.map((operation) => (
        <DataRow key={operation.id} onClick={onSelect ? () => onSelect(operation.id) : undefined}>
          <span className="min-w-0">
            <span className="block truncate text-body font-medium text-fg-default">{operation.name}</span>
            <span className="mt-0.5 block text-label text-fg-muted">{operation.kind}</span>
          </span>
          <Badge color="orange" size="sm">{formatLatency(operation.p95LatencyMs)}</Badge>
        </DataRow>
      ))}
    </div>
  );
}

function UsersList({
  labels,
  onSelect,
  users,
}: {
  labels: AiGatewayOverviewLabels;
  onSelect?: (userId: string) => void;
  users: AiGatewayTopUser[];
}) {
  if (users.length === 0) {
    return (
      <Empty className="min-h-44" density="compact" reason="no-data" scope="inline">
        <EmptyMedia variant="illustration"><EmptyIllustration variant="analytics" /></EmptyMedia>
        <EmptyHeader>
          <EmptyTitle>{labels.noUsersTitle}</EmptyTitle>
          <EmptyDescription>{labels.noUsersDescription}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="divide-y divide-border">
      {users.map((user) => (
        <DataRow key={user.id} onClick={onSelect ? () => onSelect(user.id) : undefined}>
          <span className="truncate text-body text-fg-default">{user.label}</span>
          <span className="text-body font-medium tabular-nums text-fg-default">{user.requestCount}</span>
        </DataRow>
      ))}
    </div>
  );
}

export function AiGatewayOverview({
  actions,
  availableRanges = ["1d", "7d", "30d", "90d"],
  className,
  data,
  error,
  labels: labelsProp,
  locale = "en-US",
  range,
  sidebar: sidebarProp,
  sidebarTrigger,
  status = "ready",
  stale = false,
  statusMessage,
  timeZone,
  ...props
}: AiGatewayOverviewProps) {
  const labels = { ...defaultLabels, ...labelsProp };
  const [pending, setPending] = useState<"refresh" | "retry" | null>(null);
  const inFlight = useRef(false);
  const [actionError, setActionError] = useState<{ data: typeof data; range: typeof range; message: string } | null>(null);
  const requestBusy = status === "loading" || status === "refreshing";
  const busy = requestBusy || pending !== null;
  const currentError = actionError?.data === data && actionError.range === range ? actionError.message : undefined;
  const failed = status === "error" || currentError !== undefined;
  async function runAction(kind: "refresh" | "retry") {
    const callback = kind === "refresh" ? actions?.onRefresh : actions?.onRetry;
    if (!callback || inFlight.current || requestBusy) return;
    inFlight.current = true;
    setPending(kind);
    setActionError(null);
    try {
      await callback();
    } catch (cause) {
      setActionError({ data, range, message: cause instanceof Error && cause.message ? cause.message : labels.errorTitle });
    } finally {
      inFlight.current = false;
      setPending(null);
    }
  }
  const retryAction = actions?.onRetry ? <Button disabled={busy} loading={pending === "retry"} onClick={() => void runAction("retry")}>{labels.retry}</Button> : undefined;
  const RefreshIcon = useIcon("rotate-ccw");
  const OverviewIcon = useIcon("home");
  const sidebarConfig = resolveAiGatewaySidebarConfig(sidebarProp);
  const resolvedTimeZone = timeZone ?? data?.window.timeZone ?? "UTC";
  const compact = formatter(locale, { notation: "compact", maximumFractionDigits: 1 });
  const percent = formatter(locale, { style: "percent", maximumFractionDigits: 1 });
  const money = data
    ? formatter(locale, { style: "currency", currency: data.window.currency, maximumFractionDigits: 2 })
    : formatter(locale, { style: "currency", currency: "USD", maximumFractionDigits: 2 });
  const formatCost = (micros: number) => money.format(micros / 1_000_000);
  const formatLatency = (value: number | null) => {
    if (value === null) return labels.unavailable;
    return value >= 1000 ? `${formatter(locale, { maximumFractionDigits: 2 }).format(value / 1000)}s` : `${Math.round(value)}ms`;
  };

  const pageIntro = (
    <header className="flex min-w-0 flex-wrap items-start justify-between gap-3 pb-1 max-sm:flex-col">
      <div className="min-w-0">
        <PageTitle className="text-heading font-semibold">{labels.title}</PageTitle>
        <PageDescription>{labels.description}</PageDescription>
      </div>
      <PageActions>
        <Tabs
          onValueChange={(value) => actions?.onRangeChange?.(value as AiGatewayOverviewRange)}
          value={range}
          variant="pill"
        >
          <TabsList activationMode="manual" aria-label={labels.rangeLabel}>
            {availableRanges.map((item) => (
              <TabItem
                disabled={!actions?.onRangeChange}
                key={item}
                label={rangeLabels[item]}
                value={item}
              />
            ))}
          </TabsList>
        </Tabs>
        {actions?.onRefresh ? (
          <Button
            aria-label={labels.refresh}
            iconOnly
            disabled={busy}
            loading={status === "refreshing" || pending === "refresh"}
            onClick={() => void runAction("refresh")}
            size="sm"
            type="button"
            variant="tertiary"
          >
            <RefreshIcon aria-hidden />
          </Button>
        ) : null}
      </PageActions>
    </header>
  );

  const dashboard = requestBusy && !data ? (
    <LoadingDashboard label={labels.loadingLabel} />
  ) : !data && failed ? (
    <div className="flex min-w-0 w-full items-center justify-center min-h-[min(60vh,36rem)] px-6 py-12 sm:px-10 sm:py-16"><Alert status="danger" role={Boolean(currentError) ? "alert" : "group"} className="w-full max-w-xl"><AlertTitle>{labels.errorTitle}</AlertTitle><AlertDescription>{currentError ?? error}</AlertDescription><AlertAction>{retryAction}</AlertAction></Alert></div>
  ) : data ? (
    <div className="grid gap-4">
      {failed ? (
        <InlineNotice tone="danger" variant="emphasized" role={currentError ? "alert" : undefined}>
          <InlineNoticeContent>{currentError ?? error ?? labels.errorTitle} {labels.previousData ?? defaultLabels.previousData}</InlineNoticeContent>
          {retryAction && <InlineNoticeAction>{retryAction}</InlineNoticeAction>}
        </InlineNotice>
      ) : null}
      {stale && !failed ? <InlineNotice tone="warning" variant="emphasized"><InlineNoticeContent>{statusMessage ?? labels.stale ?? defaultLabels.stale}</InlineNoticeContent></InlineNotice> : null}
      {busy ? <InlineNotice variant="emphasized" tone="info"><span aria-hidden="true" className="inline-flex h-5 shrink-0 items-center [&_svg]:size-4"><span className="inline-flex animate-spin motion-reduce:animate-none"><RefreshIcon /></span></span><InlineNoticeContent>{labels.refreshing ?? defaultLabels.refreshing}</InlineNoticeContent></InlineNotice> : null}

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-3">
        <SummaryTile icon="rocket" label={labels.requests} meta={labels.lastWindow} value={compact.format(data.summary.requests)} />
        <SummaryTile icon="currency" label={labels.totalCost} meta={data.window.currency} value={formatCost(data.summary.costMicros)} />
        <SummaryTile icon="clock" label={labels.p95Latency} meta={labels.lastWindow} value={formatLatency(data.summary.p95LatencyMs)} />
        <SummaryTile icon="hash" label={labels.tokens} meta={`${labels.inputTokens} + ${labels.outputTokens}`} value={compact.format(data.summary.inputTokens + data.summary.outputTokens)} />
        <SummaryTile icon="circle-x" label={labels.errorRate} meta={`${compact.format(data.summary.errors)} ${labels.errorsUnit}`} tone={data.summary.errorRate > 0.1 ? "critical" : "default"} value={percent.format(data.summary.errorRate)} />
      </div>

      <DashboardCard description={`${compact.format(data.summary.requests)} ${labels.requestsUnit}`} title={labels.requestsOverTime}>
        <RequestsAreaChart data={data.timeSeries} label={labels.requests} locale={locale} timeZone={resolvedTimeZone} />
      </DashboardCard>

      <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        <DashboardCard description={formatCost(data.summary.costMicros)} title={labels.costOverTime}>
          <CostBarChart data={data.timeSeries} formatCost={formatCost} label={labels.totalCost} locale={locale} timeZone={resolvedTimeZone} />
        </DashboardCard>
        <DashboardCard description={compact.format(data.summary.inputTokens + data.summary.outputTokens)} title={labels.tokensOverTime}>
          <TokensAreaChart data={data.timeSeries} labels={{ input: labels.inputTokens, output: labels.outputTokens }} locale={locale} timeZone={resolvedTimeZone} />
        </DashboardCard>
      </div>

      <div className="grid min-w-0 gap-4 xl:grid-cols-3">
        <DashboardCard title={labels.requestsByProvider}>
          <ProviderRequestsChart data={data.providers} label={labels.requests} locale={locale} />
        </DashboardCard>
        <DashboardCard description={formatLatency(data.summary.p95LatencyMs)} title={labels.latencyOverTime}>
          <LatencySparkline data={data.timeSeries} formatLatency={formatLatency} label={labels.p95Latency} locale={locale} timeZone={resolvedTimeZone} />
        </DashboardCard>
        <DashboardCard description={percent.format(data.summary.errorRate)} title={labels.errorsOverTime}>
          <ErrorRateChart data={data.timeSeries} label={labels.errorRate} locale={locale} timeZone={resolvedTimeZone} />
        </DashboardCard>
      </div>

      <DashboardCard contentClassName="px-2 pt-2" description={labels.metricSeriesDescription} title={labels.metricSeries}>
        <div className="grid min-w-0 gap-2 lg:grid-cols-2 xl:grid-cols-3">
          {data.metrics.map((metric) => <MetricPanel key={metric.id} locale={locale} metric={metric} timeZone={resolvedTimeZone} />)}
        </div>
      </DashboardCard>

      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <Container>
          <ContainerHeader className="py-1.5">
            <h2 className="text-body font-medium text-fg-default">{labels.latencyDistribution}</h2>
          </ContainerHeader>
          <ContainerBody>
            <LatencyDistributionChart
              buckets={data.latencyDistribution}
              locale={locale}
              percentiles={{ p50: data.summary.p50LatencyMs, p95: data.summary.p95LatencyMs, p99: data.summary.p99LatencyMs }}
              requestLabel={labels.requests}
            />
          </ContainerBody>
        </Container>
        <Container>
          <ContainerHeader className="py-1.5">
            <h2 className="text-body font-medium text-fg-default">{labels.costByProvider}</h2>
          </ContainerHeader>
          <ContainerBody>
            <div className="grid h-full min-w-0 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-center">
              <ProviderCostDonut className="h-44" data={data.providers} total={data.summary.costMicros} unassignedLabel={labels.unassignedCost ?? "Unassigned"} formatCost={formatCost} />
              <ProviderCostList formatCost={formatCost} onSelect={actions?.onProviderSelect} providers={data.providers} />
            </div>
            {data.summary.costMicros > data.providers.reduce((sum, provider) => sum + provider.costMicros, 0) && <p className="mt-3 text-label text-fg-subtle">{labels.unassignedCost ?? "Unassigned"} · {formatCost(data.summary.costMicros - data.providers.reduce((sum, provider) => sum + provider.costMicros, 0))}</p>}
            {data.summary.costMicros < data.providers.reduce((sum, provider) => sum + provider.costMicros, 0) && <p className="mt-3 text-label text-fg-warning">{labels.inconsistentCost ?? "Provider costs exceed the total. Check the reporting scope."}</p>}
          </ContainerBody>
        </Container>
      </div>

      <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        <Container>
          <ContainerHeader className="py-1.5">
            <h2 className="text-body font-medium text-fg-default">{labels.slowestOperations}</h2>
          </ContainerHeader>
          <ContainerBody>
            <OperationsList formatLatency={formatLatency} onSelect={actions?.onOperationSelect} operations={data.slowestOperations} />
          </ContainerBody>
        </Container>
        <Container>
          <ContainerHeader className="py-1.5">
            <h2 className="text-body font-medium text-fg-default">{labels.topUsers}</h2>
          </ContainerHeader>
          <ContainerBody>
            <UsersList labels={labels} onSelect={actions?.onUserSelect} users={data.topUsers} />
          </ContainerBody>
        </Container>
      </div>
    </div>
  ) : (
    <Empty reason="no-data" scope="page">
      <EmptyMedia variant="illustration"><EmptyIllustration variant="analytics" /></EmptyMedia>
      <EmptyHeader>
        <EmptyTitle>{labels.noDataTitle}</EmptyTitle>
        <EmptyDescription>{labels.noDataDescription}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );

  const content = (
    <section
      className={cn("flex h-full min-h-[42rem] min-w-0 overflow-hidden bg-surface-base", className)}
      {...props}
    >
      {sidebarConfig ? (
        <AiGatewayWorkspaceSidebar actions={actions} config={sidebarConfig} />
      ) : null}

      <PageLayout
        aria-busy={busy}
        className="h-full min-w-0 flex-1"
        size="full"
      >
        <PageHeader className="h-control-sm py-0 max-sm:flex-row">
          <div className="flex h-full min-w-0 items-center gap-2">
            {sidebarConfig ? <SidebarTrigger className="shrink-0 xl:hidden" label="Open AI gateway navigation" size="xs" /> : sidebarTrigger}
            <PageHeaderContent className="h-full" icon={OverviewIcon}>
              <nav aria-label={labels.locationLabel} className="text-body font-medium text-fg-default">{labels.title}</nav>
            </PageHeaderContent>
          </div>
        </PageHeader>
        <PageContent className="overflow-x-hidden overflow-y-auto overscroll-contain rounded-2xl">
          <PageBody className="max-w-[1620px] flex-none overflow-visible overscroll-auto p-4 sm:p-5">
            <div className="grid gap-4 pb-20" id="overview">
              {pageIntro}
              {dashboard}
            </div>
          </PageBody>
        </PageContent>
      </PageLayout>
    </section>
  );

  return sidebarConfig ? (
    <SidebarProvider breakpointBehavior="drawer">{content}</SidebarProvider>
  ) : content;
}
