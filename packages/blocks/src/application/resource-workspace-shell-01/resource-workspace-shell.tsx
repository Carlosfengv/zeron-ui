"use client";

import {
  type ComponentPropsWithoutRef,
  type ReactNode,
  useMemo,
  useState,
} from "react";
import { AppShell, AppShellMain, AppShellSidebar } from "@zeron/ui/app-shell";
import { Button } from "@zeron/ui/button";
import {
  DropdownContent,
  DropdownMenu,
  DropdownTrigger,
} from "@zeron/ui/dropdown";
import { MenuItem } from "@zeron/ui/menu-item";
import {
  NavItem,
  NavItemContent,
  NavItemLabel,
  NavItemLeading,
  NavItemTrigger,
} from "@zeron/ui/nav-item";
import { NavMenu } from "@zeron/ui/nav-menu";
import type { SidebarAccountMenuSection } from "@zeron/ui/sidebar-account-menu";
import { UserAccount, type UserAccountProps } from "../user-account-01";
import {
  SidebarIdentityAvatar,
  SidebarIdentityRow,
} from "@zeron/ui/sidebar-identity-row";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@zeron/ui/sidebar";
import {
  type IconName,
  useIcon,
} from "@zeron/ui/system/icon-context";
import { cn } from "@zeron/ui/system/utils";

export type ResourceWorkspaceAccountAction =
  | "profile"
  | "settings"
  | "sign-out";

export interface ResourceWorkspaceNavigationItem {
  value: string;
  label: string;
  iconName: IconName;
  href?: string;
  group?: string;
}

export interface ResourceWorkspaceNavigationGroup {
  value: string;
  label?: string;
}

export interface ResourceWorkspace {
  id: string;
  name: string;
  description?: string;
  avatar?: ReactNode;
}

export interface ResourceWorkspaceShellContext {
  workspace: ResourceWorkspace;
}

export interface ResourceWorkspaceShellProps
  extends Omit<ComponentPropsWithoutRef<"div">, "children"> {
  children:
    | ReactNode
    | ((context: ResourceWorkspaceShellContext) => ReactNode);
  workspaceId?: string;
  defaultWorkspaceId?: string;
  /** @deprecated Prefer workspaceId with object-based workspaces. */
  workspaceName?: string;
  /** @deprecated Prefer defaultWorkspaceId with object-based workspaces. */
  defaultWorkspaceName?: string;
  workspaces?: readonly (ResourceWorkspace | string)[];
  /** Identity represented by the workspaces options. */
  scopeKind?: "workspace" | "tenant";
  /** Accessible name for the scope menu. The trigger also announces the current scope. */
  workspaceMenuLabel?: string;
  /** The page renders ResourceWorkspaceTrigger inside its own path row. */
  pageHasSidebarTrigger?: boolean;
  workspaceAvatar?: ReactNode;
  accountName?: string;
  accountEmail?: string;
  account?: UserAccountProps;
  /** Fixed actions immediately above the account row, outside the scrolling navigation. */
  beforeAccount?: ReactNode;
  accountAvatar?: ReactNode;
  accountSections?: SidebarAccountMenuSection[];
  navigation?: readonly ResourceWorkspaceNavigationItem[];
  navigationGroups?: readonly ResourceWorkspaceNavigationGroup[];
  activeNavigation?: string;
  navigationLabel?: string;
  onNavigationSelect?: (value: string) => void;
  onWorkspaceChange?: (workspaceId: string) => void;
  onAccountAction?: (action: ResourceWorkspaceAccountAction) => void;
}

