import { expect, test, type Locator, type Page } from "@playwright/test";

async function tabTo(page: Page, target: Locator) {
  for (let index = 0; index < 120; index += 1) {
    await page.keyboard.press("Tab");
    if (await target.evaluate((element) => document.activeElement === element)) return;
  }
  throw new Error("Keyboard navigation did not reach the expected control.");
}

test("desktop: compounds and previews follow focus-visible semantics", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium-desktop", "Desktop-only focus checks");

  await page.goto("/docs/components/input-group");

  const input = page.getByRole("textbox", { name: "Search projects" });
  const clear = page.getByRole("button", { name: "Clear search" });
  const group = clear.locator("xpath=ancestor::*[@data-slot='input-group']");
  const preview = clear.locator("xpath=ancestor::*[@data-slot='component-preview-content']");

  await preview.click({ position: { x: 4, y: 4 } });
  await expect(input).not.toBeFocused();

  await clear.click();
  expect(await clear.evaluate((element) => element.matches(":focus-visible"))).toBe(false);
  expect(
    await group.evaluate((element) =>
      element.matches(':has([data-slot="input-group-control"]:focus-visible)')
    )
  ).toBe(false);

  await input.click();
  expect(await input.evaluate((element) => element.matches(":focus-visible"))).toBe(true);
  expect(
    await group.evaluate((element) =>
      element.matches(':has([data-slot="input-group-control"]:focus-visible)')
    )
  ).toBe(true);

  await page.keyboard.press("Tab");
  await expect(clear).toBeFocused();
  expect(await clear.evaluate((element) => element.matches(":focus-visible"))).toBe(true);
  expect(
    await group.evaluate((element) =>
      element.matches(':has([data-slot="input-group-control"]:focus-visible)')
    )
  ).toBe(false);
});

test("desktop: NavMenu gives its moving indicator only to a visible primary trigger", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium-desktop", "Desktop-only focus checks");

  await page.goto("/docs/components/nav-menu");

  const nav = page.getByRole("navigation", { name: "Preview navigation" });
  await expect(nav).toBeVisible();
  const projects = nav.getByRole("link", { name: "Projects" });
  const options = nav.getByRole("button", { name: "Project options" });
  const indicator = nav.locator('[data-slot="nav-item-focus-indicator"]');

  await projects.click();
  expect(await projects.evaluate((element) => element.matches(":focus-visible"))).toBe(false);
  await expect(indicator).toHaveCount(0);

  await tabTo(page, projects);
  expect(await projects.evaluate((element) => element.matches(":focus-visible"))).toBe(true);
  await expect(indicator).toHaveCount(1);

  await projects.click();
  await expect(indicator).toHaveCount(0);

  // A hydrated row can still carry its server ID. Focus and roving must
  // resolve the mounted row even when its client registration ID differs.
  await nav.locator("[data-nav-item-id]").evaluateAll(rows => {
    rows.forEach((row, index) => row.setAttribute("data-nav-item-id", `server-${index}`));
  });
  const reports = nav.getByRole("link", { name: "Reports" });
  await projects.press("End");
  await expect(reports).toBeFocused();
  await expect(indicator).toHaveCount(1);
  await reports.press("Home");
  await expect(projects).toBeFocused();

  await tabTo(page, options);
  expect(await options.evaluate((element) => element.matches(":focus-visible"))).toBe(true);
  await expect(indicator).toHaveCount(0);
});

test("mobile: compact drawer restores the opening trigger after Escape", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium-mobile", "Compact drawer requires a mobile viewport");

  await page.goto("/en/docs");
  const openNavigation = page.getByRole("button", { name: "Open navigation" });

  await openNavigation.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");

  await expect(openNavigation).toBeFocused();
  expect(await openNavigation.evaluate((element) => element.matches(":focus-visible"))).toBe(true);
});

test("desktop: Tree keeps a roving focus stop and restores its branch ancestor", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium-desktop", "Desktop-only tree focus check");

  await page.goto("/docs/components/tree");
  const tree = page.getByRole("tree", { name: "Choose a category" });
  const product = tree.getByRole("treeitem", { name: "Product" });
  const designSystem = tree.getByRole("treeitem", { name: "Design system" });
  const toggle = tree.getByRole("button", { name: "Collapse Product" });

  await expect(toggle).toHaveAttribute("data-slot", "button");
  await expect(toggle).toHaveAttribute("tabindex", "-1");

  await product.focus();
  await page.keyboard.press("ArrowDown");
  await expect(designSystem).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(product).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(designSystem).toBeHidden();
});

