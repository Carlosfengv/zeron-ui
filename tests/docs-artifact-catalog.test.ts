import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import ts from "typescript";
import { blockCatalog } from "@zeron/blocks/catalog";
import { artifactCatalog, artifactKinds, artifactProducts, artifactReadiness } from "../docs/catalog/artifacts";
import { contentKeyOf, getDocEntry, legacyBlockRedirects, pathnameOf } from "../docs/manifest";
import { artifactPathname, pageArtifactSlugs } from "../docs/catalog/artifact-collections";

const blockPreviewSource = readFileSync(
  new URL("../docs/components/blocks/BlockPreview.tsx", import.meta.url),
  "utf8",
);

describe("business template catalog", () => {
  it("maps every current registry asset to one discoverable artifact", () => {
    const blocksByRegistryName = new Map<string, (typeof blockCatalog)[number]>(
      blockCatalog.map((block) => [block.name, block]),
    );
    const registryNames = new Set(blocksByRegistryName.keys());
    const artifactRegistryNames = artifactCatalog.map(({ registryName }) => registryName);

    expect(artifactCatalog).toHaveLength(77);
    expect(new Set(artifactRegistryNames).size).toBe(artifactCatalog.length);
    expect(new Set(artifactRegistryNames)).toEqual(registryNames);
    for (const artifact of artifactCatalog) {
      expect(artifact.installation).toEqual(blocksByRegistryName.get(artifact.registryName)?.installation);
    }
  });

  it("labels only data-capable Blocks as data blocks", () => {
    const dataBlocks = blockCatalog.filter((block) => block.installation.kind === "data-block").map((block) => block.name);
    expect(dataBlocks).toContain("agent-queue-01");
    expect(dataBlocks).toContain("agent-run-01");
    expect(dataBlocks).toContain("credit-top-up-01");
    expect(dataBlocks).toContain("artifact-01");
    expect(dataBlocks).toContain("chat-workspace-01");
    expect(dataBlocks).toContain("chat-thread-01");
    expect(dataBlocks).toContain("tool-calls-01");
    expect(dataBlocks.filter((name) => name !== "agent-queue-01" && name !== "agent-run-01" && name !== "chat-thread-01" && name !== "chat-workspace-01" && name !== "tool-calls-01" && name !== "artifact-01" && name !== "credit-top-up-01").toSorted())
      .toEqual(["fallback-chain-01", "agent-runs-01", "chat-markdown-01", "grouped-data-table-02", "grouped-data-table-01", "usage-forecast-02", "model-selector-01", "agent-tasks-01", "local-models-01", "appearance-settings-01", "usage-timeline-01", "usage-forecast-01", "resource-cost-01", "account-activity-01", "plan-usage-01", "context-window-01", "context-window-02", "fleet-health-01", "website-analytics-01", "sales-conversion-funnel-01", "design-stack-01", "file-upload-01", "integration-monitors-01", "support-analytics-01", "transaction-details-01", "cost-estimate-01", "getting-started-01", "security-overview-01", "deployment-detail-01", "user-account-01", "ai-gateway-overview-01", "ai-gateway-session-list-01", "file-manager-01", "agent-message-trace-01", "project-monitor-01", "model-router-01", "credit-usage-01", "storage-usage-01", "filter-rule-builder-01", "rule-flow-editor-01", "resource-list-table-01", "member-department-01", "infinite-log-table-01", "cited-answer-01"].toSorted());
  });
  it("keeps cost estimate discovery dependencies aligned with its billing control", () => {
    const dependencies = blockCatalog.find((block) => block.name === "cost-estimate-01")!.dependencies;
    expect(dependencies).toContain("tabs");
    expect(dependencies).not.toContain("radio-group");
    expect(dependencies).not.toContain("select");
  });

  it("registers Fallback Chain in Blocks with an English and Chinese search title", () => {
    const entry = artifactCatalog.find(({ slug }) => slug === "fallback-chain-01");
    expect(entry).toMatchObject({
      title: "模型回退链",
      titleEn: "Fallback Chain",
      collection: "blocks",
      installation: { framework: "react", kind: "data-block" },
    });
    expect(entry?.searchTerms).toContain("fallback-chain-01");
  });

  it("keeps every business template reachable through an existing detail page", () => {
    for (const artifact of artifactCatalog) {
      const entry = getDocEntry(artifact.collection, artifact.slug);
      expect(entry, artifact.slug).toBeDefined();
      expect(pathnameOf(entry!)).toBe(artifactPathname(artifact.slug));
      expect(artifactKinds).toContain(artifact.kind);
      expect(artifactProducts).toContain(artifact.product);
      expect(artifactReadiness).toContain(artifact.readiness);
      expect(artifact.searchTerms.length, artifact.slug).toBeGreaterThan(0);
    }
  });

  it("provides a gallery cover loader for every discoverable artifact", () => {
    // A cover can load a local adapter (e.g. controlled account settings),
    // rather than importing the registry module directly in this file.
    const source = ts.createSourceFile("BlockPreview.tsx", blockPreviewSource, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const loaders = new Map<string, ts.Expression>();
    function visit(node: ts.Node) {
      if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === "previewLoaders"
        && node.initializer && ts.isObjectLiteralExpression(node.initializer)) {
        for (const property of node.initializer.properties) {
          if (ts.isPropertyAssignment(property) && (ts.isStringLiteral(property.name) || ts.isIdentifier(property.name))) {
            loaders.set(property.name.text, property.initializer);
          }
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
    for (const artifact of artifactCatalog) {
      const loader = loaders.get(artifact.slug);
      expect(loader, artifact.slug).toBeDefined();
      expect(loader && ts.isArrowFunction(loader), artifact.slug).toBe(true);
      expect(loader?.getText(source), artifact.slug).toContain("import(");
    }
  });

  it("separates full pages from embeddable blocks without losing or duplicating assets", () => {
    const pages = artifactCatalog.filter(({ collection }) => collection === "pages");
    const blocks = artifactCatalog.filter(({ collection }) => collection === "blocks");
    expect(pages).toHaveLength(27);
    expect(blocks).toHaveLength(50);
    expect(blocks.find(({ slug }) => slug === "agent-run-01")).toMatchObject({
      kind: "block", readiness: "adapter-required", dataMode: "controlled",
      titleEn: "Agent Run",
      searchTerms: expect.arrayContaining(["agent run", "运行面板"]),
      installation: { framework: "react", kind: "data-block" },
    });
    expect(blocks.find(({ slug }) => slug === "agent-runs-01")).toMatchObject({
      kind: "block", readiness: "adapter-required", dataMode: "controlled",
      installation: { framework: "react", kind: "data-block" },
    });
    expect(blocks.find(({ slug }) => slug === "local-models-01")).toMatchObject({
      registryName: "local-models-01",
      kind: "block",
      dataMode: "controlled",
      installation: { framework: "react", kind: "data-block" },
    });
    expect(blocks.some(({ slug }) => slug === "plan-usage-01")).toBe(true);
    expect(new Set(pages.map(({ slug }) => slug))).toEqual(new Set(pageArtifactSlugs));
    expect(blocks.some(({ slug }) => pageArtifactSlugs.includes(slug as typeof pageArtifactSlugs[number]))).toBe(false);
    expect(getDocEntry("pages", "resource-list-page-01")).toBeDefined();
    expect(getDocEntry("blocks", "resource-list-table-01")).toBeDefined();
    expect(getDocEntry("blocks", "resource-list-page-01")).toBeUndefined();
    expect(getDocEntry("pages", "resource-list-table-01")).toBeUndefined();
    for (const slug of ["agent-trace-01", "infinite-log-table-01"]) {
      expect(getDocEntry("pages", slug)).toBeDefined();
      expect(getDocEntry("blocks", slug)).toBeUndefined();
      expect(artifactCatalog.find((artifact) => artifact.slug === slug)?.kind).toBe("page");
    }
  });

  it("redirects every moved page while retaining source messages and registry installation names", () => {
    expect(legacyBlockRedirects).toHaveLength(27);
    for (const slug of pageArtifactSlugs) {
      const entry = getDocEntry("pages", slug)!;
      expect(contentKeyOf(entry)).toBe(`blocks/${slug}`);
      expect(entry.registryItem?.type).toBe("registry:block");
      expect(legacyBlockRedirects).toContainEqual({ source: `/docs/blocks/${slug}`, destination: `/docs/pages/${slug}` });
    }
    expect(getDocEntry("pages", "resource-catalog-01")?.registryItem?.name).toBe("model-mcp-marketplace-01");
  });

  it("groups the Zenfuse observability blocks under the Zenfuse product", () => {
    expect(artifactProducts).toContain("zenfuse");
    expect(artifactCatalog.filter(({ product }) => product === "zenfuse").map(({ slug }) => slug))
      .toEqual(["ai-gateway-overview-01", "agent-message-trace-01", "agent-trace-01"]);
  });

  it("keeps the composable shell under Layout and the operations dashboard under Pages", () => {
    expect(artifactCatalog.filter((artifact) => artifact.kind === "layout").map((artifact) => artifact.slug))
      .toEqual(["top-nav-app-shell-01"]);
    expect(getDocEntry("pages", "top-nav-app-shell-01")).toBeDefined();
    expect(artifactCatalog.find(({ slug }) => slug === "zaiops-operations-01")?.kind).toBe("page");
  });
});
