type WorkspaceArea = keyof typeof areaScopeModes;
type WorkspaceProduct = Exclude<WorkspaceArea, "market">;

export type WorkspaceScopeMode = "workspace" | "tenant" | "none";
export type TenantPlan = "enterprise" | "starter";
export type WorkspaceRole = "admin" | "member" | "auditor";
export type WorkspacePermission =
  | "read"
  | "write"
  | "manage_keys"
  | "manage_routing"
  | "manage_policies"
  | "manage_collector";

type ScopeOption = { id: string; label: string; monogram: string };

export type WorkspaceGrant = ScopeOption & {
  role: WorkspaceRole;
  roleLabel: string;
  permissions: readonly WorkspacePermission[];
  products: readonly WorkspaceProduct[];
};

export type TenantGrant = ScopeOption & {
  plan: TenantPlan;
  planLabel: string;
  workspaces: readonly WorkspaceGrant[];
};

export type AccessibleWorkspace = ScopeOption & {
  role: WorkspaceRole;
  roleLabel: string;
  permissions: readonly WorkspacePermission[];
};

export type AccessibleTenant = ScopeOption & {
  plan: TenantPlan;
  planLabel: string;
  workspaces: readonly AccessibleWorkspace[];
};

export type WorkspaceScope = { tenantId: string; workspaceId: string };

export type ResolvedScopeGrant = {
  tenantId: string;
  tenantLabel: string;
  plan: TenantPlan;
  planLabel: string;
  workspaceId: string;
  workspaceLabel: string;
  role: WorkspaceRole;
  roleLabel: string;
  permissions: readonly WorkspacePermission[];
};

const fullPermissions: readonly WorkspacePermission[] = [
  "read",
  "write",
  "manage_keys",
  "manage_routing",
  "manage_policies",
  "manage_collector",
];

// Memberships of the preview account. Product licensing is handled separately.
const accountGrants: readonly TenantGrant[] = [
  {
    id: "stellar",
    label: "恒星科技",
    monogram: "恒",
    plan: "enterprise",
    planLabel: "旗舰版",
    workspaces: [
      {
        id: "platform",
        label: "平台工程",
        monogram: "平",
        role: "admin",
        roleLabel: "管理员",
        permissions: fullPermissions,
        products: ["works", "connect", "eval", "shield", "directory"],
      },
      {
        id: "design",
        label: "设计协作",
        monogram: "设",
        role: "member",
        roleLabel: "开发者",
        permissions: ["read", "write"],
        products: ["works", "connect"],
      },
      {
        id: "quality",
        label: "质量实验室",
        monogram: "质",
        role: "auditor",
        roleLabel: "质量审计",
        permissions: ["read"],
        products: ["eval", "shield"],
      },
    ],
  },
  {
    id: "polaris",
    label: "北辰实验室",
    monogram: "北",
    plan: "starter",
    planLabel: "基础版",
    workspaces: [
      {
        id: "research",
        label: "研发沙盒",
        monogram: "研",
        role: "admin",
        roleLabel: "空间负责人",
        permissions: ["read", "write", "manage_keys", "manage_routing", "manage_collector"],
        products: ["works", "eval"],
      },
      {
        id: "experiments",
        label: "评测实验",
        monogram: "评",
        role: "member",
        roleLabel: "评测成员",
        permissions: ["read", "write"],
        products: ["eval"],
      },
    ],
  },
];

const areaScopeModes = {
  works: "workspace",
  connect: "workspace",
  eval: "workspace",
  shield: "workspace",
  directory: "none",
  market: "none",
} satisfies Record<string, WorkspaceScopeMode>;

export function productScopeMode(product: WorkspaceArea | null): WorkspaceScopeMode {
  return product ? areaScopeModes[product] : "none";
}

export function defaultWorkspaceScope(): WorkspaceScope {
  const firstTenant = accountGrants[0];
  return { tenantId: firstTenant.id, workspaceId: firstTenant.workspaces[0].id };
}

export function accessibleTenants(product: WorkspaceArea | null, modeOverride?: WorkspaceScopeMode): AccessibleTenant[] {
  const mode = modeOverride ?? productScopeMode(product);
  if (mode === "none" || product === null) return [];
  return accountGrants.flatMap(({ workspaces, ...tenant }) => {
    if (mode === "tenant") {
      const tenantAllowed = product === "market" || workspaces.some(({ products }) => products.includes(product));
      return tenantAllowed ? [{ ...tenant, workspaces: workspaces.map(({ products: _products, ...ws }) => ws) }] : [];
    }
    const allowed = workspaces
      .filter(({ products }) => product === "market" || products.includes(product))
      .map(({ products: _products, ...ws }) => ws);
    return allowed.length ? [{ ...tenant, workspaces: allowed }] : [];
  });
}

export function resolveWorkspaceScope(tenants: readonly AccessibleTenant[], current?: WorkspaceScope): WorkspaceScope | undefined {
  const tenant = tenants.find(({ id }) => id === current?.tenantId);
  if (tenant && current && tenant.workspaces.some(({ id }) => id === current.workspaceId)) return current;
  const fallback = tenant ?? tenants[0];
  const workspace = fallback?.workspaces[0];
  return workspace ? { tenantId: fallback.id, workspaceId: workspace.id } : undefined;
}

export function resolveScopeGrant(product: WorkspaceArea | null, current?: WorkspaceScope, modeOverride?: WorkspaceScopeMode): ResolvedScopeGrant | undefined {
  const tenants = accessibleTenants(product, modeOverride);
  const resolved = resolveWorkspaceScope(tenants, current);
  if (!resolved) return undefined;
  const tenant = tenants.find(({ id }) => id === resolved.tenantId);
  const workspace = tenant?.workspaces.find(({ id }) => id === resolved.workspaceId);
  if (!tenant || !workspace) return undefined;
  return {
    tenantId: tenant.id,
    tenantLabel: tenant.label,
    plan: tenant.plan,
    planLabel: tenant.planLabel,
    workspaceId: workspace.id,
    workspaceLabel: workspace.label,
    role: workspace.role,
    roleLabel: workspace.roleLabel,
    permissions: workspace.permissions,
  };
}
