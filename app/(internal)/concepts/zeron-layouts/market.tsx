"use client";

import { useRef, useState } from "react";
import { McpDetail, type McpDetailData } from "@zeron/blocks/mcp-detail-01";
import { ResourceListItemIcon, type ResourceListItem } from "@zeron/blocks/resource-list-table-01";
import { AppShell, AppShellHeader, AppShellMain } from "@zeron/ui/app-shell";
import { Card, CardContent, CardDescription, CardFooter, CardGroup, CardHeader, CardTitle } from "@zeron/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@zeron/ui/dialog";
import { NavMenu } from "@zeron/ui/nav-menu";
import { PageBody, PageContent, PageLayout, PageSidebar, PageTitle } from "@zeron/ui/page-layout";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@zeron/ui/select";
import { TopNav, TopNavActions, TopNavBrand, TopNavNavigation } from "@zeron/ui/top-nav";
import { groups, initialItems, openView } from "./catalog";
import { Search } from "./inventory";
import { Glyph, Logo, LayoutMenu, NavLink } from "./navigation";
import { Account } from "./session";

// The public catalog has its own records, independent of project edits and drafts.
const published = initialItems.filter(item => item.status === "enabled");
const categories = [{ id: "all", name: "全部应用" }, ...groups];
const sorts = [{ id: "featured", name: "推荐优先" }, { id: "name", name: "名称排序" }];