export const defaultResourceWorkspaceNavigation = [
  {
    value: "overview",
    label: "概览",
    iconName: "home",
    href: "#overview",
    group: "overview",
  },
  {
    value: "mcp-services",
    label: "MCP 服务",
    iconName: "rocket",
    href: "#mcp-services",
    group: "ai-distribution",
  },
  {
    value: "model-services",
    label: "模型服务",
    iconName: "brain",
    href: "#model-services",
    group: "ai-distribution",
  },
  {
    value: "pii-policies",
    label: "PII 策略",
    iconName: "shield",
    href: "#pii-policies",
    group: "ai-governance",
  },
  {
    value: "session-tasks",
    label: "会话任务",
    iconName: "message-circle",
    href: "#session-tasks",
    group: "ai-governance",
  },
  {
    value: "audit-trace",
    label: "审计追溯",
    iconName: "clock",
    href: "#audit-trace",
    group: "ai-governance",
  },
  {
    value: "execution-records",
    label: "执行记录",
    iconName: "list-checks",
    href: "#execution-records",
    group: "ai-governance",
  },
  {
    value: "functional-groups",
    label: "职能组",
    iconName: "users",
    href: "#functional-groups",
    group: "organization",
  },
  {
    value: "organization-structure",
    label: "组织架构",
    iconName: "square-library",
    href: "#organization-structure",
    group: "organization",
  },
  {
    value: "account-management",
    label: "账号管理",
    iconName: "user",
    href: "#user-account-management",
    group: "organization",
  },
  {
    value: "model-providers",
    label: "模型供应商",
    iconName: "globe",
    href: "#model-providers",
    group: "infrastructure",
  },
] as const satisfies readonly ResourceWorkspaceNavigationItem[];

export const defaultResourceWorkspaceNavigationGroups = [
  { value: "overview" },
  { value: "ai-distribution", label: "AI 能力分发" },
  { value: "ai-governance", label: "AI 安全治理" },
  { value: "organization", label: "组织与成员" },
  { value: "infrastructure", label: "基础设施" },
] as const satisfies readonly ResourceWorkspaceNavigationGroup[];

export const defaultResourceWorkspaces = [
  { id: "carlos", name: "Carlos’s workspace" },
  { id: "design", name: "Design workspace" },
  { id: "engineering", name: "Engineering workspace" },
] as const satisfies readonly ResourceWorkspace[];

function NavigationItemRow({
  item,
  onNavigate,
}: {
  item: ResourceWorkspaceNavigationItem;
  onNavigate: (value: string) => void;
}) {
  const Icon = useIcon(item.iconName);

  return (
    <NavItem value={item.value}>
      <NavItemTrigger
        className="px-2"
        href={item.href ?? `#${item.value}`}
        onClick={() => onNavigate(item.value)}
        tooltip={item.label}
      >
        <NavItemLeading>
          <Icon aria-hidden size={16} strokeWidth={1.5} />
        </NavItemLeading>
        <NavItemContent>
          <NavItemLabel>{item.label}</NavItemLabel>
        </NavItemContent>
      </NavItemTrigger>
    </NavItem>
  );
}

function NavigationItems({
  activeNavigation,
  items,
  label,
  onNavigate,
}: {
  activeNavigation: string;
  items: readonly ResourceWorkspaceNavigationItem[];
  label: string;
  onNavigate: (value: string) => void;
}) {
  return (
    <NavMenu
      activeValue={activeNavigation}
      aria-label={label}
      keyboardNavigation="roving"
    >
      {items.map((item) => (
        <NavigationItemRow
          item={item}
          key={item.value}
          onNavigate={onNavigate}
        />
      ))}
    </NavMenu>
  );
}

export function ResourceWorkspaceTrigger() {
  const { isMobile, state } = useSidebar();
  return <SidebarTrigger size="md" label={
    isMobile ? "打开管理后台导航" : state === "collapsed" ? "展开管理后台导航" : "收起管理后台导航"
  } />;
}

