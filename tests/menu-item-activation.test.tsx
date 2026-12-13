// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Dropdown, DropdownMenu, DropdownContent, DropdownTrigger } from "../packages/ui/src/components/dropdown";
import { MenuItem } from "../packages/ui/src/components/menu-item";
import { Button } from "../packages/ui/src/components/button";

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", { configurable: true, value: vi.fn((query: string) => ({ matches: false, media: query, onchange: null, addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn() })) });
});
afterEach(cleanup);

describe("inline menu navigation", () => {
  it("hydrates mixed indices without replacing the server-rendered rows", async () => {
    const panel = <Dropdown checkedIndex={4}>
      <MenuItem label="Auto" />
      <MenuItem index={4} label="Current" checked />
    </Dropdown>;
    const container = document.createElement("div");
    container.innerHTML = renderToString(panel);
    const current = container.querySelector('[tabindex="0"]');
    expect(current?.textContent).toBe("Current");
    const onRecoverableError = vi.fn();
    await act(async () => { render(panel, { container, hydrate: true, onRecoverableError }); });
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(container.querySelector('[tabindex="0"]')).toBe(current);
    expect(container.querySelector('[data-proximity-index="0"]')?.textContent).toBe("Auto");
  });

  it("moves the tab stop when a nested child changes independently", async () => {
    function Child() {
      const [disabled, setDisabled] = useState(false);
      return <MenuItem label="First" disabled={disabled} onSelect={() => setDisabled(true)} />;
    }
    render(<Dropdown><Child /><MenuItem label="Next" /></Dropdown>);
    const [first, next] = screen.getAllByRole("menuitem");
    expect(first.tabIndex).toBe(0);
    fireEvent.click(first);
    await waitFor(() => expect(next.tabIndex).toBe(0));
    expect(first.tabIndex).toBe(-1);
  });

  it("keeps one enabled entry and skips disabled and hidden rows even with external handlers", () => {
    const key = vi.fn();
    const onCleanup = vi.fn();
    const firstRef = vi.fn(() => onCleanup);
    const panel = (locked: boolean) => (
      <Dropdown checkedIndex={0} onKeyDown={key}>
        <MenuItem index={0} label="Locked" disabled />
        <MenuItem ref={firstRef} index={1} label="One" disabled={locked} />
        <MenuItem index={2} label="Hidden" hidden />
        <MenuItem index={3} label="Disabled" disabled />
        <MenuItem index={4} label="Two" />
        <MenuItem index={5} label="End" disabled />
      </Dropdown>
    );
    const view = render(panel(false));
    const one = screen.getByRole("menuitem", { name: "One" });
    const two = screen.getByRole("menuitem", { name: "Two" });
    const stops = () => screen.getAllByRole("menuitem").filter(node => node.tabIndex === 0);
    expect(stops()).toEqual([one]);
    act(() => one.focus());
    for (const [from, action, to] of [
      [one, "ArrowDown", two], [two, "ArrowRight", one], [one, "End", two],
      [two, "Home", one], [one, "ArrowUp", two], [two, "ArrowLeft", one],
    ] as const) {
      fireEvent.keyDown(from, { key: action });
      expect(document.activeElement).toBe(to);
      expect(stops()).toEqual([to]);
    }
    expect(key).toHaveBeenCalledTimes(6);
    expect(firstRef).toHaveBeenCalledTimes(1);
    view.rerender(panel(true));
    expect(stops()).toEqual([two]);
    view.unmount();
    expect(onCleanup).toHaveBeenCalledTimes(1);
  });

  it("composes keyboard and click activation and honors cancellation", () => {
    const select = vi.fn();
    const click = vi.fn();
    const key = vi.fn();
    render(<Dropdown onKeyDown={event => { if (event.key === "ArrowDown") event.preventDefault(); }}>
      <MenuItem index={0} label="First" onClick={click} onSelect={select} onKeyDown={key} />
      <MenuItem index={1} label="Cancelled" onClick={event => event.preventDefault()}
        onKeyDown={event => event.preventDefault()} onSelect={select} />
    </Dropdown>);
    const [first, cancelled] = screen.getAllByRole("menuitem");
    act(() => first.focus());
    fireEvent.keyDown(first, { key: "ArrowDown" });
    expect(document.activeElement).toBe(first);
    for (const action of ["Enter", " "]) fireEvent.keyDown(first, { key: action });
    expect(key).toHaveBeenCalledTimes(3);
    expect(click).toHaveBeenCalledTimes(2);
    expect(select).toHaveBeenCalledTimes(2);
    fireEvent.keyDown(first, { key: "Enter", isComposing: true });
    fireEvent.keyDown(first, { key: "Enter", keyCode: 229 });
    fireEvent.keyDown(cancelled, { key: "Enter" });
    fireEvent.click(cancelled);
    expect(select).toHaveBeenCalledTimes(2);
  });

  it("infers missing indices across fragments and updates order after keyed insertion", () => {
    function Row({ title }: { title: string }) { return <MenuItem label={title} />; }
    const rows = (names: string[]) => <Dropdown checkedIndex={1}>
      <MenuItem label="Explicit" index={3} />
      <>{names.map(name => <Row key={name} title={name} />)}</>
    </Dropdown>;
    const view = render(rows(["A", "B"]));
    const indices = () => screen.getAllByRole("menuitem").map(node => node.getAttribute("data-proximity-index"));
    expect(indices()).toEqual(["3", "0", "1"]);
    expect(screen.getByText("B").closest<HTMLElement>('[role="menuitem"]')?.tabIndex).toBe(0);
    view.rerender(rows(["B", "C", "A"]));
    expect(indices()).toEqual(["3", "0", "1", "2"]);
    expect(screen.getByText("C").closest<HTMLElement>('[role="menuitem"]')?.tabIndex).toBe(0);
  });

  it("does not mask trailing text and respects an explicit accessible name", () => {
    render(<Dropdown>
      <MenuItem index={0} label="Inbox" trailing={<span>3 new</span>} />
      <MenuItem index={1} label="Account" aria-label="Manage" trailing={<span>More</span>} />
    </Dropdown>);
    expect(screen.getByRole("menuitem", { name: "Inbox 3 new" })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "Manage" })).toBeTruthy();
  });
});