test("Tree joins checked parents and leaves into one visible selection", async ({ page }) => {
  await page.goto("/zh-CN/docs/components/tree");
  const tree = page.getByRole("tree", { name: "可配置工作区树" });
  await tree.getByText("Engineering", { exact: true }).click();
  await tree.getByText("Archive", { exact: true }).click();
  await page.mouse.move(0, 0);
  // Use the isolated selection as the theme's source of color and radius.
  const single = tree.getByRole("treeitem", { name: "Design system", exact: true });
  const radius = await single.locator('[data-slot="tree-row"]').evaluate(row => getComputedStyle(row).borderTopLeftRadius);
  expect(parseFloat(radius)).toBeGreaterThan(0);
  const full = [radius, radius, radius, radius];
  const top = [radius, radius, "0px", "0px"];
  const middle = ["0px", "0px", "0px", "0px"];
  const bottom = ["0px", "0px", radius, radius];

  const rows = tree.locator('[data-slot="tree-row"]');
  await expect.poll(() => rows.evaluateAll(elements => {
    const reference = elements.find(row => row.querySelector('[data-label="Design system"]'))!;
    const selectedColor = getComputedStyle(reference).backgroundColor;
    return elements.map(row => {
      const css = getComputedStyle(row);
      const corners = [css.borderTopLeftRadius, css.borderTopRightRadius, css.borderBottomRightRadius, css.borderBottomLeftRadius];
      const label = row.querySelector("[data-label]")?.getAttribute("data-label");
      return [label, css.backgroundColor === selectedColor, corners];
    });
  })).toEqual([
    ["Acme workspace", false, full], ["Teams", false, full], ["Product", false, full],
    ["Design system", true, full], ["Analytics", false, full],
    ["Engineering", true, top], ["Platform", true, middle], ["Public API", true, middle],
    ["Infrastructure", true, middle], ["Archive", true, bottom],
  ]);
});

test("desktop: Tree row action opens a menu without selecting the node", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium-desktop", "Desktop-only tree action check");

  await page.goto("/en/docs/components/tree");
  const tree = page.getByRole("tree", { name: "Workspace hierarchy" });
  const row = tree.getByRole("treeitem", { name: "Public API", exact: true });
  const action = row.getByRole("button", { name: "Node options: Public API" });

  await action.click();
  await expect(row).toHaveAttribute("aria-selected", "false");
  await page.getByRole("menuitem", { name: "Rename" }).click();
  await expect(page.getByText("Rename: Public API", { exact: true })).toBeVisible();
  await expect(row).toHaveAttribute("aria-selected", "false");
});

test("desktop: metrics Tree searches real data and uses single selection", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium-desktop", "Desktop-only metrics tree check");

  await page.goto("/en/docs/components/tree");
  const tree = page.getByRole("tree", { name: "Real-time metrics catalog" });
  const search = page.getByRole("textbox", { name: "Search 224 listed metrics" });

  await expect(tree.locator('[data-slot="tree-check"]')).toHaveCount(0);
  await expect(tree.locator('[data-slot="tree-icon"]').first()).toBeVisible();
  await search.fill("k8s_node");
  await expect(tree.getByRole("treeitem", { name: "节点", exact: true })).toBeVisible();
  await search.fill("");

  const cpuMetric = tree.getByRole("treeitem", { name: /CPU 平均使用率/ });
  const memoryMetric = tree.getByRole("treeitem", { name: /内存使用百分比/ });
  await cpuMetric.click();
  await expect(cpuMetric).toHaveAttribute("aria-selected", "true");
  await memoryMetric.click();
  await expect(memoryMetric).toHaveAttribute("aria-selected", "true");
  await expect(cpuMetric).toHaveAttribute("aria-selected", "false");

  const action = tree.getByRole("button", { name: "Metric options: CPU 平均使用率" });
  await action.click();
  await page.getByRole("menuitem", { name: "Add to chart" }).click();
  await expect(page.getByText("Add to chart: CPU 平均使用率", { exact: true })).toBeVisible();
});