function ResourceWorkspaceNavigation({
  account,
  accountAvatar,
  accountEmail,
  accountName,
  accountSections,
  activeNavigation,
  beforeAccount,
  navigation,
  navigationGroups,
  navigationLabel,
  onAccountAction,
  onNavigate,
  onWorkspaceChange,
  scopeKind,
  workspace,
  workspaceAvatar,
  workspaceMenuLabel,
  workspaces,
}: {
  account?: UserAccountProps;
  accountAvatar?: ReactNode;
  accountEmail: string;
  accountName: string;
  accountSections?: SidebarAccountMenuSection[];
  activeNavigation: string;
  beforeAccount?: ReactNode;
  navigation: readonly ResourceWorkspaceNavigationItem[];
  navigationGroups: readonly ResourceWorkspaceNavigationGroup[];
  navigationLabel: string;
  onAccountAction?: (action: ResourceWorkspaceAccountAction) => void;
  onNavigate: (value: string) => void;
  onWorkspaceChange: (workspaceId: string) => void;
  scopeKind: "workspace" | "tenant";
  workspace: ResourceWorkspace;
  workspaceAvatar?: ReactNode;
  workspaceMenuLabel?: string;
  workspaces: readonly ResourceWorkspace[];
}) {
  const ChevronDown = useIcon("chevron-down");
  const ProfileIcon = useIcon("user");
  const SettingsIcon = useIcon("settings");
  const { state, isMobile, closeMobile } = useSidebar();
  const compact = !isMobile && state === "collapsed";
  const menuName = workspaceMenuLabel ?? (scopeKind === "tenant" ? "切换租户" : "切换 Workspace");
  const label = workspaceMenuLabel ? `${menuName} · ${workspace.name}` : `${menuName}，当前：${workspace.name}`;
  const avatar = workspace.avatar ?? workspaceAvatar ?? (
    <SidebarIdentityAvatar className="rounded-lg" tone="brand" aria-hidden>
      {Array.from(workspace.name.trim())[0]}
    </SidebarIdentityAvatar>
  );
  const resolvedNavigationGroups = [...navigationGroups];
  const configuredGroupValues = new Set(
    resolvedNavigationGroups.map((group) => group.value)
  );

  for (const item of navigation) {
    const groupValue = item.group ?? "overview";
    if (configuredGroupValues.has(groupValue)) continue;

    resolvedNavigationGroups.push({
      value: groupValue,
      label:
        groupValue === "workspace"
          ? "Workspace"
          : groupValue === "manage"
            ? "Manage"
            : undefined,
    });
    configuredGroupValues.add(groupValue);
  }
  const activeWorkspaceIndex = workspaces.findIndex((item) => item.id === workspace.id);
  const resolvedAccountSections = accountSections ?? [
    {
      items: [
        {
          id: "profile",
          label: "Profile",
          icon: ProfileIcon,
          onSelect: () => onAccountAction?.("profile"),
        },
        {
          id: "settings",
          label: "Settings",
          icon: SettingsIcon,
          onSelect: () => onAccountAction?.("settings"),
        },
      ],
    },
    {
      items: [
        {
          id: "sign-out",
          label: "Sign out",
          onSelect: () => onAccountAction?.("sign-out"),
        },
      ],
    },
  ];

  return (
    <>
      {workspaces.length > 0 && <SidebarHeader>
        {workspaces.length === 1 ? (
          compact ? <div className="flex size-10 items-center justify-center" role="img" aria-label={workspace.name}>{avatar}</div>
            : <SidebarIdentityRow primary={workspace.name} description={workspace.description} leading={avatar} />
        ) : (
          <div className="flex" data-scope-switcher={scopeKind}>
            <DropdownMenu>
              <DropdownTrigger render={compact ? (
                <Button iconOnly variant="ghost" size="xl" aria-label={label} title={label}>
                  <span data-scope-avatar aria-hidden>{avatar}</span>
                </Button>
              ) : (
                <SidebarIdentityRow
                  as="button"
                  aria-label={label}
                  primary={workspace.name}
                  description={workspace.description}
                  leading={avatar}
                  trailingPlacement="edge"
                  trailing={<ChevronDown aria-hidden className="size-4" />}
                />
              )} />
              <DropdownContent
                align="start"
                side={compact ? "right" : "bottom"}
                aria-label={menuName}
                checkedIndex={activeWorkspaceIndex >= 0 ? activeWorkspaceIndex : undefined}
                className={compact ? "min-w-56" : "w-[var(--anchor-width)]"}
              >
                {workspaces.map((item, index) => (
                  <MenuItem
                    checked={item.id === workspace.id}
                    index={index}
                    key={item.id}
                    label={item.name}
                    onSelect={() => { onWorkspaceChange(item.id); closeMobile(); }}
                  />
                ))}
              </DropdownContent>
            </DropdownMenu>
          </div>
        )}
      </SidebarHeader>}

      <SidebarContent contentClassName="gap-1 px-2 py-0">
        {resolvedNavigationGroups.map((group) => {
          const items = navigation.filter(
            (item) => (item.group ?? "overview") === group.value
          );
          if (items.length === 0) return null;

          return (
            <SidebarGroup className="py-1" key={group.value}>
              {group.label ? (
                <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
              ) : null}
              <SidebarGroupContent>
                <NavigationItems
                  activeNavigation={activeNavigation}
                  items={items}
                  label={group.label ?? navigationLabel}
                  onNavigate={(value) => { onNavigate(value); closeMobile(); }}
                />
              </SidebarGroupContent>
            </SidebarGroup>
          );
        })}
      </SidebarContent>

      {beforeAccount}
      <SidebarFooter className={compact ? "px-2" : undefined}>
        <UserAccount
          user={{ name: accountName, email: accountEmail, avatar: accountAvatar }}
          extraSections={account ? account.extraSections : accountSections ?? (onAccountAction ? resolvedAccountSections : [])}
          {...account}
          onOpenSettings={account?.onOpenSettings && (() => {
            closeMobile();
            account.onOpenSettings?.();
          })}
          compact={compact}
          className={cn(compact && "align-top", account?.className)}
        />
      </SidebarFooter>
    </>
  );
}

