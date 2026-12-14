import { createRequire } from "node:module";
import { mkdir, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

/** Runs inside the browser; no application state is changed. */
export function inspectRenderedControls(options = {}, validateOnly = false) {
  // Playwright serializes this function without its module scope. Keep the
  // shared CLI/browser validation here so both entry points use the same defaults.
  if (Object.keys(options).length) {
    const spec = { ...options };
    const modes = {
      "sidebar-resource-list": ["app", "page", "embedded"],
      "top-nav-app-shell-01": ["app"],
      "resource-detail-skeleton": ["page", "embedded"],
      "two-column-primary-aside": ["page", "embedded"],
      "page-sidebar-workspace": ["page"],
      "centered-auth-flow": ["standalone"],
      "page": ["page"],
    };
    if (!Object.hasOwn(modes, spec.layout)) throw new Error("Select a known --layout before passing layout options.");
    spec.mode ??= modes[spec.layout][0];
    if (!modes[spec.layout].includes(spec.mode)) throw new Error("Incompatible layout and mode");
    if (spec.mode === "embedded" && !spec.scope) throw new Error("Select the embedded region with --scope");
    if (spec.layout === "resource-detail-skeleton") spec.scroll ??= spec.panel === "list" || spec.panel === "body" ? "body" : "columns";
    if (spec.scroll && (spec.layout !== "resource-detail-skeleton" || !["body", "columns"].includes(spec.scroll))) throw new Error("Invalid detail scroll mode");
    const patterns = {
      "resource-list": ["sidebar-resource-list"],
      "resource-detail": ["resource-detail-skeleton"],
      catalog: ["top-nav-app-shell-01", "page"],
      "catalog-detail": ["top-nav-app-shell-01", "page", "two-column-primary-aside"],
      settings: ["page-sidebar-workspace"],
      editor: ["two-column-primary-aside"],
      category: ["two-column-primary-aside"],
      auth: ["centered-auth-flow"],
    };
    if (spec.pattern && (!Object.hasOwn(patterns, spec.pattern) || !patterns[spec.pattern].includes(spec.layout))) {
      throw new Error("Incompatible --pattern and --layout");
    }
    if (spec.pattern === "category") spec.variant ??= "category";
    if (spec.catalogDetailPrefix !== undefined && (spec.pattern !== "catalog" ||
        typeof spec.catalogDetailPrefix !== "string" || !spec.catalogDetailPrefix.trim())) {
      throw new Error("--catalog-detail-prefix requires a catalog and a nonempty link prefix");
    }
    if (spec.panel !== undefined && (spec.pattern !== "resource-detail" || spec.mode !== "page" ||
        !["overview", "list", "body"].includes(spec.panel))) throw new Error("Invalid detail panel");
    if (spec.pattern === "resource-detail" && spec.mode === "page") {
      spec.variant ??= "resource-detail-page-01";
      if (spec.variant !== "resource-detail-page-01") throw new Error("Invalid resource detail variant");
    } else if (spec.pattern === "catalog-detail") {
      if (!["mcp", "model"].includes(spec.variant)) throw new Error("Select --variant mcp or model for catalog-detail");
      if (spec.mode === "embedded") throw new Error("Verify the full catalog detail region or use the embedded block contract");
    } else if (spec.variant && (spec.layout !== "two-column-primary-aside" || spec.variant !== "category" || spec.pattern === "editor")) {
      throw new Error("Invalid split layout variant");
    }
    if (spec.pattern || spec.account || spec.context || spec.accountSelector || spec.contextSelector || spec.themeLabels) {
      if (!["sidebar", "topnav", "none", "inherit"].includes(spec.account) ||
          !["workspace", "tenant", "none", "inherit"].includes(spec.context)) {
        throw new Error("Declare both --account and --context when checking page patterns or identity");
      }
      const inherited = spec.account === "inherit" || spec.context === "inherit";
      if (inherited && (!spec.scope || spec.account !== "inherit" || spec.context !== "inherit" || spec.mode === "app")) {
        throw new Error("Use inherit for both entries with --scope inside a host");
      }
      if ((spec.mode === "embedded" && !inherited) ||
          (spec.mode === "standalone" && (spec.account !== "none" || spec.context !== "none")) ||
          (spec.account === "none" && spec.context !== "none")) throw new Error("Incompatible identity and layout mode");
      if (spec.themeLabels && (!Array.isArray(spec.themeLabels) || spec.themeLabels.length !== 3 ||
          spec.themeLabels.some(label => typeof label !== "string" || !label.trim()) ||
          new Set(spec.themeLabels).size !== 3 || !["sidebar", "topnav"].includes(spec.account))) {
        throw new Error("Supply the three localized theme choices for an open account menu");
      }
    }
    options = spec;
  }
  if (validateOnly) return options;
  const { layout, scope } = options;
  const checks = [];
  const visible = node => {
    if (node.checkVisibility && !node.checkVisibility({ contentVisibilityAuto: true })) return false;
    const box = node.getBoundingClientRect();
    const style = getComputedStyle(node);
    return box.width > 0 && box.height > 0 && style.visibility !== "hidden" && style.display !== "none";
  };
  const record = (check, node, status, actual, expected, suggestion) => checks.push({
    check, name: node?.getAttribute("aria-label") || node?.textContent?.trim() || "unnamed",
    locator: node ? `[data-slot="${node.getAttribute("data-slot")}"]` : "html",
    status, actual, expected, suggestion,
  });
  const report = { schemaVersion: 1, scope: "current-visible-state-read-only", viewport: { width: innerWidth, height: innerHeight }, checks };
  if (layout) {
    report.layout = options;
    // A snapshot cannot establish behavior across states or visual fidelity.
    report.coverage = { structure: "unchecked", geometry: "unchecked", interaction: "unchecked", visual: "unchecked" };
  }
  const roots = scope ? [...document.querySelectorAll(scope)].filter(visible) : [document];
  if (roots.length !== 1) {
    record("layout-scope", null, "failed", roots.length, "one visible target", "Select the active route or panel and verify the intended state loaded.");
    if (layout) report.coverage.structure = "failed";
    return report;
  }
  const [root] = roots;
  const select = selector => [...(root.matches?.(selector) ? [root] : []), ...root.querySelectorAll(selector)];
  const buttons = select('[data-slot="button"]');
  if (!buttons.length && !layout) record("controls-found", null, "unchecked", 0, "At least one applicable control", "Open the affected business route/state.");
  for (const button of buttons) {
    if (!visible(button)) {
      record("visible-control", button, layout ? "not-applicable" : "unchecked", "hidden", "visible", "Prepare this state before measuring.");
      continue;
    }
    const iconOnly = button.querySelector('[data-slot="button-icon"]');
    if (iconOnly) {
      const name = button.getAttribute("aria-label")?.trim() || button.getAttribute("aria-labelledby")?.split(/\s+/).map(id => document.getElementById(id)?.textContent?.trim()).join(" ").trim() || button.textContent?.trim();
      record("icon-accessible-name", button, name ? "passed" : "failed", name || null, "nonempty accessible name", "Provide aria-label or visible/sr-only text.");
      continue;
    }
    const label = button.querySelector('[data-slot="button-label"]');
    if (!label) { record("standard-label", button, "not-applicable", null, "standard labeled Button", "Inspect custom compositions separately."); continue; }
    if (!visible(label) || getComputedStyle(label.parentElement).opacity === "0") {
      record("label-geometry", button, "unchecked", "hidden/loading", "visible label", "Measure normal and prepared loading states separately."); continue;
    }
    const icons = [...button.querySelectorAll('[data-slot="button-leading-icon"], [data-slot="button-trailing-icon"], [data-slot="button-label"] svg')];
    if (!icons.length) continue;
    const walker = document.createTreeWalker(label, NodeFilter.SHOW_TEXT);
    const textBounds = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.textContent.trim() || node.parentElement.closest("svg")) continue;
      const range = document.createRange(); range.selectNodeContents(node);
      textBounds.push(...[...range.getClientRects()].filter(rect => rect.width > 0));
    }
    // JSX labels often produce adjacent text nodes (e.g. "新增资源 " + size).
    // Merge same-line fragments; distinct lines/rich baselines remain unchecked.
    const first = textBounds[0];
    if (!first || textBounds.some(rect => Math.abs(rect.y + rect.height / 2 - first.y - first.height / 2) > 1)) {
      record("label-geometry", button, "unchecked", { textFragments: textBounds.length }, "one standard label fragment", "Inspect intentional multiline/rich content separately."); continue;
    }
    const left = Math.min(...textBounds.map(rect => rect.left)), right = Math.max(...textBounds.map(rect => rect.right));
    const top = Math.min(...textBounds.map(rect => rect.top)), bottom = Math.max(...textBounds.map(rect => rect.bottom));
    const text = { left, right, top, bottom, y: top, height: bottom - top }, root = button.getBoundingClientRect();
    for (const icon of icons) {
      if (!visible(icon)) { record("icon-geometry", button, "unchecked", "hidden", "visible icon", "Prepare the relevant state."); continue; }
      const box = icon.getBoundingClientRect();
      const delta = Math.abs(box.y + box.height / 2 - text.y - text.height / 2);
      const gap = Math.max(text.left - box.right, box.left - text.right);
      const inside = [box, text].every(rect => rect.left >= root.left - 1 && rect.right <= root.right + 1 && rect.top >= root.top - 1 && rect.bottom <= root.bottom + 1);
      record("icon-label-row", button, delta <= 2 && gap >= 1 && inside ? "passed" : "failed",
        { centerDelta: delta, gap, inside }, "centerDelta <= 2px, positive spacing and content within control",
        "Use leadingIcon/trailingIcon component types; keep children as the label. Check caller geometry overrides.");
    }
  }
  const overflow = document.documentElement.scrollWidth - innerWidth;
  record("page-horizontal-overflow", null, overflow <= 1 ? "passed" : "failed", overflow, "<= 1px", "Reflow whole action groups; let the table own local horizontal scrolling.");
  for (const shell of select('[data-slot="app-shell"]')) {
    if (!visible(shell)) continue;
    const nestedShell = shell.parentElement?.closest('[data-slot="app-shell"]');
    if (nestedShell) {
      record("nested-app-shell", shell, "failed", "nested app-shell", "single AppShell per application region", "Preserve the host shell or pass sidebar={false} / reuse content regions instead of nesting two AppShells.");
    }
  }
  const directSlotPairs = [
    ["app-shell", ["app-shell-sidebar", "app-shell-header", "app-shell-main"]],
    ["page-layout", ["page-sidebar", "page-content"]],
    ["page-content-header", ["page-subnav", "page-actions"]],
    ["page-columns", ["page-primary", "page-aside"]],
  ];
  for (const [parentSlot, childSlots] of directSlotPairs) {
    for (const childSlot of childSlots) {
      for (const child of select(`[data-slot="${childSlot}"]`)) {
        if (!visible(child)) continue;
        const owner = child.parentElement?.closest(`[data-slot="${parentSlot}"]`);
        // A split workspace owns separate content surfaces inside its panes.
        const pane = child.parentElement?.closest('[data-slot="page-primary"], [data-slot="page-aside"]');
        if (childSlot === "page-content" && pane && owner?.contains(pane)) continue;
        if (owner && child.parentElement !== owner) {
          record("direct-layout-slot", child, "failed", { parent: parentSlot, wrapper: child.parentElement?.tagName?.toLowerCase() ?? "unknown" }, `direct DOM child of [data-slot="${parentSlot}"]`, `Remove intermediate DOM wrapper around ${childSlot} so ${parentSlot} direct-child selectors work.`);
        }
      }
    }
  }
  for (const headerContent of select('[data-slot="page-header-content"]')) {
    if (!visible(headerContent)) continue;
    const directChildren = [...headerContent.children];
    const hasDirectTitle = directChildren.some(el => el.getAttribute("data-slot") === "page-title");
    const hasDirectDesc = directChildren.some(el => el.getAttribute("data-slot") === "page-description");
    if (hasDirectTitle && hasDirectDesc) {
      record("header-text-group", headerContent, "failed", "sibling page-title and page-description", "vertical text group (<div className=\"min-w-0\">)", "Wrap PageTitle and PageDescription in a single div inside PageHeaderContent.");
    }
  }
  for (const table of select('[data-slot="data-table"]')) {
    if (!visible(table)) continue;
    const parentSlot = table.parentElement?.getAttribute("data-slot");
    const insidePageContent = Boolean(table.closest('[data-slot="page-content"], [data-slot="page-body"]'));
    if (parentSlot && (["card", "card-content"].includes(parentSlot) || (insidePageContent && ["container", "container-body"].includes(parentSlot)))) {
      record("datatable-surface-frame", table, "failed", parentSlot, "PageContent > PageBody without extra Card/Container wrapper", "Place DataTable directly in PageBody; DataTable already owns its border and surface.");
    }
  }
  // The caller supplies the expected layout. Inferring it from the DOM would
  // make a page with every layout component missing look valid.
  if (layout) {
    const { mode, variant, scroll, pattern, account, context } = options;
    const embedded = mode === "embedded";
    const auth = layout === "centered-auth-flow";
    const list = layout === "sidebar-resource-list";
    const detail = layout === "resource-detail-skeleton";
    const managedDetail = variant === "resource-detail-page-01";
    const withProperties = managedDetail && scroll === "columns";
    const split = variant === "category";
    const catalog = pattern === "catalog";
    const catalogDetail = pattern === "catalog-detail";
    const model = catalogDetail && variant === "model";
    const slots = name => select(`[data-slot="${name}"]`).filter(visible);
    const check = (key, ok, actual, expected, suggestion) =>
      record(key, null, ok ? "passed" : "failed", actual, expected, suggestion);
    function expectSlot(name, count = 1, parent = null) {
      const nodes = slots(name);
      const owned = parent ? nodes.every(node => parent.contains(node)) : true;
      check(`layout-${name}`, nodes.length === count && owned, { count: nodes.length, owned },
        { count, parent: parent?.dataset.slot }, `Check the selected ${layout} scope and the owner of ${name}.`);
      return nodes[0];
    }
    const scrollable = node => /^(auto|scroll)$/.test(getComputedStyle(node).overflowY);
    const hasScroll = node => scrollable(node) && node.scrollHeight > node.clientHeight + 1;
    const inViewport = node => {
      const bounds = node.getBoundingClientRect();
      return bounds.left >= -1 && bounds.right <= innerWidth + 1 && bounds.top >= -1 && bounds.bottom <= innerHeight + 1;
    };
    const actionable = node => visible(node) && !node.closest('[inert], [aria-disabled="true"], [hidden], [aria-hidden="true"]') &&
      !node.matches(':disabled') && getComputedStyle(node).pointerEvents !== "none";
    const actions = 'a[href], button, input:not([type="hidden"]), select, [role="link"], [role="tab"], [role="button"], [role="combobox"]';
    // A modal sidebar isolates its background. Still check that region's DOM
    // and geometry, but test its operability before opening and after closing.
    const drawer = account === "sidebar" && !matchMedia("(min-width: 80rem)").matches &&
      slots("sidebar-panel").find(panel => panel.closest('[role="dialog"]') &&
        !panel.closest('[inert], [aria-hidden="true"]'));
    function behindDrawer(node, key) {
      if (!drawer || !node?.closest('[inert], [aria-hidden="true"]')) return false;
      (report.deferredChecks ??= []).push(key);
      record(key, null, "not-applicable", "modal sidebar background", "interactive page",
        "Check the background with the sidebar closed, including after dismissal.");
      return true;
    }
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    if (pattern && !auth) {
      // Tables, code samples and tab strips may scroll locally. Their containing
      // panes must fit even when a higher-level overflow:hidden masks the defect.
      const regions = ["page-header", "page-content", "page-body", "page-primary", "page-aside", "page-sidebar",
        "resource-detail-navigation", "resource-detail-summary", "page-actions", "top-nav", "top-nav-actions"];
      const spills = regions.flatMap(slots).filter(node => node.scrollWidth > node.clientWidth + 2)
        .map(node => ({ slot: node.dataset.slot, overflow: node.scrollWidth - node.clientWidth }));
      check("layout-pane-overflow", !spills.length, spills, [],
        "Check each pane at narrow widths with long values. Keep intended table, tab and code scrolling inside the pane.");
    }
    if (account) {
      // Optional business selectors identify the actual triggers, never a
      // decorative avatar. Count entries even when they are in the wrong slot.
      const accounts = select(options.accountSelector ??
        '[data-account-menu] button, button[data-account-menu], [data-slot="sidebar-footer"] button[data-slot="sidebar-identity-row"], :is([data-slot="sidebar-footer"], [data-slot="top-nav-actions"]) [aria-busy] button[aria-haspopup="menu"]').filter(visible);
      const switchers = select(options.contextSelector ??
        '[data-scope-switcher] button, button[data-scope-switcher], [data-slot="sidebar-header"] button[data-slot="sidebar-identity-row"], button[aria-label^="切换 Workspace"], button[aria-label^="切换租户"]').filter(visible);
      const isTrigger = node => node?.matches('button[aria-haspopup="menu"]:not(:disabled), [role="button"][aria-haspopup="menu"]')
        && node.getAttribute("aria-disabled") !== "true"
        && Boolean(node.getAttribute("aria-label")?.trim() || node.textContent?.trim() || node.getAttribute("aria-labelledby"));
      const hasAccount = account === "sidebar" || account === "topnav";
      const hasContext = context === "workspace" || context === "tenant";
      const [trigger] = accounts, [picker] = switchers;
      const owner = account === "sidebar" ? "sidebar-footer" : "top-nav-actions";
      const drawerClosed = account === "sidebar" && !slots("sidebar-panel").length &&
        !matchMedia("(min-width: 80rem)").matches && !accounts.length && !switchers.length;
      if (drawerClosed) {
        record("identity-drawer", null, "unchecked", "closed or missing", "open sidebar",
          "Open the mobile drawer and rerun the inspector. Verify its trigger and dismissal separately.");
      } else {
        check("identity-account", hasAccount
          ? accounts.length === 1 && isTrigger(trigger) && trigger.closest('[data-slot="' + owner + '"]') && inViewport(trigger)
          : !accounts.length, { count: accounts.length, menu: Boolean(isTrigger(trigger)), inViewport: trigger && inViewport(trigger) },
          hasAccount ? "one fully visible menu in " + owner : "no local account",
          "Keep the entire account button inside the viewport, including the compact navigation state.");
        if (account === "sidebar" && trigger) {
          const footer = trigger.closest('[data-slot="sidebar-footer"]');
          const panel = footer?.closest('[data-slot="sidebar-panel"]');
          if (panel) {
            const sidebar = panel.closest('[data-slot="sidebar"]');
            const host = panel.closest('[role="dialog"], [data-slot="app-shell"]') ?? sidebar;
            const bounds = panel.getBoundingClientRect();
            const target = host?.getBoundingClientRect();
            const aligned = target && Math.abs(bounds.top - target.top) <= 2 && Math.abs(bounds.bottom - target.bottom) <= 2;
            check("layout-sidebar-bounds", aligned,
              { top: bounds.top, bottom: bounds.bottom, hostTop: target?.top, hostBottom: target?.bottom },
              "sidebar fills the height of its application or mobile drawer",
              "Check the height of the whole sidebar against its host before measuring the account inset.");
            // A correctly positioned footer can still push the account up with excess padding.
            // UserAccount may render pending or error feedback below its trigger.
            const feedback = [...footer.querySelectorAll('[role="status"], [role="alert"]')].filter(visible);
            const contentBottom = Math.max(...[trigger, ...feedback].map(node => node.getBoundingClientRect().bottom));
            const gap = (target ?? bounds).bottom - contentBottom;
            const inset = rem * 0.75;
            check("identity-account-bottom", Math.abs(gap - inset) <= 2, { gap, inset },
              "account at the host bottom within the standard SidebarFooter inset (0.75rem ± 2px)",
              "Let SidebarContent fill the space and keep SidebarFooter padding balanced. Check device safe areas separately.");
          } else if (footer) {
            record("identity-account-bottom", null, "unchecked", "missing sidebar-panel", "visible sidebar bounds",
              "Measure the account against the installed sidebar panel.");
          }
        }
        const placement = picker?.closest('[data-slot="sidebar-header"], [data-slot="sidebar-content"], [data-slot="top-nav"], [data-slot="page-header"], [data-slot="app-shell-header"]');
        const firstNav = placement?.dataset.slot === "sidebar-content"
          ? [...placement.querySelectorAll('nav, [data-slot="nav-menu"]')].find(visible) : null;
        const aboveNavigation = !firstNav || Boolean(picker.compareDocumentPosition(firstNav) & Node.DOCUMENT_POSITION_FOLLOWING);
        const label = picker?.getAttribute("aria-label") ?? "";
        const kind = picker?.closest("[data-scope-switcher]")?.getAttribute("data-scope-switcher")
          ?? (label.startsWith("切换租户") ? "tenant" : label.startsWith("切换 Workspace") ? "workspace" : null);
        check("identity-context", hasContext
          ? switchers.length === 1 && isTrigger(picker) && placement && aboveNavigation && picker !== trigger && (!kind || kind === context)
          : !switchers.length, { count: switchers.length, kind, placement: placement?.dataset.slot }, hasContext ? context : "no local switcher",
          "Use the authorized tenant or workspace menu above navigation. Preserve one reachable compact entry.");
        if (account === "sidebar" && hasContext) {
          const panel = trigger?.closest('[data-slot="sidebar-panel"]') ?? slots("sidebar-panel")[0];
          const collapsed = panel?.closest('[data-slot="sidebar"]')?.dataset.state === "collapsed";
          const header = panel?.querySelector('[data-slot="sidebar-header"]');
          const extraBrand = [...(header?.querySelectorAll("*") ?? [])].some(node =>
            visible(node) && !picker?.contains(node) && !node.closest('button,[role="button"]') &&
            (node.matches('img, svg, [role="img"], [data-product-logo], [data-slot="sidebar-logo"], [data-slot="sidebar-brand"]') ||
             [...node.childNodes].some(child => child.nodeType === Node.TEXT_NODE && child.textContent.trim())));
          const avatar = picker?.querySelector('[data-slot="sidebar-identity-avatar"], [data-slot="avatar"], [data-scope-avatar], img, [role="img"]');
          const hasAvatar = Boolean(avatar && visible(avatar) && inViewport(avatar) && getComputedStyle(avatar).opacity !== "0" &&
            [avatar, ...avatar.querySelectorAll("*")].some(node =>
              visible(node) && getComputedStyle(node).opacity !== "0" && (
                (node.localName === "img" && node.naturalWidth > 0) || node.localName === "svg" ||
                getComputedStyle(node).backgroundImage !== "none" ||
                [...node.childNodes].some(child => child.nodeType === Node.TEXT_NODE && child.textContent.trim()))));
          const gap = panel && picker ? picker.getBoundingClientRect().top - panel.getBoundingClientRect().top : null;
          const inset = rem * (collapsed ? 0.5 : 0.75);
          const centerX = node => { const box = node.getBoundingClientRect(); return box.left + box.width / 2; };
          const aligned = !collapsed || Boolean(avatar && trigger && [avatar, picker, trigger].every(node =>
            Math.abs(centerX(node) - centerX(panel)) <= 2));
          check("identity-sidebar-header", picker && header?.contains(picker) && actionable(picker) && inViewport(picker) && !extraBrand &&
            Math.abs(gap - inset) <= 2 && aligned && (!collapsed || hasAvatar),
            { collapsed, hasAvatar, extraBrand, gap, inset, aligned },
            "One scope menu at the top of SidebarHeader with the current scope avatar in icon mode",
            "Remove any product logo and empty spacer. Keep the active tenant or workspace avatar inside the sidebar menu button.");
        }
        if (hasAccount) {
          const shortcuts = select('button, [role="button"], [data-theme-toggle]').filter(node => {
            if (!visible(node) || node.closest('[role="menu"]')) return false;
            const name = node.getAttribute("aria-label") || node.getAttribute("title") || node.textContent;
            return node.hasAttribute("data-theme-toggle") ||
              /^(切换(明暗|深浅色)?主题|切换到?[深浅]色(模式|主题)?|toggle (dark mode|theme)|switch to (light|dark) mode)$/i.test(name.trim());
          });
          check("identity-theme-shortcut", !shortcuts.length, shortcuts.length, "no separate theme shortcut",
            "Use the UserAccount theme submenu and the existing provider.");
        }
        if (options.themeLabels) {
          // Menus can be portalled. Follow the expanded trigger's aria-controls chain.
          const popup = control => control?.getAttribute("aria-expanded") === "true"
            ? document.getElementById(control.getAttribute("aria-controls")) : null;
          const menu = popup(trigger);
          const submenu = popup(menu?.querySelector('[role="menuitem"][aria-expanded="true"]'));
          const choices = [...(submenu?.querySelectorAll('[role="menuitemradio"]') ?? [])].filter(visible);
          const selected = choices.filter(node => node.getAttribute("aria-checked") === "true").length;
          check("identity-theme-menu", menu && submenu && visible(menu) && visible(submenu) && choices.length === 3 &&
            selected === 1 && options.themeLabels.every(label => choices.some(node => node.textContent.trim() === label)),
            { options: choices.length, selected }, "account > theme > system, light, dark with one selected",
            "Open the UserAccount theme submenu and bind theme and onThemeChange to the shared provider.");
        }
      }
    }
    const headings = select("h1").filter(visible);
    check("layout-title", headings.length <= 1, headings.length, "at most one visible h1 in scope",
      "Give the title to one header or summary. Use a section heading for panels.");
    const shell = mode === "page" ? null : expectSlot("app-shell", mode === "app" ? 1 : 0);
    if (auth) {
      expectSlot("page-layout", 0);
      const frame = expectSlot("auth-layout");
      const content = expectSlot("auth-layout-content", 1, frame);
      expectSlot("auth-layout-body", 1, content);
      if (content && frame) {
        const box = content.getBoundingClientRect(), outer = frame.getBoundingClientRect();
        const offset = Math.abs((box.left + box.right - outer.left - outer.right) / 2);
        check("layout-auth-width", offset <= 2 && getComputedStyle(content).maxWidth !== "none",
          { offset, maxWidth: getComputedStyle(content).maxWidth }, "centered, bounded AuthLayoutContent",
          "Keep the public sm/md/lg width preset and center the flow.");
      }
    } else {
      let main;
      if (mode === "app") {
        const expected = list ? "sidebar" : "stacked";
        check("layout-shell-type", shell?.dataset.layout === expected, shell?.dataset.layout ?? null, expected,
          "Use the selected AppShell layout and keep its direct slots.");
        main = expectSlot("app-shell-main", 1, shell);
        if (list) {
          // A closed drawer can leave its desktop track at zero width.
          const tracks = shell?.querySelectorAll(':scope > [data-slot="app-shell-sidebar"]') ?? [];
          check("layout-sidebar-track", tracks.length === 1, tracks.length, 1, "Keep the sidebar track and provide a mobile trigger.");
          if (matchMedia("(min-width: 80rem)").matches) {
            const sidebar = tracks[0]?.querySelector('[data-slot="sidebar"]');
            check("layout-sidebar", Boolean(sidebar), Boolean(sidebar), true, "Use Sidebar within AppShellSidebar.");
            if (sidebar && (pattern || sidebar.dataset.state === "collapsed")) {
              const navigation = sidebar.querySelector('[data-slot="sidebar-content"]');
              const items = [...(navigation?.querySelectorAll(actions) ?? [])].filter(actionable);
              check("layout-sidebar-navigation", visible(sidebar) && inViewport(sidebar) && items.length > 0,
                { width: sidebar.clientWidth, items: items.length }, "visible sidebar with usable destinations",
                "Preserve the icon rail and navigation buttons when collapsing the sidebar.");
            }
          }
        } else {
          const header = expectSlot("app-shell-header", 1, shell);
          expectSlot("top-nav", 1, header);
        }
      }
      const page = expectSlot("page-layout", embedded ? 0 : 1, main);
      if (page && (list || detail || split || catalog || catalogDetail || layout === "top-nav-app-shell-01")) {
        const maxWidth = getComputedStyle(page).maxWidth;
        check("layout-page-width", maxWidth === "none", maxWidth, "full-width PageLayout",
          "Use PageLayout size=full on this route and check the width of the host.");
      }
      if (!embedded && !scope) {
        const overflow = (document.scrollingElement ?? document.documentElement).scrollHeight - innerHeight;
        check("layout-document-scroll", overflow <= 2, overflow, "document vertical overflow <= 2px",
          "Constrain the application height and let the page body or columns scroll.");
      }
      if (list && !embedded) {
        const header = expectSlot("page-header", 1, page);
        const identity = header?.querySelector('[data-slot="page-header-content"]');
        check("layout-list-context", Boolean(identity && visible(identity)), Boolean(identity), "path or title in PageHeaderContent",
          "Keep page context outside the table toolbar.");
        if (pattern === "resource-list") {
          const peers = page?.querySelector('[data-slot="page-content-header"] [role="tablist"], [data-slot="page-subnav"]');
          if (peers && !behindDrawer(peers, "layout-list-tabs")) check("layout-list-tabs", visible(peers) && [...peers.querySelectorAll(actions)].some(actionable),
            visible(peers), "usable peer navigation", "Keep the configured tabs visible or provide compact navigation.");
        }
      }
      const content = !embedded && !split ? expectSlot("page-content", 1, page) : null;
      if (embedded && (list || detail)) expectSlot("page-content", 0);
      if (layout === "page-sidebar-workspace" || catalog) {
        const rail = expectSlot("page-sidebar", 1, page);
        if (rail) check("layout-local-scroll", scrollable(rail), getComputedStyle(rail).overflowY, "auto or scroll",
          "Let PageSidebar manage its own scrolling.");
        if (rail && content && pattern) {
          const a = rail.getBoundingClientRect(), b = content.getBoundingClientRect();
          const stacked = !matchMedia("(min-width: 64rem)").matches;
          const joined = stacked ? Math.abs(a.bottom - b.top) <= 2 && Math.abs(a.width - b.width) <= 2
            : Math.abs(a.right - b.left) <= 2 && Math.abs(a.height - b.height) <= 2;
          const style = getComputedStyle(content);
          const complete = !stacked || (style.borderLeftWidth === style.borderRightWidth &&
            style.borderBottomLeftRadius === style.borderBottomRightRadius);
          check("layout-sidebar-join", joined && complete, { stacked, joined, complete },
            "adjacent surfaces with matching outer edges", "Remove only the interior border and corner radii at each breakpoint.");
          if (catalog && !behindDrawer(rail, "layout-catalog-filters")) {
            const filters = [...rail.querySelectorAll(actions)].filter(actionable).filter(n =>
              !n.parentElement?.closest(actions)).map(n => n.getBoundingClientRect());
            const overlap = filters.some((rect, i) => filters.slice(i + 1).some(other =>
              Math.min(rect.right, other.right) - Math.max(rect.left, other.left) > 1 &&
              Math.min(rect.bottom, other.bottom) - Math.max(rect.top, other.top) > 1));
            check("layout-catalog-filters", filters.length > 0 && !overlap,
              { count: filters.length, overlap }, "at least one usable filter, with no overlapping controls",
              "Keep a filter or a compact filter entry. Check the hit boxes at the smallest width.");
          }
        }
      }
      let primary, aside, columns;
      if (detail || catalogDetail || layout === "two-column-primary-aside") {
        columns = expectSlot("page-columns", 1, content ?? page);
        primary = expectSlot("page-primary", 1, columns);
        const wide = matchMedia(model ? "(min-width: 64rem)" : "(min-width: 80rem)").matches;
        if (managedDetail) {
          aside = expectSlot("page-aside", withProperties ? 1 : 0, columns);
        } else if (!detail || slots("page-aside").length) {
          aside = expectSlot("page-aside", split && !wide ? 0 : 1, columns);
        }
        if (aside && primary) {
          const a = aside.getBoundingClientRect(), b = primary.getBoundingClientRect();
          const sideBySide = a.right <= b.left + 1 || b.right <= a.left + 1;
          if (catalogDetail && wide) {
            const width = model ? 200 : 407;
            check("layout-catalog-aside", Math.abs(a.width - width) <= 2 && (model ? a.right <= b.left + 1 : b.right <= a.left + 1),
              { width: a.width, left: a.left < b.left }, { width, left: model }, "Match the selected catalog detail's navigation or connection pane.");
          }
          if (wide && (withProperties || pattern === "category")) {
            const width = 25 * parseFloat(getComputedStyle(document.documentElement).fontSize);
            const left = a.right <= b.left + 1;
            const aligned = Math.abs(a.top - b.top) <= 2;
            check("layout-reference-aside", Math.abs(a.width - width) <= 2 && aligned &&
              (withProperties ? left : b.right <= a.left + 1), { width: a.width, left, aligned }, { width, left: withProperties, aligned: true },
              "Keep the 25rem properties pane on the left for resource-detail-page-01 and the category selection pane on the right.");
          }
          if (withProperties && !wide) check("layout-detail-stack", b.bottom <= a.top + 1 && Math.abs(a.width - b.width) <= 2,
            { primaryBottom: b.bottom, asideTop: a.top }, "full-width primary content followed by properties",
            "Stack the primary content before its properties below xl.");
          if (managedDetail || catalogDetail || wide || !matchMedia("(min-width: 64rem)").matches) {
            check("layout-responsive-columns", sideBySide === wide, sideBySide, wide,
              "Use the public columnsAt breakpoint and check stacked reading order on mobile.");
          }
          const namedRegion = split && aside.querySelector('section[aria-label], section[aria-labelledby]');
          const name = node => node?.getAttribute("aria-label")?.trim() || node?.getAttribute("aria-labelledby")?.trim();
          const label = name(aside) || (namedRegion && visible(namedRegion) && name(namedRegion));
          check("layout-aside-label", Boolean(label), label || null, "named auxiliary content",
            "Supply asideLabel or label PageAside or its category detail section.");
        }
      }
      const primarySurface = split && primary?.querySelector(':scope > [data-slot="page-content"]');
      if (split) {
        const asideSurface = aside?.querySelector(':scope > [data-slot="page-content"]');
        const outerSurface = columns?.closest('[data-slot="page-content"], [data-slot="page-body"]');
        const shared = Boolean(outerSurface && root.contains(outerSurface));
        check("layout-split-surfaces", primarySurface && (!aside || asideSurface) && !shared,
          { primary: Boolean(primarySurface), aside: Boolean(asideSurface), shared }, "separate PageContent in each visible pane",
          "Place PageColumns before the two independent PageContent regions.");
        const header = expectSlot("page-content-header", 1, primarySurface || primary);
        const tabs = header?.querySelector('[role="tablist"], [data-slot="page-subnav"]');
        check("layout-primary-tabs", Boolean(tabs && visible(tabs)), Boolean(tabs), "tabs inside the primary column header",
          "Split first. Put peer tabs in PagePrimary above its PageBody.");
        if (aside) {
          const label = aside.getAttribute("aria-label");
          if (label) {
            const duplicate = [...document.querySelectorAll('[role="dialog"]')].some(node =>
              visible(node) && node.getAttribute("aria-label") === label);
            check("layout-category-drawer", !duplicate, duplicate, false,
              "Close the matching mobile detail drawer when its desktop pane appears.");
          }
          const ownScroll = [...aside.querySelectorAll("*")].some(el => visible(el) && scrollable(el));
          check("layout-aside-scroll", ownScroll || scrollable(aside), ownScroll || scrollable(aside), true,
            "Constrain the detail pane height and let its list scroll independently.");
        }
      }
      const ownsBody = !embedded || detail || split;
      const body = ownsBody ? expectSlot("page-body", 1, split ? primarySurface || primary : content) : null;
      if (catalog || catalogDetail) {
        // Model detail embeds provider and pricing tables in documentation.
        if (catalog) expectSlot("data-table", 0);
        expectSlot("resource-detail-summary", 0);
        if (catalog) {
          const grid = expectSlot("card-group", 1, body);
          if (grid) {
            const min = Math.min(360, grid.clientWidth);
            const cards = [...grid.querySelectorAll('[data-slot="card"]')].filter(visible);
            const linkSelector = 'a[href],button,[role="link"]';
            const destinations = cards.map(card => {
              const trigger = card.matches(linkSelector) ? card : [...card.querySelectorAll(linkSelector)].find(actionable);
              if (!trigger || !actionable(trigger)) return false;
              const href = trigger.getAttribute("href");
              if (href !== null && (!href.trim() || href === "#")) return false;
              if (!options.catalogDetailPrefix) return true;
              return href?.startsWith(options.catalogDetailPrefix) && href.slice(options.catalogDetailPrefix.length).split(/[?#]/)[0].trim().length > 0;
            });
            if (!behindDrawer(grid, "layout-catalog-links")) check("layout-catalog-links", cards.length && destinations.every(Boolean),
              { count: cards.length, invalid: destinations.filter(valid => !valid).length },
              options.catalogDetailPrefix ?? "each card has an actionable entry",
              "Set the expected href prefix before rendering. Click through and verify the actual catalog detail and return path.");
            // A stretched link paints its outer focus ring beyond its own box.
            // An inset indicator can still be intentional, so request a visual review.
            const focused = grid.querySelector(':focus-visible');
            const card = focused?.closest('[data-slot="card"]');
            if (card && focused !== card && /^(hidden|clip)$/.test(getComputedStyle(card).overflowX)) {
              const box = card.getBoundingClientRect(), link = focused.getBoundingClientRect();
              if (link.width >= box.width - 2 && link.height >= box.height - 2 && getComputedStyle(focused).boxShadow !== "none") {
                record("layout-catalog-focus-clip", card, "unchecked", "focus shadow at clipped card edge",
                  "visible keyboard focus", "Review the focused card at full size. Preserve the ring when laying out a stretched link.");
              }
            }
            const widths = cards.map(card => card.getBoundingClientRect().width);
            check("layout-catalog-cards", widths.length && widths.every(width => width >= min - 2 && width <= grid.clientWidth + 2),
              { count: widths.length, narrowest: widths.length ? Math.min(...widths) : null }, { min },
              "Use resource-catalog-01's 360px minimum track, capped at the available width on phones.");
          }
        } else {
          const [intro] = headings;
          check("layout-catalog-intro", intro && body?.contains(intro) && columns && !columns.contains(intro) &&
            (intro.compareDocumentPosition(columns) & Node.DOCUMENT_POSITION_FOLLOWING),
            headings.length, "catalog introduction above the columns", "Keep the service introduction and documentation in the same scroll region.");
        }
      }
      if (pattern === "settings") {
        const rail = slots("page-sidebar")[0];
        const local = [...(rail?.querySelectorAll(actions) ?? [])].some(node => actionable(node) &&
          node.closest('nav, [data-slot="nav-menu"], [role="tablist"], [role="combobox"], select, [aria-haspopup="menu"]'));
        if (!behindDrawer(rail, "layout-settings-navigation")) {
          check("layout-settings-navigation", local, local, "local settings navigation", "Provide usable section navigation in PageSidebar.");
        }
      }
      if (split && body) {
        const header = primarySurface?.querySelector('[data-slot="page-content-header"]');
        check("layout-split-header", header && !body.contains(header) &&
          Boolean(header.compareDocumentPosition(body) & Node.DOCUMENT_POSITION_FOLLOWING),
          header?.getBoundingClientRect().top ?? null, "tabs above the left scroll region",
          "Keep the left tabs outside and before PageBody.");
      }
      if (embedded && !ownsBody) expectSlot("page-body", 0);
      if (detail) {
        const summary = expectSlot("resource-detail-summary", 1, content);
        expectSlot("page-title", 1, summary);
        if (summary && body) check("layout-summary-position", !body.contains(summary) &&
          Boolean(summary.compareDocumentPosition(body) & Node.DOCUMENT_POSITION_FOLLOWING),
          summary.getBoundingClientRect().top, "summary precedes the scrollable body", "Keep the resource summary outside PageBody.");
        if (managedDetail) {
          const navigation = expectSlot("resource-detail-navigation", 1, content);
          const tabs = expectSlot("resource-detail-tabs", 1, content);
          expectSlot("resource-detail-leading", 1, summary);
          const status = summary?.querySelector('[data-slot="badge"], [role="status"]');
          check("layout-detail-status", status && visible(status) && !status.closest('[data-slot="page-title"]'),
            Boolean(status), "status beside the title", "Use the separate resource status slot.");
          const records = [...(navigation?.querySelectorAll("button") ?? [])].filter(visible);
          const counter = navigation?.textContent.match(/(\d+)\s*\/\s*(\d+)/);
          check("layout-detail-records", records.length === 3 && records.every(inViewport) &&
            counter && Number(counter[1]) >= 1 && Number(counter[1]) <= Number(counter[2]),
            { buttons: records.length, count: counter?.[0] }, "close, previous, next and a valid record position",
            "Keep record navigation in its own row above the resource summary.");
          const rows = [navigation, summary, tabs, body];
          check("layout-detail-order", rows.every((node, i) => node && inViewport(node) &&
            (!i || rows[i - 1].getBoundingClientRect().bottom <= node.getBoundingClientRect().top + 1)),
            rows.map(node => node?.getBoundingClientRect().top), "navigation, summary, tabs, bounded body",
            "Check actual row positions and available height, including in short windows.");
          if (columns && primary && body) {
            const box = getComputedStyle(body);
            const available = body.clientWidth - parseFloat(box.paddingLeft) - parseFloat(box.paddingRight);
            const side = withProperties && aside && matchMedia("(min-width: 80rem)").matches
              ? aside.getBoundingClientRect().width + parseFloat(getComputedStyle(columns).columnGap) : 0;
            const width = primary.getBoundingClientRect().width;
            check("layout-detail-width", Math.abs(width + side - available) <= 2, width, available - side,
              "Fill the width beside any declared detail fields. Otherwise use the full body.");
          }
          const controls = [...(tabs?.querySelectorAll('[role="tablist"] [role="tab"]') ?? [])].filter(visible);
          const active = controls.filter(tab => tab.getAttribute("aria-selected") === "true");
          const panels = [...(primary?.querySelectorAll('[role="tabpanel"]') ?? [])].filter(visible);
          const activeIndex = controls.indexOf(active[0]);
          const panel = panels.find(node => node.id && node.id === active[0]?.getAttribute("aria-controls"));
          // The example has two lists. A caller can declare a different content
          // plan without renaming a tab or changing the reference's navigation.
          const kind = options.panel ?? ["overview", "list", "list", "body", "body"][activeIndex];
          const validMode = kind === "list" || (kind === "overview" ? withProperties : !withProperties);
          check("layout-detail-tabs", controls.length === 5 && active.length === 1 && panel && validMode,
            { tabs: controls.length, activeIndex }, "one active tab with its associated panel",
            "Match the declared content plan. Use columns for a list with fields and body for a list alone.");
          if (withProperties) {
            expectSlot("detail-list", 1, aside);
            const fields = [...(aside?.querySelectorAll('[data-slot="detail-list-label"]') ?? [])].filter(visible);
            const labels = fields.map(node => node.innerText.trim());
            check("layout-detail-properties", labels.length > 0 && labels.every(Boolean), labels, "visible property labels",
              "Use fields belonging to the current tab.");
            if (kind === "list") {
              const pairs = fields.filter(label => {
                const value = label.closest('[data-slot="detail-list-item"]')?.querySelector('[data-slot="detail-list-value"]');
                return value && visible(value) && value.innerText.trim();
              });
              check("layout-detail-fields", pairs.length > 0 && pairs.length === fields.length,
                { labels: fields.length, pairs: pairs.length }, "tab-specific fields with visible values",
                "Keep a visible value for each field, including zero.");
            }
          }
          if (kind === "overview" && !behindDrawer(panel, "layout-detail-overview")) {
            const prose = [...(panel?.querySelectorAll("article :is(p, li, blockquote, td)") ?? [])].some(node =>
              visible(node) && node.innerText.trim() &&
              !node.closest('nav, button, [role="button"], [role="navigation"], [data-slot="card"], [aria-hidden="true"]') &&
              !node.querySelector('button, [role="button"], [role="tab"]'));
            check("layout-detail-overview", prose, prose, "visible overview documentation",
              "Use data.markdown for a factual description in the active overview. A title, preview or link menu alone is insufficient.");
          }
          if (kind === "list") {
            const rows = [...(panel?.querySelectorAll('tbody tr, [role="row"] [role="gridcell"], ul > li, ol > li, [role="list"] [role="listitem"]') ?? [])]
              .filter(node => visible(node) && node.innerText.trim() && !node.closest('article, [data-slot="detail-list"], [role="navigation"], nav'));
            const empty = [...(panel?.querySelectorAll('[data-slot="empty"]') ?? [])].some(node => visible(node) && node.innerText.trim());
            check("layout-detail-list", rows.length > 0 || empty, { hasRows: rows.length > 0, empty },
              "list rows or an empty state", "Place the list or its empty state inside the active primary panel.");
          }
        }
      }
      if (body) {
        if (columns && !split) check("layout-columns-owner", body.contains(columns), body.contains(columns), true,
          "Place PageColumns in PageBody for this composition.");
        const columnScroll = detail && scroll === "columns" && matchMedia("(min-width: 80rem)").matches;
        const intermediate = detail && !managedDetail && scroll === "columns" && matchMedia("(min-width: 64rem) and (max-width: 79.999rem)").matches;
        const owner = model ? "content" : columnScroll || (intermediate && !scrollable(body)) ? "columns" : "body";
        const validScroll = model ? content && scrollable(content) && !scrollable(body) : owner === "columns"
          ? !scrollable(body) && primary && scrollable(primary) && (!aside || scrollable(aside))
          : scrollable(body) && !(detail && [primary, aside].some(node => node && scrollable(node)));
        check("layout-scroll-owner", validScroll, { body: getComputedStyle(body).overflowY,
          primary: primary && getComputedStyle(primary).overflowY, aside: aside && getComputedStyle(aside).overflowY },
          owner, "Use a bounded host and the selected body or column scrolling mode.");
        const extra = [...body.querySelectorAll("*")].filter(node => node.localName !== "textarea" && visible(node) && hasScroll(node)
          && !(owner === "columns" && (node === primary || node === aside))
          && !node.closest('[data-slot="data-table"], [data-slot="data-grid"], [data-slot="chart-data-table"], [role="listbox"]'));
        for (let ancestor = body.parentElement; ancestor && root.contains(ancestor); ancestor = ancestor.parentElement) {
          if (hasScroll(ancestor) && !(model && ancestor === content)) extra.push(ancestor);
        }
        check("layout-extra-scroll", extra.length === 0, extra.map(el => el.dataset.slot ?? el.localName), [],
          "Remove a redundant vertical scroller or document an independent region and verify it separately.");
        if (list || detail || split || catalog || catalogDetail || layout === "top-nav-app-shell-01") {
          const parent = (split ? primarySurface : content) ?? body.parentElement;
          const style = getComputedStyle(parent);
          const available = parent.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
          const width = body.getBoundingClientRect().width;
          if (catalog || catalogDetail) {
            const limit = catalog ? 1620 : 1320;
            check("layout-catalog-width", Math.abs(Math.min(available, limit) - width) <= 2 && getComputedStyle(body).maxWidth === limit + "px",
              { width, available, maxWidth: getComputedStyle(body).maxWidth }, limit + "px",
              "Use the reference catalog or catalog detail cap inside the full-width shell.");
          } else check("layout-full-width", Math.abs(available - width) <= 2 && getComputedStyle(body).maxWidth === "none",
            { width, available, maxWidth: getComputedStyle(body).maxWidth }, "PageBody fills its owner without the default cap",
            "Use max-w-none on the full-width PageBody. PageLayout size=full only sizes the outer frame.");
        }
      }
      if (list || split) {
        const table = expectSlot("data-table", 1, body);
        if (table) {
          const area = table.querySelector('[data-slot="data-table-scroll-area"]');
          if (area && area.scrollWidth > area.clientWidth + 1) {
            const cells = [...area.querySelectorAll("thead tr:last-child th")].filter(visible);
            const fixed = cells.filter(cell => getComputedStyle(cell).position === "sticky");
            if (fixed.length) {
              const pinned = fixed.reduce((sum, cell) => sum + cell.getBoundingClientRect().width, 0);
              const movable = cells.filter(cell => !fixed.includes(cell)).map(cell => cell.getBoundingClientRect().width);
              const available = area.clientWidth - pinned;
              const required = Math.min(area.clientWidth, ...movable);
              check("layout-table-pin-space", available + 2 >= required, { pinned, available }, { required },
                "Keep room for at least one scrolling column. Check that the last cell is reachable after scrolling horizontally.");
            }
          }
          const frame = table.parentElement?.closest('[data-slot="card"], [data-slot="container"]');
          check("layout-table-frame", !frame || !root.contains(frame), frame?.dataset.slot ?? null, "no additional table frame",
            "Keep the full list within its owned content surface.");
        }
      }
    }
  }
  if (layout) {
    const geometry = /width|height|overflow|scroll|bounds|position|geometry|inset|align|responsive|stack|join|pin-space|account-bottom|sidebar-header|cards|filters|reference-aside|catalog-aside|detail-order/;
    for (const dimension of ["structure", "geometry"]) {
      const applicable = checks.filter(c => c.status !== "not-applicable" && geometry.test(c.check) === (dimension === "geometry"));
      const deferred = report.deferredChecks?.some(key => geometry.test(key) === (dimension === "geometry"));
      report.coverage[dimension] = applicable.some(c => c.status === "failed") ? "failed"
        : deferred || !applicable.length || applicable.some(c => c.status === "unchecked") ? "unchecked" : "passed";
    }
  }
  return report;
}

export function parseControlCheckArgs(args) {
  const result = { viewport: { width: 1440, height: 1000 } };
  const seen = new Set();
  for (let index = 0; index < args.length; index += 2) {
    const key = args[index], value = args[index + 1];
    if (!["--url", "--output", "--viewport", "--executable-path", "--layout", "--mode", "--scope", "--scroll", "--panel", "--variant",
      "--pattern", "--account", "--context", "--account-selector", "--context-selector", "--catalog-detail-prefix"].includes(key) ||
      !value?.trim() || value.startsWith("--") || seen.has(key)) throw new Error("Use --url <http(s) URL> --output <json> [--viewport 1440x1000] [--executable-path <Chrome>] [--layout <starter> --mode <app|page|embedded|standalone> --scope <selector> --scroll <body|columns> --panel <overview|list|body> --variant <category|resource-detail-page-01|mcp|model> --pattern <page type> --account <sidebar|topnav|none|inherit> --context <workspace|tenant|none|inherit> --account-selector <css> --context-selector <css> --catalog-detail-prefix <href-prefix>]");
    seen.add(key);
    if (key === "--viewport") {
      if (!/^\d+x\d+$/.test(value)) throw new Error("Invalid viewport");
      const [width, height] = value.split("x").map(Number);
      if ([width, height].some(size => size < 100 || size > 10000)) throw new Error("Invalid viewport");
      result.viewport = { width, height };
    } else if (["--url", "--output", "--executable-path"].includes(key)) {
      result[key === "--executable-path" ? "executablePath" : key.slice(2)] = value;
    } else {
      result.expectation ??= {};
      const option = key.slice(2).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
      result.expectation[option] = value;
    }
  }
  if (!result.url || !result.output || !["http:", "https:"].includes(new URL(result.url).protocol)) throw new Error("A page URL and output path are required");
  if (result.expectation) result.expectation = inspectRenderedControls(result.expectation, true);
  return result;
}

export async function checkRenderedControls(options) {
  const require = createRequire(path.join(process.cwd(), "package.json"));
  const { chromium } = require("playwright");
  let browser;
  try {
    browser = await chromium.launch({ headless: true, ...(options.executablePath ? { executablePath: options.executablePath } : {}) });
    const page = await browser.newPage({ viewport: options.viewport });
    const response = await page.goto(options.url, { waitUntil: "networkidle" });
    if (!response?.ok()) throw new Error(`Page HTTP ${response?.status() ?? "unavailable"}`);
    await page.evaluate(() => document.fonts.ready);
    return { ...(await page.evaluate(inspectRenderedControls, options.expectation)), url: options.url };
  } finally { await browser?.close(); }
}

// macOS /tmp and downloaded tool paths may be symlinks; compare canonical paths.
const entry = process.argv[1] ? await realpath(process.argv[1]).catch(() => null) : null;
if (entry && import.meta.url === pathToFileURL(entry).href) {
  const options = parseControlCheckArgs(process.argv.slice(2));
  let report;
  try { report = await checkRenderedControls(options); }
  catch (error) { report = { schemaVersion: 1, scope: "current-visible-state-read-only", checks: [{ check: "browser-available", status: "unchecked", actual: error.message, suggestion: "Install declared Playwright/browser dependencies and prepare the route." }] }; }
  await mkdir(path.dirname(path.resolve(options.output)), { recursive: true });
  await writeFile(options.output, JSON.stringify(report, null, 2) + "\n");
  process.exitCode = report.checks.some(check => check.status === "failed") ? 1 : report.checks.some(check => check.status === "unchecked") ? 2 : 0;
  console.log(`Control check: ${options.output}; exit ${process.exitCode}`);
}
