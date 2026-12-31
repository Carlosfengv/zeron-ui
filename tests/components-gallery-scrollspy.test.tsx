// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { IconProvider } from "@zeron/icons/context";
import { ThemeProvider } from "@zeron/ui/system/theme-context";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ComponentsGallery } from "../docs/components/components/ComponentsGallery";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  usePathname: () => "/en/docs/components",
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock("@docs/components/shell/site/intent-prefetch-link", () => ({
  IntentPrefetchLink: "a",
}));

const sectionOffsets: Record<string, number> = {
  foundations: 200,
  layout: 600,
  navigation: 1000,
  input: 1400,
  action: 1800,
  "data-display": 2200,
  charts: 2600,
  feedback: 3000,
  overlay: 3300,
  "ai-agent": 3450,
};

function mockMatchMedia(reducedMotion = false) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)" ? reducedMotion : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

function setupGallery({ reducedMotion = false }: { reducedMotion?: boolean } = {}) {
  mockMatchMedia(reducedMotion);
  const view = render(
    <ThemeProvider defaultTheme="light">
      <IconProvider>
        <ComponentsGallery localePrefix="/en" />
      </IconProvider>
    </ThemeProvider>,
  );

  const content = view.container.querySelector<HTMLElement>("[data-slot=page-content]");
  if (!content) throw new Error("Expected PageContent");

  let scrollTop = 0;
  const scrollTo = vi.fn((options?: ScrollToOptions | number, y?: number) => {
    if (typeof options === "number") scrollTop = y ?? 0;
    else if (typeof options?.top === "number") scrollTop = options.top;
  });

  Object.defineProperty(content, "scrollHeight", { configurable: true, value: 3600 });
  Object.defineProperty(content, "clientHeight", { configurable: true, value: 600 });
  Object.defineProperty(content, "scrollTop", {
    configurable: true,
    get: () => scrollTop,
    set: (value: number) => { scrollTop = value; },
  });
  Object.defineProperty(content, "scrollTo", { configurable: true, value: scrollTo });
  content.getBoundingClientRect = () => new DOMRect(0, 0, 1000, 600);

  const title = document.getElementById("component-gallery-title");
  if (title) {
    title.getBoundingClientRect = () => new DOMRect(0, 20 - scrollTop, 800, 40);
  }

  for (const [key, offset] of Object.entries(sectionOffsets)) {
    const node = document.getElementById(`component-group-${key}`);
    if (!node) continue;
    node.getBoundingClientRect = () => new DOMRect(0, offset - scrollTop, 800, 300);
  }

  const flushFrame = () => {
    act(() => {
      vi.advanceTimersByTime(20);
    });
  };

  const scrollToPosition = (nextTop: number) => {
    scrollTop = nextTop;
    act(() => {
      fireEvent.scroll(content);
      vi.advanceTimersByTime(20);
    });
  };

  const activeCategoryLabel = () => {
    const activeItem = view.container.querySelector<HTMLElement>(
      '[data-slot="page-sidebar"] [data-slot="nav-item"][data-active="true"]',
    );
    return activeItem?.querySelector('[data-slot="nav-item-label"]')?.textContent ?? null;
  };

  return { content, scrollTo, flushFrame, scrollToPosition, activeCategoryLabel };
}

beforeAll(() => {
  Object.defineProperty(globalThis, "ResizeObserver", {
    configurable: true,
    value: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  });
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    configurable: true,
    value: vi.fn(),
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
  window.history.replaceState(null, "", "/en/docs/components");
});

describe("ComponentsGallery scroll-spy", () => {
  it("keeps the clicked category active through programmatic smooth scrolling until scrollend", () => {
    vi.useFakeTimers();
    const { content, scrollTo, scrollToPosition, activeCategoryLabel } = setupGallery();

    scrollToPosition(200);
    expect(activeCategoryLabel()).toBe("Foundations");

    fireEvent.click(screen.getByRole("button", { name: /Triggers & execution/i }));
    expect(activeCategoryLabel()).toBe("Triggers & execution");
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 1800, behavior: "smooth" });

    // Intermediate scroll events during smooth scroll must not revert or chase intermediate categories.
    for (const position of [220, 620, 1020, 1420]) {
      scrollToPosition(position);
      expect(activeCategoryLabel()).toBe("Triggers & execution");
    }

    // Releasing on scrollend restores scroll-spy for subsequent manual scrolling.
    act(() => {
      content.dispatchEvent(new Event("scrollend"));
    });
    expect(activeCategoryLabel()).toBe("Triggers & execution");

    scrollToPosition(1020);
    expect(activeCategoryLabel()).toBe("Navigation");
  });

  it("unlocks immediately when the user interrupts smooth scrolling with the wheel", () => {
    vi.useFakeTimers();
    const { content, scrollToPosition, activeCategoryLabel } = setupGallery();

    scrollToPosition(200);
    fireEvent.click(screen.getByRole("button", { name: /Triggers & execution/i }));
    expect(activeCategoryLabel()).toBe("Triggers & execution");

    scrollToPosition(620);
    expect(activeCategoryLabel()).toBe("Triggers & execution");

    act(() => {
      fireEvent.wheel(content);
    });
    scrollToPosition(1020);
    expect(activeCategoryLabel()).toBe("Navigation");
  });

  it("unlocks via idle fallback when scrollend is unavailable", () => {
    vi.useFakeTimers();
    const { scrollToPosition, activeCategoryLabel } = setupGallery();

    fireEvent.click(screen.getByRole("button", { name: /Triggers & execution/i }));
    scrollToPosition(620);
    expect(activeCategoryLabel()).toBe("Triggers & execution");

    act(() => {
      vi.advanceTimersByTime(300);
    });

    scrollToPosition(1020);
    expect(activeCategoryLabel()).toBe("Navigation");
  });

  it("keeps a clamped near-bottom section active after programmatic scroll settles", () => {
    vi.useFakeTimers();
    const { content, scrollTo, scrollToPosition, activeCategoryLabel } = setupGallery();

    // maxScrollTop = 3600 - 600 = 3000, so overlay (offset 3300) clamps at 3000.
    fireEvent.click(screen.getByRole("button", { name: /Overlays & guidance/i }));
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 3000, behavior: "smooth" });
    expect(activeCategoryLabel()).toBe("Overlays & guidance");

    scrollToPosition(3000);
    act(() => {
      content.dispatchEvent(new Event("scrollend"));
    });
    expect(activeCategoryLabel()).toBe("Overlays & guidance");
  });

  it("does not leave scroll-spy locked when clicking an already aligned category", () => {
    vi.useFakeTimers();
    const { scrollTo, scrollToPosition, activeCategoryLabel } = setupGallery();

    scrollToPosition(200);
    expect(activeCategoryLabel()).toBe("Foundations");

    fireEvent.click(screen.getByRole("button", { name: /Foundations/i }));
    expect(scrollTo).not.toHaveBeenCalled();

    scrollToPosition(620);
    expect(activeCategoryLabel()).toBe("Layout & containers");
  });

  it("uses auto scroll behavior when prefers-reduced-motion is enabled", () => {
    vi.useFakeTimers();
    const { scrollTo } = setupGallery({ reducedMotion: true });

    fireEvent.click(screen.getByRole("button", { name: /Triggers & execution/i }));
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 1800, behavior: "auto" });
  });
});
