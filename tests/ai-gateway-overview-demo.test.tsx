// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ThemeProvider } from "@zeron/ui/system/theme-context";
import { AiGatewayOverviewDemo } from "../docs/pages/blocks/ai-gateway-overview-01/AiGatewayOverviewDemo";

vi.mock("next-intl", () => ({ useLocale: () => "zh-CN" }));

beforeEach(() => {
  Object.defineProperty(HTMLElement.prototype, "getAnimations", { configurable: true, value: () => [] });
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false, addEventListener() {}, removeEventListener() {} })));
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  document.documentElement.className = "";
  vi.unstubAllGlobals();
});

async function accountAction(name: string) {
  fireEvent.click(screen.getByRole("button", { name: /carlos/ }));
  fireEvent.click(await screen.findByRole("menuitem", { name }));
}

it("changes the workspace data without losing the selected window or account preferences", async () => {
  const { container } = render(<ThemeProvider><AiGatewayOverviewDemo /></ThemeProvider>);
  expect(screen.getAllByRole("complementary")).toHaveLength(1);
  fireEvent.click(screen.getByRole("tab", { name: "7d" }));
  const requests = () => container.querySelector('[data-slot="metric-card-value-row"]')!.textContent;
  const previous = requests();
  fireEvent.click(screen.getByRole("button", { name: /切换工作区/ }));
  fireEvent.click(await screen.findByRole("menuitemradio", { name: "Model Lab" }));
  expect(requests()).not.toBe(previous);
  await accountAction("语言");
  fireEvent.click(await screen.findByRole("menuitemradio", { name: "English" }));
  expect(await screen.findByRole("button", { name: /Switch workspace · Model Lab/ })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Overview" })).toBeTruthy();
  expect(screen.getByRole("tab", { name: "7d" }).getAttribute("aria-selected")).toBe("true");
  await accountAction("Theme");
  fireEvent.click(await screen.findByRole("menuitemradio", { name: "Dark" }));
  await waitFor(() => expect(document.documentElement.classList.contains("dark")).toBe(true));
  fireEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
  expect(screen.getByRole("button", { name: "carlos" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /Switch workspace/ }));
  expect((await screen.findByRole("menuitemradio", { name: "Model Lab" })).getAttribute("aria-checked")).toBe("true");
});

it("discards cancelled edits and updates the mock identity after saving", async () => {
  render(<ThemeProvider><AiGatewayOverviewDemo /></ThemeProvider>);
  await accountAction("个人设置");
  const name = () => screen.getByRole("textbox", { name: "显示名称" });
  fireEvent.change(name(), { target: { value: "  " } });
  expect(screen.getByRole("button", { name: "保存" }).hasAttribute("disabled")).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "取消" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await accountAction("个人设置");
  expect((name() as HTMLInputElement).value).toBe("carlos");
  fireEvent.change(name(), { target: { value: "Alex" } });
  fireEvent.click(screen.getByRole("button", { name: "保存" }));
  expect(await screen.findByRole("button", { name: /Alex/ })).toBeTruthy();
});

it("keeps alerts outside the account menu even when there are unread alerts", async () => {
  render(<ThemeProvider><AiGatewayOverviewDemo /></ThemeProvider>);
  expect(screen.getByRole("button", { name: /告警通知，2 条未读/ })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /carlos/ }));
  expect(await screen.findByRole("menuitem", { name: "个人设置" })).toBeTruthy();
  expect(screen.queryByRole("menuitem", { name: /告警|通知|Alerts/ })).toBeNull();
});

it("shares workspace alert counts between the sidebar and compact bell", async () => {
  render(<ThemeProvider><AiGatewayOverviewDemo /></ThemeProvider>);
  const alertButton = screen.getByRole("button", { name: /告警通知，2 条未读，最高级别为严重/ });
  const divider = within(screen.getByRole("complementary")).getByRole("separator");
  expect(divider.previousElementSibling?.contains(alertButton)).toBe(true);
  expect(divider.nextElementSibling?.contains(screen.getByRole("button", { name: /carlos/ }))).toBe(true);
  fireEvent.click(alertButton);
  const popover = await screen.findByRole("dialog", { name: "告警通知" });
  expect(popover.getAttribute("data-slot")).toBe("popover-content");
  expect(popover.getAttribute("aria-modal")).not.toBe("true");
  expect(alertButton.getAttribute("aria-expanded")).toBe("true");
  fireEvent.click(screen.getByRole("button", { name: "全部标为已读" }));
  expect(screen.getByText(/Carlos’s test · 全部已读/)).toBeTruthy();
  fireEvent.click(within(popover).getByRole("button", { name: "关闭" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  fireEvent.click(screen.getByRole("button", { name: "告警通知" }));
  expect(await screen.findByText(/Carlos’s test · 全部已读/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "告警通知" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  fireEvent.click(screen.getByRole("button", { name: "收起侧栏" }));
  expect(screen.getByRole("button", { name: "告警通知" }).getAttribute("data-indicator")).toBe("none");
  fireEvent.click(screen.getByRole("button", { name: /切换工作区/ }));
  fireEvent.click(await screen.findByRole("menuitemradio", { name: "Model Lab" }));
  const bell = screen.getByRole("button", { name: /告警通知，1 条未读/ });
  expect(bell.getAttribute("data-slot")).toBe("notification-bell");
  expect(bell.getAttribute("data-status")).toBe("warning");
  fireEvent.click(bell);
  expect(await screen.findByText(/Model Lab · 1 条未读/)).toBeTruthy();
  expect(bell.getAttribute("aria-expanded")).toBe("true");
});
