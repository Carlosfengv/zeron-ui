"use client";

import { createContext, useContext } from "react";
import { UserAccount } from "@zeron/blocks/user-account-01";
import { useThemeContext } from "@zeron/ui/system/theme-context";
import type { ProductScopeSwitcherProps } from "../../zentrix-workspace/_components/product-scope-switcher";
import { accessibleTenants, type AccessibleTenant, type WorkspaceScope } from "../../zentrix-workspace/_components/workspace-scope";
import { initialItems, initialWorkspace, type View } from "./catalog";

// Extra preview memberships, independent of the product's actual license grants.
// The repeated platform id exercises the tenant boundary.
export const tenants: AccessibleTenant[] = [...accessibleTenants("connect"), {
  id: "demo-lab", label: "北辰实验室", monogram: "北", plan: "starter", planLabel: "基础版",
  workspaces: [
    { id: "platform", label: "研发沙盒", monogram: "研", role: "admin", roleLabel: "管理员", permissions: ["read", "write"] },
    { id: "audit", label: "审计项目", monogram: "审", role: "auditor", roleLabel: "只读", permissions: ["read"] },
  ],
}];

export function projectKey(scope: WorkspaceScope) {
  return scope.tenantId + "/" + scope.workspaceId;
}

export function createProjects() {
  const presets: Record<string, string[]> = {
    "stellar/design": ["figma", "notion", "canva", "slack", "linear", "dropbox"],
    "demo-lab/platform": ["github", "gitlab", "linear", "slack", "jira", "stripe", "figma", "notion"],
    "demo-lab/audit": ["slack", "github", "jira"],
  };
  return Object.fromEntries(tenants.flatMap(tenant => tenant.workspaces.map(project => {
    const key = projectKey({ tenantId: tenant.id, workspaceId: project.id });
    const ids = presets[key];
    return [key, {
      workspace: { ...initialWorkspace, name: project.label },
      items: initialItems.filter(item => !ids || ids.includes(item.id)),
      canEdit: project.permissions.includes("write"),
      canManage: project.role === "admin",
    }] as const;
  })));
}

type Session = {
  email: string;
  onSignOut: () => void;
  switcher: ProductScopeSwitcherProps;
  canEdit: boolean;
  canManage: boolean;
};

export const SessionContext = createContext<Session | null>(null);

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("Connect session is missing");
  return session;
}

export function canOpen(view: View, session: Pick<Session, "canEdit" | "canManage">) {
  if (view === "settings") return session.canManage;
  if (view === "edit") return session.canEdit;
  return true;
}

export function Account({ compact, top = false }: { compact: boolean; top?: boolean }) {
  const { email, onSignOut } = useSession();
  const { theme, setTheme } = useThemeContext();
  return <div data-account-menu="connect">
    <UserAccount compact={compact} menuSide={top ? "bottom" : undefined} className={compact && !top ? "align-top" : undefined}
      user={{ name: "林晓", email, avatar: <span className="block size-8 shrink-0 rounded-full bg-cover bg-center"
        style={{ backgroundImage: "url(/zentrix-workspace/avatar.png)" }} /> }}
      theme={theme} onThemeChange={setTheme} onSignOut={onSignOut} />
  </div>;
}
