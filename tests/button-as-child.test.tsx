// @vitest-environment jsdom

import { createRef } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Button } from "@zeron/ui/button";

afterEach(cleanup);

it("composes both refs and lets the child cancel activation", () => {
  const outer = createRef<HTMLButtonElement>();
  const child = createRef<HTMLAnchorElement>();
  const onClick = vi.fn();
  const onChild = vi.fn((event: React.MouseEvent) => event.preventDefault());
  const order: string[] = [];
  const { unmount } = render(
    <Button ref={outer} asChild onClick={onClick} onKeyDown={() => order.push("outer")}>
      <a ref={child} href="#details" onClick={onChild} onKeyDown={() => order.push("child")}>Details</a>
    </Button>,
  );
  const link = screen.getByRole("link");
  expect(child.current).toBe(link);
  expect(outer.current).toBe(link);
  fireEvent.keyDown(link, { key: "Enter" });
  expect(order).toEqual(["child", "outer"]);
  expect(fireEvent.click(link)).toBe(false);
  expect(onChild).toHaveBeenCalledTimes(1);
  expect(onClick).not.toHaveBeenCalled();
  unmount();
  expect(child.current).toBeNull();
  expect(outer.current).toBeNull();
});

it.each(["disabled", "loading"] as const)("blocks link navigation and form submission while %s", state => {
  const onClick = vi.fn();
  const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
  const props = { [state]: true, asChild: true, onClick };
  render(
    <form onSubmit={onSubmit}>
      <Button {...props}><a href="#details" onClick={onClick}>Details</a></Button>
      <Button {...props}><button type="submit" onClick={onClick}>Save</button></Button>
    </form>,
  );
  const link = screen.getByRole("link");
  const submit = screen.getByRole("button");
  expect(link.tabIndex).toBe(-1);
  expect(link.getAttribute("aria-disabled")).toBe("true");
  expect(link.hasAttribute("href")).toBe(false);
  expect(submit).toHaveProperty("disabled", true);
  if (state === "loading") expect(link.getAttribute("aria-busy")).toBe("true");
  expect(fireEvent.click(link)).toBe(false);
  fireEvent.click(submit);
  expect(onClick).not.toHaveBeenCalled();
  expect(onSubmit).not.toHaveBeenCalled();
});
