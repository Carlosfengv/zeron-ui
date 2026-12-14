import { createHash } from "node:crypto";
import { mkdtemp, readFile, readdir, mkdir, writeFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { unzipSync } from "fflate";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildSkillDistribution } from "../scripts/build-skill-distribution.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
let temporary;
let output;
let manifest;
beforeAll(async () => {
  temporary = await mkdtemp(path.join(tmpdir(), "zeron-distribution-test-"));
  output = path.join(temporary, "public", "skills");
  manifest = await buildSkillDistribution(output);
});
afterAll(async () => { await rm(temporary, { recursive: true, force: true }); });

describe("public skill distribution", () => {
  it("links a consistent pinned manifest and verified downloadable archive", async () => {
    const guide = await readFile(path.join(output, "install.md"), "utf8");
    const manifestPath = guide.match(/\[Pinned manifest\]\(([^)]+)\)/)[1];
    const pinned = JSON.parse(await readFile(path.join(temporary, "public", manifestPath), "utf8"));
    expect(pinned).toEqual(manifest);
    const archive = await readFile(path.join(temporary, "public", pinned.archive.url));
    expect(archive.length).toBe(pinned.archive.bytes);
    expect(hash(archive)).toBe(pinned.archive.sha256);
    expect(await readFile(path.join(output, "zeron-skills.zip"))).toEqual(archive);
    expect(JSON.parse(await readFile(path.join(output, "manifest.json"), "utf8"))).toEqual(pinned);
    expect(guide).not.toContain("{{");
  });

  it("installs every resource into a project without Zeron or application changes", async () => {
    const project = path.join(temporary, "consumer");
    const destination = path.join(project, ".agents/skills");
    await mkdir(destination, { recursive: true });
    const originalPackage = '{"name":"uninitialized-consumer","private":true}\n';
    await writeFile(path.join(project, "package.json"), originalPackage);
    const extracted = unzipSync(await readFile(path.join(output, "zeron-skills.zip")));
    expect(Object.keys(extracted).sort()).toEqual(manifest.files.map((file) => file.path).sort());
    for (const file of manifest.files) {
      expect(file.path.split("/")[0]).toMatch(/^(zeron-page-builder|swap-to-zeronui)$/);
      expect(file.path.split("/")).not.toContain("..");
      expect(path.isAbsolute(file.path)).toBe(false);
      expect(extracted[file.path].length).toBe(file.bytes);
      expect(hash(extracted[file.path])).toBe(file.sha256);
      expect(Buffer.from(extracted[file.path])).toEqual(await readFile(path.join(root, ".agents/skills", file.path)));
      const target = path.join(destination, file.path);
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, extracted[file.path], { flag: "wx" });
    }
    expect((await readdir(destination)).sort()).toEqual([...manifest.skills].sort());
    for (const name of manifest.skills) await stat(path.join(destination, name, "SKILL.md"));
    for (const file of manifest.files.filter((file) => file.path.endsWith(".md"))) {
      const installedPath = path.join(destination, file.path);
      const content = await readFile(installedPath, "utf8");
      for (const match of content.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
        const link = match[1].split("#")[0];
        if (!link || /^[a-z]+:/i.test(link)) continue;
        const target = path.resolve(path.dirname(installedPath), link);
        expect(path.relative(destination, target).startsWith("..")).toBe(false);
        await stat(target);
      }
    }
    expect(await readFile(path.join(project, "package.json"), "utf8")).toBe(originalPackage);
    expect((await readdir(project)).sort()).toEqual([".agents", "package.json"]);
    // The distributed helper runs with Node alone in this dependency-free project.
    const evidencePath = path.join(project, "evidence-index.json");
    await writeFile(evidencePath, JSON.stringify({ formatVersion: 1, files: [{ path: "package.json", sha256: hash(originalPackage) }] }));
    const verifier = path.join(destination, "swap-to-zeronui/scripts/verify-evidence.mjs");
    const args = [verifier, "--cwd", project, "--index", "evidence-index.json"];
    const execute = promisify(execFile);
    // The state helper consumes the host's Playwright page. Its relative
    // inspector import must work outside the repository without installing Zeron.
    const steps = await execute(process.execPath, ["--input-type=module", "-e", `
      import { resourceDetailTabs } from "./.agents/skills/zeron-page-builder/scripts/check-layout-states.mjs";
      const tabs = resourceDetailTabs({ layout: "resource-detail-skeleton", pattern: "resource-detail" });
      console.log(JSON.stringify(tabs.map(tab => tab.expectation.scroll)));
    `], { cwd: project });
    expect(JSON.parse(steps.stdout)).toEqual(["columns", "body", "columns", "body", "body"]);
    expect(JSON.parse((await execute(process.execPath, args)).stdout).status).toBe("passed");
    await writeFile(path.join(project, "package.json"), "{}");
    await expect(execute(process.execPath, args)).rejects.toMatchObject({ code: 1 });
    // The installed reporter must degrade honestly in a dependency-free host.
    const reporter = path.join(destination, "zeron-page-builder/scripts/usage-report.mjs");
    await execute(process.execPath, [reporter, "--cwd", project, "--file", "package.json", "--output", "output/usage"]);
    const usage = JSON.parse(await readFile(path.join(project, "output/usage.json"), "utf8"));
    expect(usage.inventory.status).toBe("unchecked");
    expect(usage.lint.status).toBe("unchecked");
    expect(usage.counts.lintCheckedFiles).toBe(0);
    expect(await readFile(path.join(project, "package.json"), "utf8")).toBe("{}");
  });

  it("rebuilds reproducibly without requiring an empty output directory", async () => {
    const first = await readFile(path.join(output, "zeron-skills.zip"));
    expect(await buildSkillDistribution(output)).toEqual(manifest);
    expect(await readFile(path.join(output, "zeron-skills.zip"))).toEqual(first);
  });
});
