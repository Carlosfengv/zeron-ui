// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

afterEach(cleanup);
import { Counter, formatCounterValue } from "@zeron/ui/counter";
import { NotificationBell } from "@zeron/ui/notification-bell";
import { SurfaceProvider } from "@zeron/ui/system/surface-context";
import { Tabs, TabsList, TabItem } from "@zeron/ui/tabs";
import { colorTokens } from "../packages/ui/src/tokens/semantic-tokens.mjs";
import { contrastRatio, resolveTokenColor } from "./helpers/token-contrast.mjs";

describe("Counter", () => {
  it("formats counts with default max=99 clamping and handles non-finite or negative values", () => {
    expect(formatCounterValue(0)).toBe("0");
    expect(formatCounterValue(99)).toBe("99");
    expect(formatCounterValue(100)).toBe("99+");
    expect(formatCounterValue(128, null)).toBe("128");
    expect(formatCounterValue(-5)).toBe("0");
    expect(formatCounterValue(Number.NaN)).toBe("0");
  });

  it("hides zero by default and renders when showZero is true", () => {
    const { container, rerender } = render(<Counter value={0} />);
    expect(container.firstChild).toBeNull();

    rerender(<Counter value={0} showZero />);
    const counter = container.querySelector('[data-slot="counter"]');
    expect(counter).not.toBeNull();
    expect(counter?.textContent).toBe("0");
  });

  it("applies semantic status strong tokens and warning inner border accent", () => {
    const { container } = render(
      <div>
        <Counter value={3} status="danger" variant="strong" size="xs" />
        <Counter value={5} status="warning" variant="strong" size="xs" />
      </div>
    );
    const counters = container.querySelectorAll<HTMLSpanElement>('[data-slot="counter"]');
    expect(counters[0].style.backgroundColor).toBe("var(--danger-strong)");
    expect(counters[0].style.color).toBe("var(--fg-on-danger-strong)");
    expect(counters[1].style.backgroundColor).toBe("var(--warning-strong)");
    expect(counters[1].style.boxShadow).toContain("var(--warning-border)");
  });

  it("renders numeric TabItem badges with Counter and inherit tone on selected pill tabs", () => {
    const { container } = render(
      <Tabs defaultValue="alerts" variant="pill" color="brand">
        <TabsList aria-label="Status">
          <TabItem value="alerts" label="Alerts" badge={12} />
          <TabItem value="empty" label="Empty" badge={0} />
          <TabItem value="warn" label="Checks" badge={{ children: 3, status: "warning" }} />
        </TabsList>
      </Tabs>
    );
    const counters = container.querySelectorAll('[data-slot="counter"]');
    expect(counters).toHaveLength(2);
    expect(counters[0].textContent).toBe("12");
    expect(counters[0].getAttribute("data-tone")).toBe("inherit");
    expect(counters[1].textContent).toBe("0");
    expect(counters[1].getAttribute("data-tone")).toBe("muted");

    const statusBadge = container.querySelector('[data-slot="badge"]');
    expect(statusBadge?.getAttribute("data-status")).toBe("warning");
  });
});

describe("NotificationBell", () => {
  it("renders severity-colored count overlay, clamps over max, and keeps accessible name on button", () => {
    render(<NotificationBell count={128} status="danger" aria-label="监控告警，128 条严重告警" />);
    const button = screen.getByRole("button", { name: "监控告警，128 条严重告警" });
    expect(button.getAttribute("data-slot")).toBe("notification-bell");
    expect(button.getAttribute("data-status")).toBe("danger");
    expect(button.getAttribute("data-indicator")).toBe("count");

    const counter = button.querySelector('[data-slot="counter"]');
    expect(counter?.textContent).toBe("99+");
    expect(counter?.getAttribute("data-size")).toBe("xs");
    expect(counter?.getAttribute("data-variant")).toBe("strong");
  });

  it("supports dot mode, hasUnread fallback, muted downgrade, and zero hiding", () => {
    const { rerender } = render(
      <NotificationBell count={5} status="warning" indicator="dot" aria-label="警告告警" />
    );
    let button = screen.getByRole("button", { name: "警告告警" });
    expect(button.getAttribute("data-indicator")).toBe("dot");
    const dot = button.querySelector<HTMLElement>('[data-slot="notification-bell-indicator"]');
    expect(dot?.style.backgroundColor).toBe("var(--warning-border)");

    rerender(<NotificationBell hasUnread status="info" aria-label="未读通知" />);
    button = screen.getByRole("button", { name: "未读通知" });
    expect(button.getAttribute("data-indicator")).toBe("dot");

    rerender(<NotificationBell count={4} status="danger" muted aria-label="已静音，4 条告警" />);
    button = screen.getByRole("button", { name: "已静音，4 条告警" });
    expect(button.getAttribute("data-muted")).toBe("true");
    expect(button.getAttribute("data-status")).toBe("neutral");

    rerender(<NotificationBell count={0} aria-label="暂无告警" />);
    button = screen.getByRole("button", { name: "暂无告警" });
    expect(button.getAttribute("data-indicator")).toBe("none");
    expect(button.querySelector('[data-slot="notification-bell-indicator"]')).toBeNull();
  });

  it("derives cutout ring from SurfaceProvider unless overridden", () => {
    render(
      <SurfaceProvider role="raised">
        <NotificationBell count={3} status="danger" aria-label="Raised bell" />
      </SurfaceProvider>
    );
    const button = screen.getByRole("button", { name: "Raised bell" });
    const counter = button.querySelector('[data-slot="counter"]');
    expect(counter?.className).toContain("ring-surface-raised");
  });
});

describe("Counter & NotificationBell Light/Dark WCAG contrast", () => {
  const statuses = ["danger", "warning", "success", "info", "neutral-status"] as const;

  it.each(["light", "dark"] as const)(
    "maintains >= 4.5:1 text contrast for every strong and soft status token in %s mode",
    (mode) => {
      for (const status of statuses) {
        const strongBg = resolveTokenColor(`var(--${status}-strong)`, { mode, tokens: colorTokens });
        const strongFg = resolveTokenColor(`var(--fg-on-${status}-strong)`, { mode, tokens: colorTokens });
        expect(contrastRatio(strongFg, strongBg)).toBeGreaterThanOrEqual(4.5);

        const softBg = resolveTokenColor(`var(--${status}-surface)`, { mode, tokens: colorTokens });
        const softFg = resolveTokenColor(`var(--fg-${status})`, { mode, tokens: colorTokens });
        expect(contrastRatio(softFg, softBg)).toBeGreaterThanOrEqual(4.5);
      }
    }
  );

  it.each(["light", "dark"] as const)(
    "keeps NotificationBell dot indicators >= 3:1 against floating surface in %s mode",
    (mode) => {
      const surface = mode === "light" ? "#FFFFFF" : "#1F1F1F";
      const dotTokens = [
        "var(--danger-strong)",
        "var(--warning-border)",
        "var(--success-strong)",
        "var(--info-strong)",
        "var(--neutral-status-strong)",
      ];
      for (const token of dotTokens) {
        const color = resolveTokenColor(token, { mode, tokens: colorTokens });
        expect(contrastRatio(color, surface)).toBeGreaterThanOrEqual(3);
      }
    }
  );
});
