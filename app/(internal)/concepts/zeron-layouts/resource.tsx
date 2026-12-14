"use client";

import { useRef, useState, type ReactNode, type Ref } from "react";
import { useIcon } from "@zeron/icons/context";
import {
  defaultResourceDetailPageData, ResourceDetailPage, type ResourceDetailPageChange, type ResourceDetailPageData,
} from "@zeron/blocks/resource-detail-page-01";
import { ResourceListItemIcon, type ResourceListItem } from "@zeron/blocks/resource-list-table-01";
import { Area, AreaChart } from "@zeron/ui/area-chart";
import { Badge } from "@zeron/ui/badge";
import { Button } from "@zeron/ui/button";
import { ChartTooltip, Grid, XAxis, YAxis } from "@zeron/ui/chart-core";
import { DetailList, DetailListItem, DetailListLabel, DetailListSection, DetailListSectionLabel, DetailListValue } from "@zeron/ui/detail-list";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@zeron/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@zeron/ui/field";
import { Input } from "@zeron/ui/input";
import {
  PageActions, PageAside, PageBody, PageColumns, PageContent, PageContentHeader, PageHeaderContent,
  PageLayout, PagePrimary, PageTitle,
} from "@zeron/ui/page-layout";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@zeron/ui/select";
import { Switch } from "@zeron/ui/switch";
import { Tabs, TabsList, TabItem } from "@zeron/ui/tabs";
import { Textarea } from "@zeron/ui/textarea";
import { toast } from "@zeron/ui/toast";
import { demoConnectorScope } from "../../zentrix-workspace/_components/connector-scope";
import { groups, openView } from "./catalog";
import { Glyph, Heading } from "./navigation";
import { useSession } from "./session";

export function Status({ item }: { item: ResourceListItem }) {
  const enabled = item.status === "enabled";
  return <Badge status={enabled ? "info" : "neutral"} variant="strong" size="sm">{enabled ? "已启用" : "草稿"}</Badge>;
}

function Facts({ item }: { item: ResourceListItem }) {
  return <DetailList>
    {[["连接器 ID", item.id], ["所属分组", item.category], ["可见范围", item.visibility], ["维护人", "林晓"]].map(([label, value]) =>
      <DetailListItem key={label}>
        <DetailListLabel>{label}</DetailListLabel>
        <DetailListValue>{value}</DetailListValue>
      </DetailListItem>)}
  </DetailList>;
}

export type Connector = ResourceListItem & {
  tags?: readonly string[];
  securityLevel?: string;
  protection?: ResourceDetailPageData["protection"];
};

const dailyCalls = [420, 680, 603, 817, 956, 870, 814, 1075, 1241, 985, 723, 745, 805, 912, 1490,
  1531, 1186, 1152, 987, 1072, 1220, 1035, 1287, 1810, 1746, 1452, 1364, 1572, 1930, 2038];

function activityData(item: ResourceListItem) {
  return dailyCalls.map((count, i) => ({
    date: new Date(Date.UTC(2026, 11, i - 16, 12)).toISOString().slice(0, 10),
    调用次数: Math.round(count * (0.7 + item.id.length / 12)),
  }));
}

const tools: NonNullable<ResourceDetailPageData["tools"]> = [
  { id: "search", name: "检索资源", iconName: "search", description: "按关键词查找匹配的内容" },
  { id: "list", name: "浏览资源", iconName: "grid", description: "查看资源列表" },
  { id: "get", name: "读取详情", iconName: "file-text", description: "查看单条资源的详细信息" },
];