/** Shared Sidebar Basic workspace shell used by resource list and detail pages. */
export function ResourceWorkspaceShell({
  account,
  accountAvatar,
  accountEmail = "wei.feng@zstack.io",
  accountName = "carlos",
  accountSections,
  activeNavigation = "mcp-services",
  beforeAccount,
  children,
  className,
  defaultWorkspaceId,
  defaultWorkspaceName = "Carlos’s workspace",
  navigation = defaultResourceWorkspaceNavigation,
  navigationGroups = defaultResourceWorkspaceNavigationGroups,
  navigationLabel = "管理后台导航",
  onAccountAction,
  onNavigationSelect,
  onWorkspaceChange,
  pageHasSidebarTrigger = false,
  scopeKind = "workspace",
  workspaceAvatar,
  workspaceId,
  workspaceMenuLabel,
  workspaceName,
  workspaces = defaultResourceWorkspaces,
  ...props
}: ResourceWorkspaceShellProps) {
  const normalizedWorkspaces = useMemo<ResourceWorkspace[]>(
    () =>
      workspaces.map((workspace) =>
        typeof workspace === "string"
          ? { id: workspace, name: workspace }
          : workspace
      ),
    [workspaces]
  );
  const initialWorkspaceId =
    defaultWorkspaceId ??
    normalizedWorkspaces.find(
      (workspace) => workspace.name === defaultWorkspaceName
    )?.id ??
    normalizedWorkspaces[0]?.id ??
    defaultWorkspaceName;
  const [internalWorkspaceId, setInternalWorkspaceId] =
    useState(initialWorkspaceId);
  const controlledWorkspaceId =
    workspaceId ??
    normalizedWorkspaces.find((workspace) => workspace.name === workspaceName)
      ?.id;
  const currentWorkspaceId = controlledWorkspaceId ?? internalWorkspaceId;
  const currentWorkspace = normalizedWorkspaces.find(
    (workspace) => workspace.id === currentWorkspaceId
  ) ?? {
    id: currentWorkspaceId,
    name: workspaceName ?? currentWorkspaceId,
  };
  const selectWorkspace = (value: string) => {
    if (controlledWorkspaceId === undefined) setInternalWorkspaceId(value);
    onWorkspaceChange?.(value);
  };

  return (
    <SidebarProvider defaultOpen>
      <AppShell
        layout="sidebar"
        className={cn("h-full min-h-0 w-full min-w-0 overflow-hidden bg-surface-base", className)}
        {...props}
      >
        <AppShellSidebar>
          <Sidebar
            ariaLabel={navigationLabel}
            className="relative h-full"
            collapsible="icon"
            mobileWidth="min(280px, calc(100vw - 24px))"
            width="280px"
          >
            <ResourceWorkspaceNavigation
              account={account}
              accountAvatar={accountAvatar}
              accountEmail={accountEmail}
              accountName={accountName}
              accountSections={accountSections}
              activeNavigation={activeNavigation}
              beforeAccount={beforeAccount}
              navigation={navigation}
              navigationGroups={navigationGroups}
              navigationLabel={navigationLabel}
              onAccountAction={onAccountAction}
              onNavigate={(value) => onNavigationSelect?.(value)}
              onWorkspaceChange={selectWorkspace}
              scopeKind={scopeKind}
              workspace={currentWorkspace}
              workspaceAvatar={workspaceAvatar}
              workspaceMenuLabel={workspaceMenuLabel}
              workspaces={normalizedWorkspaces}
            />
          </Sidebar>
        </AppShellSidebar>
        <AppShellMain className="flex min-h-0 flex-col" landmark={false}>
          {!pageHasSidebarTrigger && <div className="p-3"><ResourceWorkspaceTrigger /></div>}
          {typeof children === "function" ? children({ workspace: currentWorkspace }) : children}
        </AppShellMain>
      </AppShell>
    </SidebarProvider>
  );
}
