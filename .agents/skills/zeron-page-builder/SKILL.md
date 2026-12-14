---
name: zeron-page-builder
description: Build, adapt or review a Zeron UI product page or shell, including 新增页面、资源列表与详情、资源广场与广场详情、设置、账户主题菜单、租户和项目切换. Choose the host, identity scope, page pattern and layout starter before JSX, then verify the rendered page. Use for existing Zeron apps or explicit adoption. Use swap-to-zeronui for design-system migration.
---

# Zeron Page Builder

Deliver the requested working page or change. Preserve the user's scope, product behavior, stack, routes, and explicit visual direction. Make routine implementation choices without asking again for decisions already supplied.

For an explicit migration of an existing design system, use the paired [Swap to Zeron UI](../swap-to-zeronui/SKILL.md) workflow when available. It owns scope, inventory, cleanup and completion evidence; this skill supplies component contracts. Full migration may replace the existing shell/theme implementation while preserving navigation and business behavior. Ordinary page work still preserves the host shell.

## Ground the work

Start with [Task context](references/task-context.md) to choose the references needed for a new application, an existing page, or a small control change. Read deeper contracts only for the affected regions.

Read the target project's instructions and relevant implementation. Identify:

- whether this is the Zeron source repository or a consumer project;
- the affected page or integration area, existing shell, theme, and providers;
- framework, React/Tailwind compatibility, component aliases, and installed files;
- the component source or release when available, plus unresolved provenance or conflicts.

Read [Zeron integration](references/zeron-integration.md) when resolving installation, imports, versions, or consumer compatibility. Preserve the project's package manager and conventions. Do not introduce Zeron into an unrelated design system without the user's direction.

For selection or installation, read [Agent discovery](references/agent-discovery.md). Use connected MCP or its static fallback to retain one catalog version through details, pagination and installation. In the source repository, current source catalogs can guide development; in consumers, use the matching Registry release and installed public types. Do not infer consumer imports from workspace examples or assume the newest guide describes an older installation.

When design lint is configured, read its active component contracts and file scope before choosing styling overrides. Use the installed component API to interpret those policies; a linter's suggested prop or token is not proof that it exists or fits the product intent.

If a matching guide is unavailable, inspect the actual source and applicable shared rules. Continue work that can be grounded safely and identify missing evidence. Resolve unknown file ownership before replacing existing files.

## Decide shell, identity and page pattern before JSX

Read [shell and identity context](references/shell-context.md) for application, page, navigation, theme or account changes. Trace session ownership and authorized scopes. Use the tenant or workspace switcher as the sole identity in SidebarHeader when present. Omit the product logo and its spacer. In icon mode keep the active tenant or workspace avatar as the same menu trigger, with an accessible name. Keep UserAccount in SidebarFooter. Use compact UserAccount in TopNavActions for signed-in global browsing. Inherit existing host controls for inner routes. Keep system, light and dark under the account dropdown's theme submenu via `UserAccount theme={theme} onThemeChange={setTheme}`. Avoid separate theme shortcuts or project-level theme settings.

Choose the active [page pattern](references/page-patterns.md) by ownership, task and actual link destinations. For the five common patterns, read the matching section of [page templates](references/page-templates.md) first. Use the complete page example for that pattern and only the missing regions of a generic starter. Keep the signed-in host and the appropriate account scope.

For managed detail, start with `ResourceDetailPage` from `resource-detail-page-01`. Choose each tab’s layout from the requested content before JSX. A list alone fills the body. If the tab also has independent key/value details, put those fields on the left and the list on the right. Never invent fields, duplicate overview properties or infer layout from a tab label. Verify the full route with `--layout resource-detail-skeleton --mode page --pattern resource-detail`.