function connectorDetail(item: Connector, index: number, total: number): ResourceDetailPageData {
  const published = item.status === "enabled";
  const { security, protection } = defaultResourceDetailPageData;
  // Treat edited names and descriptions as plain text in the Markdown overview.
  const escapeText = (value: string) => value.replace(/\s+/g, " ").replace(/[!"#$%&'()*+,./:;<=>?@[\\\]^`{|}~_-]/g, "\\$&");
  const scopeResources = demoConnectorScope(item) ?? [];
  const types = [...new Set(scopeResources.map(row => row.type))];
  return {
    id: item.id, name: item.name, description: item.description, status: "已启用",
    recordIndex: index + 1, recordTotal: total, tools,
    sectionCounts: { tools: tools.length, scope: scopeResources.length },
    source: item.id.startsWith("custom-") ? "工作区" : "应用市场", version: item.version ?? "v1.0",
    categories: item.tags ?? [item.category!], categoryOptions: groups.map(group => group.name), published,
    authentication: { endpoint: "https://example.invalid/mcp/" + item.id, transport: "streamable_http", credentialStatus: "演示凭证" },
    security: { ...security, level: item.securityLevel ?? security.level, description: "调用时按所选级别检查权限，并记录操作审计。" },
    protection: item.protection ?? protection,
    scopeResources,
    sectionDetails: {
      scope: [{ title: "范围信息", fields: [
        { label: "可见范围", value: item.visibility ?? "—" },
        { label: "资源类型", value: types.join("、") || "—" },
        { label: "资源数量", value: scopeResources.length },
      ] }],
    },
    markdown: [
      "## " + escapeText(item.name) + " 连接器",
      escapeText(item.description),
      "### 主要能力",
      "- 使用 `" + tools[0].id + "` 按关键词检索资源。\n- 将查询结果交给工作区内的智能体，用于问答与协作。",
      "### 调用说明",
      "可见范围为 **" + item.visibility + "**。调用前需配置服务凭证，并在当前项目启用连接器。",
      "> 这里展示的是本地演示数据，不会请求真实服务。",
    ].join("\n\n"),
  };
}

function Activity({ item, editAction }: { item: ResourceListItem; editAction: ReactNode }) {
  const [range, setRange] = useState("30");
  const data = activityData(item).slice(-Number(range));
  if (item.status === "draft") {
    return <div className="flex min-h-56 flex-col items-center justify-center gap-3 rounded-xl border-hairline border-border">
      <Glyph name="clock" size={24} />
      <p className="text-body text-fg-muted">连接器启用后将在这里显示调用数据</p>
      {editAction}
    </div>;
  }
  return <section className="flex flex-col gap-5 rounded-xl border-hairline border-border p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-subtitle font-medium">调用趋势</h2>
      <Tabs aria-label="统计范围" value={range} onValueChange={setRange} variant="pill" color="neutral">
        <TabsList><TabItem value="7" label="近 7 天" /><TabItem value="30" label="近 30 天" /></TabsList>
      </Tabs>
    </div>
    <dl className="grid grid-cols-3 gap-3">
      {[["调用总量", data.reduce((sum, row) => sum + row.调用次数, 0).toLocaleString("en-US")],
        ["成功率", range === "30" ? "99.86%" : "99.93%"], ["平均延迟", range === "30" ? "186 ms" : "152 ms"]].map(([key, value]) =>
        <div key={key}>
          <dt className="text-label text-fg-muted">{key}</dt>
          <dd className="mt-1 text-subtitle font-semibold tabular-nums tracking-tight sm:text-heading">{value}</dd>
        </div>)}
    </dl>
    <AreaChart data={data} className="min-h-56" aspectRatio="3 / 1" yDomain={[0, "dataMax"]} revealSignature={range}>
      <Grid horizontal /><Area dataKey="调用次数" />
      <XAxis formatDate={date => (date.getUTCMonth() + 1) + "/" + date.getUTCDate()} />
      <YAxis formatLargeNumbers={false} /><ChartTooltip />
    </AreaChart>
  </section>;
}

export function ResourceDetail({ item, recordIds, onChange }: {
  item: Connector; recordIds: string[]; onChange: (next: Connector) => void;
}) {
  const { canEdit } = useSession();
  const index = recordIds.indexOf(item.id);
  const events = [
    ["林晓", "更新了连接器描述", "12 月 12 日 16:24"],
    ["陈桐", "将可见范围设为" + item.visibility, "12 月 10 日 11:09"],
    ["林晓", "将连接器加入「" + item.category + "」", "12 月 8 日 15:32"],
    ["林晓", "创建了连接器", "12 月 6 日 10:15"],
  ];
  const data = connectorDetail(item, index, recordIds.length);
  const editAction = canEdit ? <EditConfigDialog item={item} onSave={onChange} /> : null;
  function change(change: ResourceDetailPageChange) {
    if (!canEdit) return;
    switch (change.type) {
      case "published": return onChange({ ...item, status: change.value ? "enabled" : "draft" });
      case "categories": return onChange({ ...item, tags: change.value });
      case "security-level": return onChange({ ...item, securityLevel: change.value });
      case "protection": return onChange({ ...item, protection: change.value });
    }
  }
  return <PageLayout size="full" gutter="default">
    <Heading view="detail" name={item.name} id={item.id} />
    <PageContent className="rounded-2xl">
      <ResourceDetailPage embedded detailNavigation={null} data={data} className="[overflow-wrap:anywhere]"
        labels={{
          aside: "连接器属性", tabs: "连接器详情", recordUnit: "个连接器",
          previousAction: "上一个连接器", nextAction: "下一个连接器", unpublishedStatus: "草稿",
          publishStatus: "启用状态", publishAction: "启用连接器", categories: "标签", categoryAction: "编辑连接器标签",
        }}
        resourceIcon={<ResourceListItemIcon resource={item} size="md" />}
        onClose={() => openView("list")}
        onPrevious={index > 0 ? () => openView("detail", recordIds[index - 1]) : undefined}
        onNext={index < recordIds.length - 1 ? () => openView("detail", recordIds[index + 1]) : undefined}
        detailActions={editAction}
        onResourceChange={change}
        overviewAside={canEdit ? undefined : <ReadOnlyProperties data={data} />}
        sectionContent={{
          usage: <Activity item={item} editAction={editAction} />,
          audit: <ol className="divide-y divide-border-subtle rounded-xl border-hairline border-border px-4">
            {events.map(([actor, text, date]) => <li key={date} className="flex flex-wrap items-center gap-3 py-4 text-body">
              <Glyph name="clock" /><span className="font-medium">{actor}</span><span>{text}</span>
              <span className="ms-auto text-label text-fg-muted">{date}</span>
            </li>)}
          </ol>,
        }} />
    </PageContent>
  </PageLayout>;
}

function ReadOnlyProperties({ data }: { data: ResourceDetailPageData }) {
  const sections = [
    { title: "基本属性", fields: [["来源", data.source], ["版本", data.version], ["标签", data.categories.join("、") || "无"],
      ["启用状态", data.published ? "已启用" : "草稿"]] },
    { title: "认证配置", fields: [["服务地址", data.authentication.endpoint], ["传输协议", data.authentication.transport],
      ["凭证状态", data.authentication.credentialStatus]] },
    { title: "安全级别", fields: [["级别", data.security.level]] },
    { title: "防护策略", fields: [["限流", data.protection.rateLimitEnabled ? "每分钟 " + data.protection.requestsPerMinute + " 次" : "关闭"],
      ["熔断", data.protection.circuitBreakerEnabled ? "开启" : "关闭"], ["超时", data.protection.timeoutSeconds + " 秒"],
      ["并发数", data.protection.concurrency], ["溢出策略", data.protection.overflowPolicy], ["生效范围", data.protection.scope]] },
  ];
  return <DetailList className="rounded-xl p-3">
    {sections.map(({ title, fields }) => <DetailListSection key={title} aria-label={title}>
      <DetailListSectionLabel>{title}</DetailListSectionLabel>
      {fields.map(([label, value]) => <DetailListItem key={label}>
        <DetailListLabel>{label}</DetailListLabel><DetailListValue>{value}</DetailListValue>
      </DetailListItem>)}
    </DetailListSection>)}
  </DetailList>;
}

export function Visibility({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <Field>
    <FieldLabel>可见范围</FieldLabel>
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label="可见范围" />
      <SelectContent>
        {["所有用户", "组织成员", "管理员"].map(option => <SelectItem value={option} key={option}>{option}</SelectItem>)}
      </SelectContent>
    </Select>
  </Field>;
}

function prepareConnector(draft: Connector) {
  const group = groups.find(option => option.id === draft.categoryId)!;
  return { ...draft, name: draft.name.trim(), description: draft.description.trim(), category: group.name };
}

function ConnectorFields({ draft, onChange, nameRef }: {
  draft: Connector; onChange: (next: Connector) => void; nameRef?: Ref<HTMLInputElement>;
}) {
  return <FieldGroup>
    <Field>
      <FieldLabel>连接器名称</FieldLabel>
      <Input ref={nameRef} required maxLength={36} placeholder="例如 Linear" value={draft.name}
        onChange={e => onChange({ ...draft, name: e.target.value })} />
    </Field>
    <Field>
      <FieldLabel>能力说明</FieldLabel>
      <Textarea rows={4} required maxLength={160} placeholder="简要描述连接器可以执行的操作" value={draft.description}
        onChange={e => onChange({ ...draft, description: e.target.value })} />
    </Field>
    <div className="grid gap-4 sm:grid-cols-2">
      <Field>
        <FieldLabel>所属分组</FieldLabel>
        <Select value={draft.categoryId} onValueChange={categoryId => onChange({ ...draft, categoryId })}>
          <SelectTrigger aria-label="所属分组" />
          <SelectContent>{groups.map(option => <SelectItem key={option.id} value={option.id}>{option.name}</SelectItem>)}</SelectContent>
        </Select>
      </Field>
      <Visibility value={draft.visibility!} onChange={visibility => onChange({ ...draft, visibility })} />
    </div>
    <Switch label="启用连接器" checked={draft.status === "enabled"}
      onCheckedChange={checked => onChange({ ...draft, status: checked ? "enabled" : "draft" })} />
  </FieldGroup>;
}

function EditConfigDialog({ item, onSave }: { item: Connector; onSave: (next: Connector) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(item);
  const nameRef = useRef<HTMLInputElement>(null);
  const next = prepareConnector(draft);
  const valid = Boolean(next.name && next.description);

  return <Dialog open={open} onOpenChange={value => {
    if (value) setDraft(item);
    setOpen(value);
  }}>
    <DialogTrigger render={<Button type="button" variant="tertiary" />}>编辑配置</DialogTrigger>
    <DialogContent size="lg" initialFocus={nameRef} closeButtonLabel="关闭编辑配置" className="flex flex-col">
      <DialogHeader>
        <DialogTitle>编辑配置</DialogTitle>
        <DialogDescription className="truncate">修改 {item.name} 的基本信息和访问权限</DialogDescription>
      </DialogHeader>
      <form className="flex min-h-0 flex-col" onSubmit={event => {
        event.preventDefault();
        if (!valid) return;
        onSave(next);
        setOpen(false);
        toast.success("配置已保存");
      }}>
        <div className="-mx-1 min-h-0 overflow-y-auto overscroll-contain px-1 pb-1">
          <ConnectorFields draft={draft} onChange={setDraft} nameRef={nameRef} />
        </div>
        <DialogFooter>
          <DialogClose render={<Button type="button" variant="tertiary" />}>取消</DialogClose>
          <Button type="submit" disabled={!valid}>保存更改</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}

export function Editor({ item, create, onSave }: {
  item: ResourceListItem; create: boolean; onSave: (next: ResourceListItem) => void;
}) {
  const [draft, setDraft] = useState(item);
  const next = prepareConnector(draft);
  const Check = useIcon("check");
  const cancel = () => create ? openView("list") : openView("detail", item.id);
  return <PageLayout size="full" gutter="default">
    <Heading view="edit" name={create ? "添加连接器" : item.name} id={create ? undefined : item.id} />
    <PageContent>
      <PageContentHeader>
        <PageHeaderContent><PageTitle>{create ? "添加连接器" : "编辑与预览"}</PageTitle></PageHeaderContent>
        <PageActions>
          <Button type="button" variant="tertiary" onClick={cancel}>取消</Button>
          <Button type="submit" form="connector-form" leadingIcon={Check} disabled={!next.name || !next.description}>
            {create ? "创建" : "保存更改"}
          </Button>
        </PageActions>
      </PageContentHeader>
      <PageBody className="p-4">
        <PageColumns asideWidth="22rem" columnsAt="lg" asideSide="right">
          <PagePrimary>
            <form id="connector-form" className="flex flex-col gap-5 p-2 sm:p-4"
              onSubmit={event => { event.preventDefault(); if (next.name && next.description) onSave(next); }}>
              <h2 className="text-subtitle font-semibold">基本信息</h2>
              <ConnectorFields draft={draft} onChange={setDraft} />
            </form>
          </PagePrimary>
          <PageAside aria-label="实时预览" className="space-y-4 rounded-xl bg-surface-base p-4">
            <h2 className="text-body font-medium">实时预览</h2>
            <div className="flex flex-col items-start gap-3 rounded-xl border-hairline border-border bg-surface-floating p-4">
              <ResourceListItemIcon resource={next} size="lg" />
              <div className="flex w-full min-w-0 items-center gap-2">
                <h3 className="truncate text-subtitle font-semibold">{next.name || "未命名连接器"}</h3>
                <Status item={next} />
              </div>
              <p className="w-full text-body text-fg-muted [overflow-wrap:anywhere]">{next.description || "添加能力说明"}</p>
            </div>
            <Facts item={next} />
          </PageAside>
        </PageColumns>
      </PageBody>
    </PageContent>
  </PageLayout>;
}
