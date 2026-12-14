import {
  defaultMcpCategoryItems,
  defaultMcpResourceListItems,
  type ResourceListItem,
} from "@zeron/blocks/resource-list-table-01";
import type { IconName } from "@zeron/icons/context";

export const views = [
  { id: "list", name: "连接器列表", layout: "侧栏列表", icon: "table" },
  { id: "market", name: "应用市场", layout: "资源广场", icon: "grid" },
  { id: "market-detail", name: "应用介绍", layout: "广场详情", icon: "file-text" },
  { id: "detail", name: "连接器详情", layout: "资源详情", icon: "file-text" },
  { id: "edit", name: "编辑与预览", layout: "双栏编辑", icon: "pencil" },
  { id: "settings", name: "工作区设置", layout: "二级侧栏", icon: "settings" },
  { id: "login", name: "登录", layout: "居中认证", icon: "lock" },
  { id: "groups", name: "分组管理", layout: "分类管理", icon: "layout-columns" },
] as const satisfies readonly { id: string; name: string; layout: string; icon: IconName }[];

export type View = (typeof views)[number]["id"];
export const groups: ResourceListItem[] = defaultMcpCategoryItems.map(group => ({ ...group }));
export const pinned = ["figma", "slack", "github", "notion"];
const featured = [...pinned, "linear", "gitlab", "canva", "jira", "dropbox", "stripe"];

export const initialItems: ResourceListItem[] = [
  ...featured.map(id => defaultMcpResourceListItems.find(item => item.id === id)!),
  ...defaultMcpResourceListItems.filter(item => !featured.includes(item.id)),
].map(item => ({ ...item }));

export const initialWorkspace = {
  name: "",
  access: "组织成员",
  notifications: true,
  weekly: false,
  review: true,
};
export type Workspace = typeof initialWorkspace;

export function openView(view: View, id?: string) {
  window.location.hash = id ? view + "/" + id : view;
}
