"use client";

import { useMemo, useState } from "react";
import { useLocale } from "next-intl";
import { DataStateDemoControls, useDataStateDemo } from "@docs/components/blocks/DataStateDemoControls";
import { AiGatewayOverview, defaultAiGatewaySidebarConfig, type AiGatewayOverviewRange } from "@zeron/blocks/ai-gateway-overview-01";
import { ResourceWorkspaceShell } from "@zeron/blocks/resource-workspace-shell-01";
import { Avatar, AvatarFallback, AvatarImage } from "@zeron/ui/avatar";
import { Badge } from "@zeron/ui/badge";
import { Button } from "@zeron/ui/button";
import { Counter } from "@zeron/ui/counter";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@zeron/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@zeron/ui/field";
import { Input } from "@zeron/ui/input";
import { NavItem, NavItemContent, NavItemLabel, NavItemLeading, NavItemTrailing, NavItemTrigger } from "@zeron/ui/nav-item";
import { NotificationBell } from "@zeron/ui/notification-bell";
import { Popover, PopoverClose, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from "@zeron/ui/popover";
import { SidebarSeparator, SidebarTrigger, useSidebar } from "@zeron/ui/sidebar";
import { useIcon } from "@zeron/ui/system/icon-context";
import { useThemeContext } from "@zeron/ui/system/theme-context";
import {
  chineseOverviewLabels, englishAccountLabels, gatewayAlerts, gatewayDemoData, gatewayNavigation,
  localeOptions, workspaces, type WorkspaceId,
} from "./gateway-demo-content";

const initialProfile = {
  name: defaultAiGatewaySidebarConfig.account.name,
  email: defaultAiGatewaySidebarConfig.account.description,
};
type Profile = { name: string; email: string };

function alertSeverity(status: "danger" | "warning", zh: boolean) {
  if (status === "danger") return zh ? "严重" : "Critical";
  return zh ? "警告" : "Warning";
}

function GatewayAlerts({ workspace, zh, read, onMarkRead }: {
  workspace: WorkspaceId;
  zh: boolean;
  read: boolean;
  onMarkRead: () => void;
}) {
  const { isMobile, open } = useSidebar();
  const Bell = useIcon("bell");
  const Close = useIcon("x");
  const alerts = gatewayAlerts[workspace];
  const label = zh ? "告警通知" : "Alerts";
  const count = read ? 0 : alerts.length;
  const status = alerts.some((alert) => alert.status === "danger") ? "danger" : "warning";
  const severity = alertSeverity(status, zh);
  const name = count === 0 ? label : zh
    ? `${label}，${count} 条未读，最高级别为${severity}`
    : `${label}, ${count} unread, highest severity ${severity}`;

  return (
    <Popover modal={false}>
      <div className="flex shrink-0 justify-center px-2 pt-2">
        {!isMobile && !open ? (
          <PopoverTrigger render={<NotificationBell size="lg" count={count} status={status} aria-label={name} title={label} />} />
        ) : (
          <NavItem value="alerts">
            <NavItemTrigger render={<PopoverTrigger />} aria-label={name} className="aria-expanded:bg-active">
              <NavItemLeading><Bell aria-hidden size={16} strokeWidth={1.5} /></NavItemLeading>
              <NavItemContent>
                <NavItemLabel>{label}</NavItemLabel>
                <NavItemTrailing><Counter value={count} status={status} variant="strong" /></NavItemTrailing>
              </NavItemContent>
            </NavItemTrigger>
          </NavItem>
        )}
      </div>
      <PopoverContent side="top" align="start" sideOffset={8} collisionPadding={8} className="flex max-h-[var(--available-height)] w-88 flex-col">
        <PopoverHeader>
          <div className="flex items-center gap-1">
            <PopoverTitle className="flex-1">{label}</PopoverTitle>
            {count > 0 && (
              <Button size="sm" variant="ghost" onClick={onMarkRead}>
                {zh ? "全部标为已读" : "Mark all as read"}
              </Button>
            )}
            <PopoverClose render={
              <Button size="sm" variant="ghost" iconOnly aria-label={zh ? "关闭" : "Close"}><Close aria-hidden /></Button>
            } />
          </div>
          <PopoverDescription aria-live="polite" className="text-label">
            {workspaces.find((item) => item.id === workspace)?.name} · {count
              ? (zh ? `${count} 条未读` : `${count} unread`)
              : (zh ? "全部已读" : "All read")}
          </PopoverDescription>
        </PopoverHeader>
        <ul className="mt-3 min-h-0 divide-y divide-border-subtle overflow-y-auto overscroll-contain border-t border-border-subtle">
          {alerts.map((alert) => (
            <li key={alert.source} className="flex flex-col gap-1.5 py-3 last:pb-0">
              <div className="flex items-center gap-2 text-body font-medium text-fg-default">
                {alert.source}
                <Badge status={alert.status} size="sm">{alertSeverity(alert.status, zh)}</Badge>
              </div>
              <p className="text-body text-fg-muted">{zh ? alert.zh : alert.en}</p>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

function ProfileForm({ profile, zh, onSave, onClose }: {
  profile: Profile;
  zh: boolean;
  onSave: (profile: Profile) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const invalidName = !name.trim();
  return (
    <form onSubmit={(event) => {
      event.preventDefault();
      if (!invalidName) onSave({ name: name.trim(), email: email.trim() });
    }}>
      <DialogHeader>
        <DialogTitle>{zh ? "个人设置" : "Personal settings"}</DialogTitle>
        <DialogDescription>
          {zh ? "此资料用于本次演示中的所有工作区。" : "This profile applies to all workspaces in this demo session."}
        </DialogDescription>
      </DialogHeader>
      <FieldGroup>
        <Field invalid={invalidName}>
          <FieldLabel>{zh ? "显示名称" : "Display name"}</FieldLabel>
          <Input required maxLength={60} value={name} onChange={(event) => setName(event.target.value)} />
          {invalidName && <FieldError match>{zh ? "请输入显示名称。" : "Enter a display name."}</FieldError>}
        </Field>
        <Field>
          <FieldLabel>{zh ? "邮箱" : "Email"}</FieldLabel>
          <Input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
        </Field>
      </FieldGroup>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onClose}>{zh ? "取消" : "Cancel"}</Button>
        <Button type="submit" disabled={invalidName || !email.trim()}>{zh ? "保存" : "Save"}</Button>
      </DialogFooter>
    </form>
  );
}

function GatewayDashboard({ workspace, locale, range, onRangeChange }: {
  workspace: WorkspaceId;
  locale: string;
  range: AiGatewayOverviewRange;
  onRangeChange: (range: AiGatewayOverviewRange) => void;
}) {
  const demo = useDataStateDemo();
  const { isMobile, open } = useSidebar();
  const zh = locale === "zh-CN";
  const [providerId, setProviderId] = useState<string | null>(null);
  const data = useMemo(() => gatewayDemoData(range, workspace, demo.revision, zh), [range, workspace, demo.revision, zh]);
  const triggerLabel = isMobile
    ? (zh ? "打开 AI 网关导航" : "Open AI gateway navigation")
    : open ? (zh ? "收起侧栏" : "Collapse sidebar") : (zh ? "展开侧栏" : "Expand sidebar");

  return (
    <>
      <DataStateDemoControls
        value={demo.scenario}
        onChange={demo.changeScenario}
        failNextRefresh={demo.failNextRefresh}
        onFailNextRefreshChange={demo.setFailNextRefresh}
      />
      <AiGatewayOverview
        sidebar={false}
        sidebarTrigger={<SidebarTrigger label={triggerLabel} size="md" />}
        className="min-h-0 flex-1"
        locale={locale}
        labels={zh ? chineseOverviewLabels : undefined}
        actions={{ onRangeChange, onRefresh: demo.refresh, onRetry: demo.recover, onProviderSelect: setProviderId }}
        status={demo.loading ? "loading" : demo.failed ? "error" : demo.refreshing ? "refreshing" : "ready"}
        stale={demo.stale}
        data={demo.empty || demo.loading || (demo.failed && !demo.retainData) ? null : data}
        range={range}
      />
      <Dialog open={providerId !== null} onOpenChange={(next) => { if (!next) setProviderId(null); }}>
        <DialogContent closeButtonLabel={zh ? "关闭" : "Close"}>
          <DialogHeader>
            <DialogTitle>{data.providers.find((provider) => provider.id === providerId)?.name ?? providerId}</DialogTitle>
            <DialogDescription>{zh ? "示例服务商详情 · 当前窗口" : "Demo provider · Selected window"} {range}</DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function AiGatewayOverviewDemo() {
  const siteLocale = useLocale();
  const { theme, setTheme } = useThemeContext();
  const [locale, setLocale] = useState(siteLocale);
  const [workspace, setWorkspace] = useState<WorkspaceId>("sandbox");
  const [range, setRange] = useState<AiGatewayOverviewRange>("30d");
  const [profile, setProfile] = useState<Profile>(initialProfile);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [readAlerts, setReadAlerts] = useState<Partial<Record<WorkspaceId, boolean>>>({});
  const [signedOut, setSignedOut] = useState(false);
  const zh = locale === "zh-CN";
  const options = useMemo(() => workspaces.map(({ id, name, zh: chinese, en }) => ({
    id, name, description: zh ? chinese : en,
  })), [zh]);

  if (signedOut) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-4">
        <p role="status" className="text-body text-fg-muted">{zh ? "演示会话已退出。" : "The demo session has ended."}</p>
        <Button onClick={() => setSignedOut(false)}>{zh ? "重新体验" : "Restart demo"}</Button>
      </div>
    );
  }

  return (
    <ResourceWorkspaceShell
      lang={locale}
      pageHasSidebarTrigger
      {...gatewayNavigation(zh)}
      activeNavigation="overview"
      navigationLabel={zh ? "AI 网关导航" : defaultAiGatewaySidebarConfig.ariaLabel}
      workspaceMenuLabel={zh ? "切换工作区" : "Switch workspace"}
      workspaces={options}
      workspaceId={workspace}
      onWorkspaceChange={(id) => {
        const next = workspaces.find((item) => item.id === id);
        if (next) setWorkspace(next.id);
      }}
      beforeAccount={
        <>
          <GatewayAlerts
            workspace={workspace}
            zh={zh}
            read={readAlerts[workspace] ?? false}
            onMarkRead={() => setReadAlerts((current) => ({ ...current, [workspace]: true }))}
          />
          <SidebarSeparator className="mt-2 border-border-subtle" />
        </>
      }
      account={{
        user: {
          ...profile,
          avatar: (
            <Avatar aria-hidden>
              <AvatarImage src="/figma/zstack-account-menu/avatar.jpeg" alt="" />
              <AvatarFallback>{Array.from(profile.name)[0].toUpperCase()}</AvatarFallback>
            </Avatar>
          ),
        },
        theme, onThemeChange: setTheme,
        locale, localeOptions, onLocaleChange: setLocale,
        labels: zh ? undefined : englishAccountLabels,
        onOpenSettings: () => setSettingsOpen(true),
        onSignOut: () => {
          setSignedOut(true);
          setProfile(initialProfile);
          setReadAlerts({});
          setWorkspace("sandbox");
          setRange("30d");
        },
      }}
    >
      <GatewayDashboard key={workspace} workspace={workspace} locale={locale} range={range} onRangeChange={setRange} />
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent closeButtonLabel={zh ? "关闭" : "Close"}>
          <ProfileForm
            profile={profile}
            zh={zh}
            onClose={() => setSettingsOpen(false)}
            onSave={(next) => { setProfile(next); setSettingsOpen(false); }}
          />
        </DialogContent>
      </Dialog>
    </ResourceWorkspaceShell>
  );
}