- Keep the overview's right pane for a factual description. Write nonempty `data.markdown` and leave `sectionContent.overview` unset by default. If only records are provided, summarize the resource and what it contains in a sentence using their actual names. Keep navigation cards, previews and batch links out of the default overview. `overviewAside` owns the resource properties.
- For a custom tab order, bind labels, content, fields and counts to the same section keys. Set `data.sectionCounts` to the totals for the actual lists, including zero. Omit badges on notes and summaries. Check the [installed API and fallback](references/page-templates.md#resource-detail). Verify labels, counts, overview text and per-tab field values against the requirements.
- For [detail acceptance](references/layout-acceptance.md#在已有会话收集证据), pass the five expected panels to `resourceDetailTabs` in display order. Derive names, totals, overview facts and field values from the inputs. Its default sequence describes only the bundled demo.

Default to a Zeron `Dialog` for **编辑配置** and similar short edits of an existing resource. Open it from the current summary, list action or empty state and keep the route, selection, tab and scroll position. Reserve the full-page editor for explicit page requests or workflows that need their own workspace, such as a live side-by-side preview. [Verify the edit interaction](references/layout-acceptance.md#配置编辑验收) by opening it in the browser.

For a new page, layout refactor or reference request, inspect the active view, its host and [layout acceptance](references/layout-acceptance.md) **before writing JSX**. Read [layout starters](references/layout-starters.md) when composing a shell or custom structure. For a control change keep the current layout and check that control.

| Task | Starter ID and normal scope |
| --- | --- |
| [Resource inventory](references/page-templates.md#resource-list) | sidebar-resource-list · app, page or embedded. Preserve the clickable identity avatar when collapsed. |
| [Managed detail](references/page-templates.md#resource-detail) | ResourceDetailPage · resource-detail-skeleton, page, resource-detail. Keep the record row and tabs. Add a 25rem left rail only for meaningful detail fields. |
| [Discovery catalog](references/page-templates.md#catalog) | top-nav-app-shell-01 or existing host · catalog |
| [Catalog detail](references/page-templates.md#catalog-detail) | Same catalog host · catalog-detail with variant mcp or model |
| [Settings](references/page-templates.md#settings) | page-sidebar-workspace · settings, with local navigation |
| New navigation only | [sidebar](references/layout-starters.md#sidebar-resource-list) or [stacked](references/layout-starters.md#top-nav-app-shell-01) |
| Primary editor, aside or master-detail | [two-column-primary-aside](references/layout-starters.md#two-column-primary-aside) · page or embedded |
| Standalone login, signup or focused wizard | [centered-auth-flow](references/layout-starters.md#centered-auth-flow) · standalone |

Before JSX, give a short visible layout decision in the user's language. Include the actual Skill path or pinned version when duplicate installations exist. In the same note name the affected route, destination, return path and the [states to verify](references/layout-acceptance.md#按状态验收). For a single view, list just its relevant states.

- **Host Shell** — identify the existing shell, title bar, tabs and content already supplied, and the region you own.
- **Account and context** — state the session owner, account and theme entry, available tenant or workspace switching, permission boundaries and behavior when switching.
- **Page Archetype** — name the reference, starter ID, mode and active route or scoped panel. Catalog `layoutStarterId` is a hint. An explicit reference's actual structure takes precedence.
- **Candidate Block** — use the matching block or its public content region. For a standard list name the chosen public composition. Explain concrete structural or API conflicts when deviating.
- **Layout & Scroll Owner** — give the target tree, width, heading, tab placement, bounded ancestor, scroll owners and narrow-screen behavior.

Match the reference's order of regions and scrolling before adapting its business data. Preserve an existing host without inheriting an unrelated inner layout. For example, a category workspace splits **before** the left-hand tabs. A shared page body around both panes changes that behavior. If a specialized block, dashboard or form falls outside the six, name the public layout and verify its own contract. Avoid artificial navigation, columns or tables.

Read [Selection guide](references/selection-guide.md) when choosing blocks and components. Preserve the host shell for ordinary page work and outside a scoped migration; for an authorized full migration, reassess it against Zeron's layout contracts. For standard resource lists, prefer the component-level structure below. For other semantic regions, select in this order:

1. A block whose core task, information structure, and public integration points fit (`data-block` via controlled data/action props; `template` by adapting its editable business template file while preserving its Zeron layout, state machine, and managed primitives).
2. Appropriate page layouts and semantic components for the remaining regions.
3. Project-owned business compositions that connect those components to domain behavior.

A business composition may reuse several existing components without representing a library gap. Reimplementing an existing primitive's appearance and interactions requires a different justification.

For standard resource lists follow the [resource-list structure contract](references/resource-list-structure.md). Public page/DataTable composition is a first choice. Embedded lists reuse the host layout and apply only the relevant table and toolbar rules. For a Zeron [DataTable](references/resource-list-structure.md#datatable-api), including on a return route, use `const { table } = useDataTable({ data, columns })` and `<DataTable table={table} />`. Check the installed types and run typecheck and a production build across all changed routes.

For migration, record the region's required states, candidate source/version, integration fit, adoption and any concrete reason for rejecting a matching block. Different business fields or text usually call for adaptation. Do not introduce demo-only product capabilities to fit a block.

Read the selected items' agent guides where available. Compare template and configurable data-block capabilities before editing. Check the installed exports, props, slots, callback signatures and helper methods against their public types before use. Check conditional rendering in the implementation when a valid call still produces no feedback. [Verify the API and build](references/verification.md#api-and-build-checks) before visual sign-off.

For chart work, follow [Chart selection and migration](references/charts.md): use shadcn Chart / Recharts compositions through Zeron Chart, preserving data and required interactions within installed public APIs.

## Respect layout ownership

Read [Composition contracts](references/composition-contracts.md) when building or changing page structure.

For list/detail headers, read [Page header contracts](references/page-header-contracts.md). Select path, title/summary, navigation and action owners explicitly; respect title/description grouping and the installed layout's slots rather than recreating a generic header.

- Use the scope-appropriate host or one suitable `AppShell` for the application region; avoid adding a second shell when a selected block already owns it.
- Let page-layout components own their documented width, gutter, header, content, and column behavior.
- Use `Container` for a cohesive surface region when needed; it is not a required wrapper for every page.
- Preserve direct DOM-child relationships required by layout selectors. Check what wrappers actually render.
- Identify which region owns scrolling and where height is constrained. Verify intentional nested scroll areas.
- Use ordinary elements for content arrangement where no semantic layout component is needed.

For full-width standard lists use `PageLayout size="full"` and `PageContent > PageBody className="max-w-none p-3" > DataTable`. The default PageBody caps at 1280px. Keep the host gutter when embedded. Give the page at most one h1. In PageHeaderContent group title and description vertically in one `min-w-0` wrapper. Use the installed PageTitle size API. Keep actions outside navigation and tables free of redundant surface wrappers.

## Adapt within public boundaries

Read [Project adaptation](references/project-adaptation.md) when connecting business behavior, changing templates or themes, or handling a capability gap.

For migrated controls, follow [Control composition and visual acceptance](references/control-composition.md): use public icon slots, remove legacy geometry overrides and verify rendered alignment and state styling. Working callbacks do not establish correct presentation.

In consumer projects, preserve managed UI, layout, and shared-system implementations. Adapt through existing props and slots, controlled state, data and route adapters, business compositions, and documented theme or icon providers. Do not assume every component exposes the same extension points.

Template business files can be edited for the product; their managed dependencies remain protected. Apply ownership per file, including shared dependencies. For a cross-framework template, follow [template porting](references/project-adaptation.md#port-a-template-across-frameworks); a port is project-owned adaptation, not proof that the original block supports that framework. In the source repository, user-authorized library changes belong in canonical sources and their associated contracts and Registry artifacts.

Use `className` or `style` only within the selected component's customization contract. External layout adjustments and scoped business styles can be appropriate. Preserve internal semantic colors, focus, disabled and loading behavior, interaction feedback, and surface relationships. Use the library's existing token and spacing systems.

When replacing old UI, Zeron's public size/variant and icon-slot rules take precedence over legacy styling. Retain only justified product customization within public boundaries, and inspect remaining consumers before removing shared CSS. Detailed geometry and adapter rules live in the control reference above.

Use `border-hairline` and its directional forms for intentional 0.5px dividers. Keep ordinary control borders and focus indicators at their component-defined width. For CSS transitions, use the semantic `duration-fast`, `duration-moderate`, or `duration-slow` tier and the corresponding `*-exit` tier when the exit is shorter. A duration class still needs a transition property or an animation utility. Preserve existing JavaScript spring ownership, and use `motion-reduce:*` when a nonessential CSS animation should stop.

For a consumer install, use the verified Zeron CLI and the project's actual aliases. Inspect the plan when files, dependencies, or theme changes are material. Installation conflicts need a concrete resolution; do not silently overwrite, duplicate a primitive under a new name, or bypass required installation processing.

If public capabilities cannot satisfy the request, identify the attempted components, missing capability, and smallest viable business implementation or library change. Complete independent work. Ask only for a missing decision that changes scope or authorizes an otherwise unapproved action; do not turn routine adapters into approval gates.

Replace demo data and actions with the requested integration. If external services or credentials are unavailable, expose that remaining boundary accurately rather than presenting mocks as completed business behavior.

## Verify and hand off

Read [Verification](references/verification.md) before selecting checks. Discover which verification commands actually exist; do not assume a proposed CLI checker or MCP is installed.

For layout work follow [layout acceptance](references/layout-acceptance.md#按状态验收). Run `scripts/check-rendered-controls.mjs --layout <id> --mode <mode>` for a snapshot. For state changes use [checkLayoutStates](scripts/check-layout-states.mjs) in a live Playwright session or collect equivalent per-state evidence. Supply `--pattern`, `--account`, `--context` and the real catalog link prefix where applicable. Measure the destination and the restored source under their own contracts. Exercise all five managed detail tabs, narrow filters, long values after editing, failure and retry when supported.

Test expanded, icon and mobile drawer states, mouse and keyboard focus, three theme preferences and permissions as applicable. Check the page before opening the drawer and after dismissal. Inspect its account and switcher while open. Retest changed states and the return path after fixes. Report structure, geometry, interaction and visual review separately. A default snapshot cannot pass a flow. Leave missing evidence unchecked.

For individual controls follow [consumer verification](references/consumer-verification.md). Report the starter, scope, actual widths and scroll owners, deviations and unchecked states alongside the component inventory.

Use the [design-lint feedback loop](references/verification.md#design-lint-feedback-loop) when the target project has Zeron design lint. Check the affected files, repair task-introduced violations through public APIs and semantic tokens, then recheck. Keep pre-existing findings separate and retain runtime verification; a clean static check does not establish correct layout or interaction.

For each implementation handoff, follow [Component and style reporting](references/usage-reporting.md): a short statistics paragraph, grouped component list, and significant deviations or unchecked items. Keep complete source/use/rule details in linked JSON. Generate the bundled report when dependencies are available; missing automated checks require a manual inventory and explicit unchecked coverage. Capture a pre-change report when practical before attributing findings to this task.

Review the diff for changes to managed files, duplicated primitives, internal style overrides, and changes outside the requested scope. Run available usage checks and the narrowest meaningful type, build, or interaction checks. When the page can run, exercise the primary flow and relevant states at representative narrow and wide widths.

In the source repository, regenerate Registry artifacts when canonical Registry content changes. In consumer projects, verify installed paths and dependencies rather than relying on the source repository's successful build.

Report installation/provenance, functional regression, design contracts and browser findings separately, including scope and uncovered states. An installed but unused dependency is not itself a violation; an unfulfilled region-selection decision is. A missing baseline or unavailable browser is not a passing result. Do not reset component baselines or add policy exceptions to make checks pass.

Hand off the selected layout and components with reasons, business adaptations, changed files, verification evidence, and any capability or external-integration gaps. Keep the handoff concise and proportional to the task.
