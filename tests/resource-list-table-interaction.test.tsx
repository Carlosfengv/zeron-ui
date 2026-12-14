// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ResourceListItemIcon, ResourceListItemIdentity, ResourceListTable, defaultMcpResourceListItems } from "../packages/blocks/src/application/resource-list-table-01/resource-list-table";

afterEach(cleanup);

describe("ResourceListTable integration states", () => {
  it("uses the same brand asset in list identities and detail logos", () => {
    for (const resource of defaultMcpResourceListItems) {
      const { container, unmount } = render(<><ResourceListItemIdentity resource={resource} /><ResourceListItemIcon resource={resource} size="lg" /></>);
      const icons = container.querySelectorAll('[data-slot="resource-list-item-icon"]');
      if (resource.brandIcon) {
        expect(icons).toHaveLength(2);
        expect(icons[0].getAttribute("data-brand")).toBe(resource.brandIcon);
        expect(icons[0].innerHTML).toBe(icons[1].innerHTML);
      }
      unmount();
    }
  });

  it("opens a record with only the filtered records in list order", () => {
    const onRowActivate = vi.fn();
    const resources = [
      { id: "gamma", name: "Gamma", description: "Other records", status: "enabled" as const },
      { id: "beta", name: "Beta", description: "Team resources", status: "enabled" as const },
      { id: "alpha", name: "Alpha", description: "Team resources", status: "enabled" as const },
    ];
    render(<ResourceListTable preset="mcp" resources={resources} onRowActivate={onRowActivate} showCreateAction={false} showRefreshAction={false} />);
    fireEvent.change(screen.getByRole("textbox", { name: "搜索" }), { target: { value: "Team" } });
    fireEvent.click(screen.getByText("Alpha").closest("tr")!);
    expect(onRowActivate).toHaveBeenCalledWith(resources[2], [resources[1], resources[2]]);
  });

  it("renders a real empty state instead of example resources by default", () => {
    render(
      <ResourceListTable
        showCreateAction={false}
        showRefreshAction={false}
      />
    );

    expect(screen.getByText("暂无资源")).toBeTruthy();
    expect(screen.queryByText("平台基础信息")).toBeNull();
  });

  it("forwards server-side search changes and resets the page index", () => {
    const onQueryStateChange = vi.fn();

    render(
      <ResourceListTable
        onQueryStateChange={onQueryStateChange}
        queryState={{
          pageIndex: 3,
          pageSize: 10,
          search: "",
          statuses: [],
        }}
        resources={[]}
        showCreateAction={false}
        showRefreshAction={false}
        totalRowCount={42}
      />
    );

    fireEvent.change(screen.getByRole("textbox", { name: "搜索" }), {
      target: { value: "database" },
    });

    expect(onQueryStateChange).toHaveBeenCalledWith({
      categoryIds: [],
      pageIndex: 0,
      pageSize: 10,
      search: "database",
      statuses: [],
    });
  });

  it("forwards category filters in server-side MCP mode", () => {
    const onQueryStateChange = vi.fn();

    render(
      <ResourceListTable
        onQueryStateChange={onQueryStateChange}
        preset="mcp"
        queryState={{
          categoryIds: [],
          pageIndex: 2,
          pageSize: 10,
          search: "",
          sorting: [],
          statuses: [],
        }}
        resources={[
          {
            category: "代码开发",
            categoryId: "developer-tools",
            description: "浏览器自动化",
            id: "web-access",
            name: "Web Access",
            status: "enabled",
          },
        ]}
        showCreateAction={false}
        showRefreshAction={false}
        totalRowCount={42}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "分类" }));
    fireEvent.click(screen.getByRole("checkbox", { name: /代码开发/ }));

    expect(onQueryStateChange).toHaveBeenCalledWith({
      categoryIds: ["developer-tools"],
      pageIndex: 0,
      pageSize: 10,
      search: "",
      sorting: [],
      statuses: [],
    });
  });
});