it("skips popup activation when a key is consumed or composition is in progress", async () => {
  const select = vi.fn();
  const key = vi.fn((event: React.KeyboardEvent) => {
    if (event.key === "Enter") event.preventDefault();
  });
  render(<DropdownMenu defaultOpen><DropdownTrigger>Open</DropdownTrigger>
    <DropdownContent><MenuItem label="One" onKeyDown={key} onSelect={select} /></DropdownContent>
  </DropdownMenu>);
  const item = await screen.findByRole("menuitem");
  act(() => item.focus());
  fireEvent.keyDown(item, { key: "Enter" });
  fireEvent.keyDown(item, { key: " ", isComposing: true });
  expect(key).toHaveBeenCalledTimes(2);
  expect(select).not.toHaveBeenCalled();
  expect(screen.getByRole("menu").hasAttribute("data-ending-style")).toBe(false);
});

it("keeps popup focus, blur and mouse handlers and cancels a prevented action", async () => {
  const focus = vi.fn(), blur = vi.fn(), move = vi.fn(), select = vi.fn();
  render(<DropdownMenu defaultOpen><DropdownTrigger>Open</DropdownTrigger>
    <DropdownContent onFocus={focus} onBlur={blur} onMouseMove={move}>
      <MenuItem index={0} label="One" onClick={event => event.preventDefault()} onSelect={select} />
      <MenuItem index={1} label="Two" />
    </DropdownContent>
  </DropdownMenu>);
  const [one, two] = await screen.findAllByRole("menuitem");
  act(() => one.focus());
  focus.mockClear();
  blur.mockClear();
  act(() => two.focus());
  fireEvent.mouseMove(two);
  expect.soft(focus).toHaveBeenCalledTimes(1);
  expect.soft(blur).toHaveBeenCalledTimes(1);
  expect.soft(move).toHaveBeenCalledTimes(1);
  fireEvent.click(one);
  expect(select).not.toHaveBeenCalled();
  expect(screen.getByRole("menu").hasAttribute("data-ending-style")).toBe(false);
});

