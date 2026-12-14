"use client";

import { Fragment } from "react";
import { Button } from "@zeron/ui/button";
import { DropdownContent, DropdownLabel, DropdownMenu, DropdownSeparator, DropdownTrigger } from "@zeron/ui/dropdown";
import { MenuItem } from "@zeron/ui/menu-item";
import { SidebarIdentityAvatar, SidebarIdentityRow } from "@zeron/ui/sidebar-identity-row";
import { useIcon } from "@zeron/ui/system/icon-context";
import type { accessibleTenants, WorkspaceScope, WorkspaceScopeMode } from "./workspace-scope";

export type ProductScopeSwitcherProps = {
  tenants: ReturnType<typeof accessibleTenants>;
  scope: WorkspaceScope;
  mode?: Exclude<WorkspaceScopeMode, "none">;
  variant?: "sidebar" | "compact" | "avatar";
  onScopeChange: (scope: WorkspaceScope) => void;
};

export function ProductScopeSwitcher({ tenants, scope, mode = "workspace", variant = "sidebar", onScopeChange }: ProductScopeSwitcherProps) {
  const ChevronDown = useIcon("chevron-down");
  const tenantOnly = mode === "tenant";
  const tenant = tenants.find(({ id }) => id === scope.tenantId);
  if (!tenant) return null;
  const workspace = tenant.workspaces.find(({ id }) => id === scope.workspaceId) ?? tenant.workspaces[0];
  if (!tenantOnly && !workspace) return null;

  const current = tenantOnly ? tenant : workspace;
  const ariaLabel = tenantOnly
    ? `切换租户，当前：${tenant.label}（${tenant.planLabel}）`
    : `切换 Workspace，当前：${workspace.label}，${tenant.label}（${workspace.roleLabel}）`;
  const avatar = <SidebarIdentityAvatar tone="brand" className="rounded-lg" aria-hidden>
    {current.monogram}
  </SidebarIdentityAvatar>;
  const trigger = variant === "avatar" ? (
    <Button size="xl" variant="ghost" iconOnly aria-label={ariaLabel} title={ariaLabel}>
      {avatar}
    </Button>
  ) : variant === "compact" ? (
    <Button size="sm" variant="tertiary" aria-label={ariaLabel} trailingIcon={ChevronDown}
      labelClassName="truncate" className={tenantOnly ? "max-w-52" : "max-w-60"}>
      {tenantOnly ? tenant.label : `${workspace.label} · ${tenant.label}`}
    </Button>
  ) : (
    <SidebarIdentityRow as="button" aria-label={ariaLabel}
      primary={current.label} description={tenantOnly ? tenant.planLabel : `${tenant.label} · ${workspace.roleLabel}`}
      leading={avatar} trailingPlacement="edge" trailing={<ChevronDown size={16} aria-hidden />}
    />
  );

  let nextIndex = 0;
  const groups = tenantOnly ? [] : tenants.map((group) => ({
    ...group,
    workspaces: group.workspaces.map((item) => ({ ...item, index: nextIndex++ })),
  }));
  const checkedIndex = tenantOnly
    ? tenants.indexOf(tenant)
    : groups.find(({ id }) => id === tenant.id)?.workspaces.find(({ id }) => id === workspace.id)?.index;
  const menuWidth = variant === "sidebar"
    ? (tenantOnly ? "w-[var(--anchor-width)] min-w-52" : "w-[var(--anchor-width)] min-w-56")
    : (tenantOnly ? "min-w-56" : "min-w-60");

  return (
    <div className={variant === "sidebar" ? "flex border-b border-border-subtle pb-2" : "flex shrink-0"}>
      <DropdownMenu>
        <DropdownTrigger render={trigger} />
        <DropdownContent align="start" side={variant === "avatar" ? "right" : "bottom"}
          aria-label={tenantOnly ? "切换租户" : "切换 Workspace"} checkedIndex={checkedIndex} className={menuWidth}>
          {tenantOnly ? tenants.map((item, index) => (
            <MenuItem key={item.id} index={index} label={`${item.label} · ${item.planLabel}`} checked={index === checkedIndex}
              onSelect={() => onScopeChange({ tenantId: item.id, workspaceId: item.workspaces[0]?.id ?? "" })} />
          )) : groups.map((group, groupIndex) => (
            <Fragment key={group.id}>
              {groupIndex > 0 && <DropdownSeparator />}
              <DropdownLabel>{group.label} · {group.planLabel}</DropdownLabel>
              {group.workspaces.map((item) => (
                <MenuItem key={item.id} index={item.index} label={`${item.label} · ${item.roleLabel}`} checked={item.index === checkedIndex}
                  onSelect={() => onScopeChange({ tenantId: group.id, workspaceId: item.id })} />
              ))}
            </Fragment>
          ))}
        </DropdownContent>
      </DropdownMenu>
    </div>
  );
}
