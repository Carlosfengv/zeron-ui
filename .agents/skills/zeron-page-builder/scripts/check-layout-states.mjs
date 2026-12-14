import { inspectRenderedControls } from "./check-rendered-controls.mjs";

// Opt-in Playwright steps. Keep the single-snapshot inspector read-only.
// Default content plan for the bundled example. Declare the intended content
// before inspecting the page. An absent sidebar must never pick its own test.
export function resourceDetailTabs(expectation, panels = [
  { content: "overview" }, { content: "list" }, { content: "list", fields: true },
  { content: "body" }, { content: "body" },
]) {
  if (expectation?.pattern !== "resource-detail" || expectation.mode === "embedded") {
    throw new Error("Select the full resource-detail page to inspect all five tabs.");
  }
  if (!Array.isArray(panels) || panels.length !== 5 || panels[0]?.content !== "overview") {
    throw new Error("Declare the overview and four content panels for resource-detail-page-01.");
  }
  const region = page => expectation.scope ? page.locator(expectation.scope).filter({ visible: true }) : page;
  // Once a count plan is supplied, unnamed counts must stay absent.
  const checkCounts = panels.some(panel => panel.count !== undefined);
  return panels.map(({ content, fields, label, count, overviewText }, index) => {
    if (!["overview", "list", "body"].includes(content) || (index > 0 && content === "overview") ||
        (fields !== undefined && (content !== "list" || (fields !== true &&
          (!fields || typeof fields !== "object" || Array.isArray(fields) || !Object.keys(fields).length))))) {
      throw new Error("Declare a list with optional expected fields, or a full-width body.");
    }
    if (label !== undefined && (typeof label !== "string" || !label.trim())) throw new Error("Expected a nonempty tab label.");
    if (count != null && (index === 0 || !Number.isSafeInteger(count) || count < 0)) {
      throw new Error("A tab count must be a nonnegative integer on a content tab, or null for no count.");
    }
    if (overviewText !== undefined && (index !== 0 || !Array.isArray(overviewText) || !overviewText.length ||
        overviewText.some(text => typeof text !== "string" || !text.trim()))) {
      throw new Error("Supply overviewText as nonempty text fragments on the overview only.");
    }
    const scroll = content === "overview" || fields ? "columns" : "body";
    return {
      name: "detail-tab-" + index,
      expectation: { ...expectation, scroll, panel: content },
      async compare(snapshot, completed, page) {
        if (snapshot.checks.some(c => c.status === "failed")) return;
        if (label !== undefined || checkCounts) {
          const selected = region(page).locator('[data-slot="resource-detail-tabs"]:visible [role="tab"][aria-selected="true"]');
          if (label !== undefined) {
            const names = await selected.locator("[data-label]:visible").allInnerTexts();
            if (names.length !== 1 || names[0].trim() !== label) return "Visible tab label does not match the planned order.";
          }
          if (checkCounts) {
            const values = await selected.locator('[data-slot="counter"]:visible, [data-slot="badge"]:visible').allInnerTexts();
            if (count == null ? values.length : values.length !== 1 || values[0].trim() !== String(count)) {
              return "Tab count does not match the expected total or absence of a badge.";
            }
          }
        }
        if (overviewText) {
          const copy = region(page).locator('[data-slot="page-primary"]:visible [role="tabpanel"]:visible article:visible');
          const matches = await copy.evaluateAll((articles, expected) => {
            const normalized = text => text.replace(/\s+/g, " ").trim();
            return articles.some(article => expected.every(value => normalized(article.innerText).includes(normalized(value))));
          }, overviewText);
          if (!matches) return "Overview does not contain the expected resource information.";
        }
        if (!fields) return;
        const labels = state => state?.checks.find(c => c.check === "layout-detail-properties")?.actual ?? [];
        const overview = labels(completed.find(s => s.name === "detail-tab-0")?.snapshots[0]);
        const current = labels(snapshot);
        if (overview.length && (overview.every(label => current.includes(label)) ||
            (fields === true && current.every(label => overview.includes(label))))) {
          return "List details must use their own key/value fields. Check for copied overview properties.";
        }
        if (fields === true) return;
        // Compare values in the live page only. Keep them out of saved reports.
        const matches = await region(page).locator('[data-slot="page-aside"]:visible').evaluate((node, expected) => {
          const rows = [...node.querySelectorAll('[data-slot="detail-list-item"]')].filter(row => row.getClientRects().length);
          return Object.entries(expected).every(([key, value]) => rows.some(row =>
            row.querySelector('[data-slot="detail-list-label"]')?.innerText.trim() === key &&
            row.querySelector('[data-slot="detail-list-value"]')?.innerText.trim() === String(value)));
        }, fields);
        if (!matches) return "List detail fields do not match the expected data for this tab.";
      },
      async enter(page) {
        const tabs = region(page).locator('[data-slot="resource-detail-tabs"]:visible');
        await tabs.waitFor();
        const tab = tabs.getByRole("tab").nth(index);
        await tab.click();
        await tab.and(page.locator('[aria-selected="true"]')).waitFor();
        const panelId = await tab.getAttribute("aria-controls");
        if (!panelId) throw new Error("Missing tab panel association for tab " + index);
        await page.waitForFunction(id => document.getElementById(id)?.getClientRects().length > 0, panelId);
      },
    };
  });
}