describe("菜单动作由 primitive 处理鼠标及键盘激活", () => {
  for (const radio of [false, true]) for (const key of ["pointer", "Enter", " "]) {
    it(`${radio ? "单选" : "动作"}项通过 ${key} 只执行一次回调`, async () => {
      const onSelect = vi.fn();
      const onClick = vi.fn();
      render(<DropdownMenu><DropdownTrigger render={<Button>打开菜单</Button>} /><DropdownContent checkedIndex={radio ? 0 : undefined}><MenuItem index={0} label="原选项" checked={radio ? true : undefined} /><MenuItem index={1} label="目标选项" checked={radio ? false : undefined} onSelect={onSelect} onClick={onClick} /></DropdownContent></DropdownMenu>);
      fireEvent.click(screen.getByRole("button", { name: "打开菜单" }));
      const item = await screen.findByRole(radio ? "menuitemradio" : "menuitem", { name: "目标选项" });
      if (key === "pointer") fireEvent.click(item);
      else { item.focus(); fireEvent.keyDown(item, { key }); fireEvent.keyUp(item, { key }); }
      expect(onSelect).toHaveBeenCalledTimes(1);
      expect(onClick).toHaveBeenCalledTimes(1);
    });
  }
  it("禁用项不执行动作", async () => {
    const onSelect = vi.fn();
    render(<DropdownMenu><DropdownTrigger render={<Button>打开菜单</Button>} /><DropdownContent><MenuItem index={0} label="禁用选项" disabled onSelect={onSelect} /></DropdownContent></DropdownMenu>);
    fireEvent.click(screen.getByRole("button", { name: "打开菜单" }));
    const item = await screen.findByRole("menuitem", { name: "禁用选项" });
    fireEvent.click(item); fireEvent.keyDown(item, { key: "Enter" });
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("退场期间重新打开不会被旧的卸载回调关闭", async () => {
    function Demo() {
      const [open, setOpen] = useState(false);
      return <><button onClick={() => setOpen(true)}>重新打开</button>
        <DropdownMenu open={open} onOpenChange={setOpen}>
          <DropdownTrigger render={<Button>菜单</Button>} />
          <DropdownContent><MenuItem index={0} label="选项" /></DropdownContent>
        </DropdownMenu></>;
    }
    render(<Demo />);
    fireEvent.click(screen.getByRole("button", { name: "菜单" }));
    const menu = await screen.findByRole("menu");
    fireEvent.keyDown(menu, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "重新打开" }));
    await screen.findByRole("menu");
    // Longer than both the exit and its background-tab fallback.
    await new Promise((resolve) => setTimeout(resolve, 260));
    expect(screen.getByRole("menu")).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    await waitFor(() => expect(document.querySelector('[role="menu"]')).toBeNull());
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "菜单" }));
  });

  it("默认打开时 ref 指向语义菜单并在卸载时执行 React 19 清理", async () => {
    const onCleanup = vi.fn();
    const menuRef = vi.fn((_node: HTMLDivElement | null) => onCleanup);
    const { unmount } = render(<DropdownMenu defaultOpen>
      <DropdownTrigger render={<Button>默认菜单</Button>} />
      <DropdownContent ref={menuRef}><MenuItem index={0} label="默认选项" /></DropdownContent>
    </DropdownMenu>);
    const menu = await screen.findByRole("menu");
    expect(menuRef.mock.calls.some(([node]) => node === menu)).toBe(true);
    expect(menu.getAttribute("data-surface")).toBeTruthy();
    unmount();
    expect(onCleanup).toHaveBeenCalled();
  });
});