function Filter({ label, options, value, onChange }: {
  label: string; options: { id: string; name: string }[]; value: string; onChange: (value: string) => void;
}) {
  return <>
    <div className="mt-5 max-lg:hidden">
      <p className="mb-1 px-2 text-label text-fg-muted">{label}</p>
      <NavMenu aria-label={label} activeValue={value}>
        {options.map(option => <NavLink key={option.id} name={option.name} value={option.id} onSelect={() => onChange(option.id)} />)}
      </NavMenu>
    </div>
    <div className="min-w-0 flex-1 lg:hidden">
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="w-full min-w-0" aria-label={label} />
        <SelectContent>{options.map(option => <SelectItem key={option.id} value={option.id}>{option.name}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  </>;
}

function MarketDetail({ item, onBack }: { item: ResourceListItem; onBack: (category?: string) => void }) {
  const [docs, setDocs] = useState(false);
  const service: McpDetailData = {
    id: item.id, name: item.name, category: item.category!, description: item.description!,
    provider: "Zentrix Connect", developer: "Zentrix Connect", registryStatus: "演示服务",
    logo: <ResourceListItemIcon resource={item} size="lg" />,
    overview: {
      title: item.name + " 连接器",
      lead: item.description! + "。",
      paragraphs: ["在「工具测试」中可以预览请求与返回格式。这里的连接信息仅供演示，不会访问你的账户或项目数据。"],
      setupSteps: [
        { title: "查看服务能力", description: "确认需要使用的应用和工具，检查示例参数。" },
        { title: "选择连接方式", description: "在服务配置中选择传输类型和有效期，获取示例连接信息。" },
        { title: "测试工具", description: "打开工具测试，修改 JSON 参数，运行后查看本地模拟结果。" },
      ],
    },
    connectionOptions: {
      transports: [{ value: "http", label: "Streamable HTTP" }, { value: "sse", label: "SSE" }],
      authMethods: [{ value: "demo", label: "演示凭证" }],
      expirations: [{ value: "24h", label: "24 小时" }, { value: "7d", label: "7 天" }],
    },
    tools: [{ name: "search_" + item.id.replaceAll("-", "_"), defaultInput: { query: item.name, limit: 5 } }],
    agents: [],
  };
  return <>
    <McpDetail service={service}
      onNavigate={href => {
        if (href === "#docs") setDocs(true);
        else onBack(href === "#developer-tools" ? item.categoryId : undefined);
      }}
      onRequestConnection={({ transport, expiration }) => {
        const url = "https://example.invalid/mcp/" + item.id;
        return {
          streamableHttpUrl: transport === "http" ? url : undefined,
          jsonConfig: JSON.stringify({ mcpServers: { [item.id]: { transport, url } } }, null, 2),
          expiresAt: new Date(Date.now() + (expiration === "7d" ? 7 : 1) * 86400000).toISOString(),
        };
      }} />
    <Dialog open={docs} onOpenChange={setDocs}>
      <DialogContent closeButtonLabel="关闭文档">
        <DialogTitle>{item.name} 接入指南</DialogTitle>
        <DialogDescription>本地示例使用保留域名，无法连接真实服务。</DialogDescription>
        <ol className="list-decimal space-y-2 ps-5 text-body">
          {service.overview.setupSteps.map(step => <li key={step.title}>{step.description}</li>)}
        </ol>
      </DialogContent>
    </Dialog>
  </>;
}

export function Market({ detail, id }: { detail: boolean; id?: string }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState("featured");
  const scroll = useRef(0);
  const body = useRef<HTMLDivElement>(null);
  const item = id ? published.find(entry => entry.id === id) : published[0];
  const results = published.filter(entry =>
    (category === "all" || entry.categoryId === category) &&
    (entry.name + entry.description).toLowerCase().includes(query.trim().toLowerCase()));
  if (sort === "name") results.sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));

  function resetScroll() {
    scroll.current = 0;
    body.current?.scrollTo(0, 0);
  }
  function back(group?: string) {
    if (group) { setCategory(group); setQuery(""); resetScroll(); }
    openView("market");
  }
  return <AppShell layout="stacked" className="h-dvh overflow-hidden">
    <AppShellHeader>
      <TopNav navigationAlign="center" className="max-sm:grid-cols-[auto_minmax(0,1fr)_auto] max-sm:gap-1">
        <TopNavBrand className="max-sm:px-0">
          <Logo /><span className="hidden text-subtitle font-semibold lg:inline">Zentrix Connect</span>
        </TopNavBrand>
        <TopNavNavigation>
          <NavMenu as="div" orientation="horizontal" variant="underline" activeValue="market" aria-label="主导航">
            <NavLink value="market" name="应用市场" onSelect={() => back()} />
            <NavLink value="list" name="工作台" onSelect={() => openView("list")} />
          </NavMenu>
        </TopNavNavigation>
        <TopNavActions className="max-sm:px-1">
          <LayoutMenu current={detail ? "market-detail" : "market"} />
          <Account compact top />
        </TopNavActions>
      </TopNav>
    </AppShellHeader>
    <AppShellMain landmark={false} className="flex min-h-0 flex-col">
      {detail && item ? <MarketDetail key={item.id} item={item} onBack={back} /> :
        <PageLayout size="full" gutter="default" className="pt-0 max-lg:grid-rows-[auto_minmax(0,1fr)]!">
          <PageSidebar aria-label="应用市场筛选" className="p-3">
            <Search value={query} onChange={value => { resetScroll(); setQuery(value); }} label="搜索应用、工具或能力" />
            <div className="max-lg:mt-2 max-lg:flex max-lg:gap-2">
              <Filter label="排序" options={sorts} value={sort} onChange={value => { resetScroll(); setSort(value); }} />
              <Filter label="应用分组" options={categories} value={category} onChange={value => { resetScroll(); setCategory(value); }} />
            </div>
          </PageSidebar>
          <PageContent>
            <PageBody className="max-w-[1620px] p-4"
              ref={node => {
                body.current = node;
                if (node) node.scrollTop = scroll.current;
              }} onScroll={event => { scroll.current = event.currentTarget.scrollTop; }}>
              <div className="mb-4 flex items-center justify-between gap-2">
                <PageTitle size="heading">应用市场</PageTitle>
                <span className="text-label text-fg-muted" role="status">共 {results.length} 个应用</span>
              </div>
              {detail && !item && <p role="status" className="mb-3 text-body text-fg-muted">应用未上架，已展示应用市场。</p>}
              {results.length ? <CardGroup separated border="outlined" columns={3}
                style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 360px), 1fr))" }}>
                {results.map(entry => <Card key={entry.id} href={"#market-detail/" + entry.id} label={"查看 " + entry.name} className="pb-0 focus-within:overflow-visible">
                  <CardContent className="flex items-start gap-2 px-4 pt-4">
                    <ResourceListItemIcon resource={entry} size="md" />
                    <CardHeader className="flex min-w-0 flex-1 flex-col gap-0 p-0">
                      <CardTitle className="truncate">{entry.name}</CardTitle>
                      <CardDescription className="mt-1 line-clamp-3 text-label text-fg-subtle">{entry.description}</CardDescription>
                    </CardHeader>
                  </CardContent>
                  <div aria-hidden className="mx-4 mt-3 border-t border-border-subtle" />
                  <CardFooter className="mt-auto justify-between gap-2 px-4 py-3 text-label text-fg-muted">
                    {entry.category}<Glyph name="arrow-right" size={16} />
                  </CardFooter>
                </Card>)}
              </CardGroup> : <p role="status" className="p-8 text-center text-body text-fg-muted">没有匹配的应用，试试其他关键词或分组。</p>}
            </PageBody>
          </PageContent>
        </PageLayout>}
    </AppShellMain>
  </AppShell>;
}
