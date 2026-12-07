import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { blockCatalog } from "@zeron/blocks/catalog";
import { checkRegistry } from "../packages/registry/scripts/registry-check.mjs";

const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const nameOf = (value: string) => value.split("/").at(-1)!.replace(/\.json$/, "");
function closure(name: string, items = new Map<string, ReturnType<typeof read>>()) {
  if (items.has(name)) return items;
  const item = read(`public/r/${name}.json`); items.set(name, item);
  for (const dep of item.registryDependencies ?? []) closure(nameOf(dep), items);
  return items;
}

describe("CitedContent distribution", () => {
  it("installs linked content and its parts through one Registry item", () => {
    expect(read("packages/ui/package.json").exports["./cited-content"]).toBe("./src/components/cited-content.tsx");
    const items = closure("cited-content");
    const item = items.get("cited-content");
    expect(item.type).toBe("registry:ui");
    expect(item.files.map((file: { target: string }) => file.target)).toEqual(expect.arrayContaining([
      "components/ui/cited-content.tsx",
      "components/ui/cited-content/citation.tsx",
      "components/ui/cited-content/sources.tsx",
      "components/ui/cited-content/source-preview.tsx",
    ]));
    const installedNames = read("public/r/registry.json").items.map(({ name }: { name: string }) => name);
    expect(installedNames).toContain("cited-content");
    expect(installedNames).not.toContain("citation");
    expect(installedNames).not.toContain("sources");
    for (const name of ["cited-answer-01", "chat-thread", "chat-message", "input-message"]) expect(items.has(name)).toBe(false);
    for (const item of items.values()) for (const file of item.files ?? []) {
      expect(file.target).not.toContain("components/blocks/");
      expect(file.content).not.toContain("@zeron/blocks");
    }
    expect(checkRegistry([...items.values()])).toEqual([]);
  });

  it("installs the separate Cited Answer block with the shared citation component", () => {
    const items = closure("cited-answer-01"); const block = items.get("cited-answer-01");
    expect(block.type).toBe("registry:block");
    expect(items.has("cited-content")).toBe(true);
    for (const name of ["index.ts", "cited-answer.tsx", "cited-answer-types.ts", "cited-answer-labels.ts", "cited-answer-demo-data.ts"]) {
      expect(block.files.some((file: { target: string }) => file.target === `components/blocks/cited-answer-01/${name}`)).toBe(true);
    }
    expect(block.files.find((file: { target: string }) => file.target.endsWith("cited-answer.tsx")).content).toContain('from "@ui/cited-content"');
    expect(checkRegistry([...items.values()])).toEqual([]);
  });

  it("aligns Cited Answer catalog dependencies with the Registry", () => {
    const name = "cited-answer-01";
    const item = read("public/r/cited-answer-01.json");
    const packageName = (dependency: string) => dependency.replace(/@[^/]+$/, "");
    expect(blockCatalog.find((entry) => entry.name === name)?.dependencies.map(packageName)).toEqual([
      ...item.registryDependencies.map(nameOf), ...(item.dependencies ?? []),
    ].map(packageName));
  });
});