async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true))));
  });
}

const pendingDrawer = check => check.check === "identity-drawer" && check.status === "unchecked";

// Pair a closed page with its own drawer only. Never edit the raw checks or
// borrow identity results from another route, viewport or step.
function measurement(snapshots) {
  const checks = snapshots.flatMap(s => s.checks);
  if (checks.some(c => c.status === "failed")) return "failed";
  const [before, open, after] = snapshots;
  const paired = after && before.checks.some(pendingDrawer) && after.checks.some(pendingDrawer) &&
    snapshots.every(s => s.url === before.url && s.viewport.width === before.viewport.width &&
      s.viewport.height === before.viewport.height) &&
    ["identity-account", "identity-account-bottom", "layout-sidebar-bounds", "identity-context"].every(key =>
      open.checks.some(c => c.check === key && c.status === "passed"));
  if (snapshots.length > 1 && !paired) throw new Error("Drawer evidence must match the same route, viewport and sidebar.");
  if (checks.some(c => c.status === "unchecked" && !(paired && pendingDrawer(c)))) return "unchecked";
  for (const key of snapshots.flatMap(s => s.deferredChecks ?? [])) {
    if (!paired || ![before, after].every(s => s.checks.some(c => c.check === key && c.status === "passed"))) return "unchecked";
  }
  return "passed";
}

/**
 * Use one live Playwright page, one viewport and an ordered list of named
 * states. Callers own business actions, assertions and asynchronous readiness.
 * The result covers the declared measurements only, never whole-page approval.
 */
export async function checkLayoutStates(page, steps, { drawerTrigger, ready, capture } = {}) {
  if (!Array.isArray(steps) || !steps.length) throw new Error("Declare the expected page states first.");
  const names = new Set();
  const states = steps.map(({ name, expectation }) => {
    if (typeof name !== "string" || !name.trim() || names.has(name) || !expectation?.layout) {
      throw new Error("Each state needs a unique name and an explicit layout.");
    }
    names.add(name);
    return { name, expectation: inspectRenderedControls(expectation, true), status: "unchecked", snapshots: [] };
  });

  for (const [i, state] of states.entries()) {
    const { name, expectation, snapshots } = state;
    const read = async phase => {
      await settle(page);
      const report = await page.evaluate(inspectRenderedControls, expectation);
      const snapshot = { ...report, url: page.url(), phase };
      snapshots.push(snapshot);
      await capture?.(page, name, phase);
      return snapshot;
    };
    try {
      await steps[i].enter?.(page);
      await ready?.(page, name);
      const first = await read("page");
      if (drawerTrigger && first.checks.some(pendingDrawer)) {
        await drawerTrigger.click();
        const panel = page.locator('[role="dialog"] [data-slot="sidebar-panel"]:visible');
        await panel.waitFor();
        try {
          // Motion can drive transforms in JS. A visible panel may still be
          // sliding in, even when getAnimations() has nothing to wait for.
          await panel.evaluate(async node => {
            const limit = performance.now() + 1500;
            let last = node.getBoundingClientRect();
            while (performance.now() < limit) {
              await new Promise(requestAnimationFrame);
              const box = node.getBoundingClientRect();
              if (box.left >= -1 && box.right <= innerWidth + 1 &&
                  Math.abs(last.left - box.left) < 0.1 && Math.abs(last.width - box.width) < 0.1) return;
              last = box;
            }
          });
          await read("drawer");
        } finally {
          await page.keyboard.press("Escape");
          await panel.waitFor({ state: "hidden" });
        }
        await read("restored");
      }
      state.status = measurement(snapshots);
      const mismatch = await steps[i].compare?.(first, states.slice(0, i), page);
      if (mismatch) {
        state.status = "failed";
        state.error = mismatch;
      }
    } catch (error) {
      state.status = "failed";
      state.error = String(error?.message ?? error);
      // Do not run dependent actions against an unexpected route or dialog.
      break;
    }
  }
  const status = states.some(s => s.status === "failed") ? "failed"
    : states.some(s => s.status === "unchecked") ? "unchecked" : "passed";
  return { status, states };
}
