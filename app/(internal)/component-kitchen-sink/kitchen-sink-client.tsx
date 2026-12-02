"use client";

import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { useThemeContext } from "@zeron/ui/system/theme-context";
import { useIcon } from "@zeron/icons/context";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@zeron/ui/accordion";
import { Alert, AlertAction, AlertDescription, AlertIcon, AlertTitle, type AlertStatus } from "@zeron/ui/alert";
import { Avatar, AvatarFallback } from "@zeron/ui/avatar";
import { Badge, type BadgeStatus } from "@zeron/ui/badge";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@zeron/ui/breadcrumb";
import { Button } from "@zeron/ui/button";
import { ButtonGroup, ButtonGroupSeparator, ButtonGroupText } from "@zeron/ui/button-group";
import { Card, CardContent, CardDescription, CardFooter, CardGroup, CardHeader, CardTitle } from "@zeron/ui/card";
import { Checkbox } from "@zeron/ui/checkbox";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@zeron/ui/command";
import { Container, ContainerBody, ContainerFooter, ContainerHeader } from "@zeron/ui/container";
import { DataGrid, useDataGrid } from "@zeron/ui/data-grid";
import { DataTable, DataTableColumnHeader, DataTableToolbar, useDataTable } from "@zeron/ui/data-table";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@zeron/ui/dialog";
import { DropdownContent, DropdownMenu, DropdownTrigger } from "@zeron/ui/dropdown";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, Fieldset, FieldsetLegend } from "@zeron/ui/field";
import { InlineNotice, InlineNoticeContent, type InlineNoticeTone } from "@zeron/ui/inline-notice";
import { Input } from "@zeron/ui/input";
import { InputCopy } from "@zeron/ui/input-copy";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@zeron/ui/input-group";
import { Kbd, KbdGroup } from "@zeron/ui/kbd";
import { MenuItem } from "@zeron/ui/menu-item";
import { PageBody, PageContent, PageHeader, PageHeaderContent, PageLayout, PageTitle } from "@zeron/ui/page-layout";
import { Popover, PopoverContent, PopoverTrigger } from "@zeron/ui/popover";
import { RadioGroup, RadioGroupItem } from "@zeron/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@zeron/ui/select";
import { Separator } from "@zeron/ui/separator";
import { Skeleton } from "@zeron/ui/skeleton";
import { Slider } from "@zeron/ui/slider";
import { Switch } from "@zeron/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@zeron/ui/table";
import { TabItem, TabPanel, Tabs, TabsList, type TabsColor, type TabsVariant } from "@zeron/ui/tabs";
import { Textarea } from "@zeron/ui/textarea";
import { Toaster, toast } from "@zeron/ui/toast";
import { Tooltip, TooltipProvider } from "@zeron/ui/tooltip";

const SECTIONS = [
  { id: "tokens", label: "Tokens & Surfaces" },
  { id: "buttons", label: "Buttons" },
  { id: "inputs", label: "Inputs & Fields" },
  { id: "selection", label: "Selection" },
  { id: "overlays", label: "Overlays & Command" },
  { id: "tabs", label: "Tabs" },
  { id: "feedback", label: "Feedback & Status" },
  { id: "layout", label: "Data & Layout" },
] as const;

const CONTROL_SIZES = ["xs", "sm", "md", "lg", "xl"] as const;
const BUTTON_VARIANTS = ["primary", "neutral", "destructive", "secondary", "tertiary", "ghost", "link"] as const;
const INPUT_VARIANTS = ["outline", "secondary", "ghost"] as const;
const SELECT_VARIANTS = ["bordered", "borderless", "inspector"] as const;
const ALERT_STATUSES: AlertStatus[] = ["default", "neutral", "info", "success", "warning", "danger"];
const BADGE_STATUSES: BadgeStatus[] = ["neutral", "info", "success", "warning", "danger"];
const BADGE_VARIANTS = ["solid", "strong", "dot", "plain"] as const;
const BADGE_SIZES = ["sm", "md", "lg"] as const;
const TABS_VARIANTS: TabsVariant[] = ["pill", "segment", "underline"];
const TABS_COLORS: TabsColor[] = ["default", "brand", "neutral"];
const NOTICE_TONES: InlineNoticeTone[] = ["neutral", "info", "success", "warning", "danger"];

interface ServiceRow {
  id: string;
  name: string;
  status: BadgeStatus;
  p99: string;
  rpm: string;
}

const SERVICE_ROWS: ServiceRow[] = [
  { id: "svc-1", name: "api-gateway", status: "success", p99: "18.4 ms", rpm: "42,810" },
  { id: "svc-2", name: "auth-worker", status: "info", p99: "24.1 ms", rpm: "15,204" },
  { id: "svc-3", name: "billing-sync", status: "warning", p99: "142.8 ms", rpm: "1,908" },
  { id: "svc-4", name: "webhook-relay", status: "danger", p99: "612.0 ms", rpm: "412" },
];

function KitchenSinkDataTable() {
  const columns = useMemo<ColumnDef<ServiceRow>[]>(
    () => [
      {
        id: "select",
        header: ({ table }) => (
          <Checkbox
            aria-label="Select all rows"
            checked={table.getIsAllPageRowsSelected()}
            indeterminate={table.getIsSomePageRowsSelected() && !table.getIsAllPageRowsSelected()}
            onCheckedChange={(checked) => table.toggleAllPageRowsSelected(checked)}
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            aria-label={`Select ${row.original.name}`}
            checked={row.getIsSelected()}
            onCheckedChange={(checked) => row.toggleSelected(checked)}
          />
        ),
        enableSorting: false,
        enableHiding: false,
        size: 40,
      },
      {
        accessorKey: "name",
        header: ({ column }) => <DataTableColumnHeader column={column} label="Service" />,
        cell: ({ row }) => <span className="font-medium text-fg-default">{row.original.name}</span>,
        meta: { label: "Service", placeholder: "Filter services...", variant: "text" },
      },
      {
        accessorKey: "status",
        header: ({ column }) => <DataTableColumnHeader column={column} label="Status" />,
        cell: ({ row }) => <Badge size="sm" status={row.original.status}>{row.original.status}</Badge>,
        filterFn: (row, id, value: string[]) => !value?.length || value.includes(row.getValue(id)),
        meta: {
          label: "Status",
          variant: "multiSelect",
          options: [
            { label: "success", value: "success" },
            { label: "info", value: "info" },
            { label: "warning", value: "warning" },
            { label: "danger", value: "danger" },
          ],
        },
      },
      {
        accessorKey: "p99",
        header: ({ column }) => <DataTableColumnHeader column={column} label="P99 Latency" />,
        cell: ({ row }) => row.original.p99,
        meta: { label: "P99 Latency" },
      },
      {
        accessorKey: "rpm",
        header: ({ column }) => <DataTableColumnHeader column={column} label="Requests / min" />,
        cell: ({ row }) => <span className="text-fg-default">{row.original.rpm}</span>,
        meta: { label: "Requests / min" },
      },
    ],
    []
  );

  const { table } = useDataTable({
    data: SERVICE_ROWS,
    columns,
    initialState: { pagination: { pageIndex: 0, pageSize: 10 } },
  });

  return (
    <DataTable table={table}>
      <DataTableToolbar table={table} />
    </DataTable>
  );
}

interface GridServiceRow {
  id: string;
  name: string;
  status: string;
  p99Ms: number;
  healthy: boolean;
  updatedAt: string;
}

const INITIAL_GRID_ROWS: GridServiceRow[] = [
  { id: "grid-1", name: "api-gateway", status: "healthy", p99Ms: 18.4, healthy: true, updatedAt: "2026-12-01" },
  { id: "grid-2", name: "auth-worker", status: "deploying", p99Ms: 24.1, healthy: true, updatedAt: "2026-12-01" },
  { id: "grid-3", name: "billing-sync", status: "degraded", p99Ms: 142.8, healthy: false, updatedAt: "2026-11-30" },
  { id: "grid-4", name: "webhook-relay", status: "incident", p99Ms: 612.0, healthy: false, updatedAt: "2026-11-29" },
];

function KitchenSinkDataGrid() {
  const [data, setData] = useState<GridServiceRow[]>(INITIAL_GRID_ROWS);

  const columns = useMemo<ColumnDef<GridServiceRow>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Service",
        minSize: 160,
        meta: { label: "Service", cell: { variant: "short-text" } },
      },
      {
        accessorKey: "status",
        header: "Status",
        minSize: 140,
        meta: {
          label: "Status",
          cell: {
            variant: "select",
            options: [
              { label: "Healthy", value: "healthy", color: "green" },
              { label: "Deploying", value: "deploying", color: "blue" },
              { label: "Degraded", value: "degraded", color: "amber" },
              { label: "Incident", value: "incident", color: "red" },
            ],
          },
        },
      },
      {
        accessorKey: "p99Ms",
        header: "P99 (ms)",
        minSize: 120,
        meta: { label: "P99 (ms)", cell: { variant: "number", min: 0, step: 0.1 } },
      },
      {
        accessorKey: "healthy",
        header: "Active",
        minSize: 96,
        meta: { label: "Active", cell: { variant: "checkbox" } },
      },
      {
        accessorKey: "updatedAt",
        header: "Updated",
        minSize: 136,
        meta: { label: "Updated", cell: { variant: "date" } },
      },
    ],
    []
  );

  const { table, ...grid } = useDataGrid({
    columns,
    data,
    enablePaste: true,
    enableSearch: true,
    getRowId: (row) => row.id,
    onDataChange: setData,
    onRowAdd: () => {
      const nextIndex = data.length + 1;
      setData((prev) => [
        ...prev,
        {
          id: `grid-${Date.now()}`,
          name: `service-${nextIndex}`,
          status: "healthy",
          p99Ms: 12.0,
          healthy: true,
          updatedAt: "2026-12-02",
        },
      ]);
      return { rowIndex: data.length, columnId: "name" };
    },
  });

  return <DataGrid {...grid} table={table} height={260} stretchColumns />;
}

type RadiusPresetId = "sharp" | "compact" | "default" | "soft";
const RADIUS_PRESETS: Record<
  RadiusPresetId,
  { label: string; summary: string; vars: CSSProperties }
> = {
  sharp: {
    label: "Sharp (0px)",
    summary: "lg 0 / xl 0 / 2xl 0 → inner 0px",
    vars: {
      "--radius-sm": "0px",
      "--radius-md": "0px",
      "--radius-lg": "0px",
      "--radius-xl": "0px",
      "--radius-2xl": "0px",
    } as CSSProperties,
  },
  compact: {
    label: "Compact",
    summary: "lg 6 / xl 8 / 2xl 12 → inner 2 / 4 / 8px",
    vars: {
      "--radius-sm": "2px",
      "--radius-md": "4px",
      "--radius-lg": "6px",
      "--radius-xl": "8px",
      "--radius-2xl": "12px",
    } as CSSProperties,
  },
  default: {
    label: "Default",
    summary: "lg 8 / xl 12 / 2xl 16 → inner 4 / 8 / 12px",
    vars: {},
  },
  soft: {
    label: "Soft",
    summary: "lg 12 / xl 16 / 2xl 20 → inner 8 / 12 / 16px",
    vars: {
      "--radius-sm": "6px",
      "--radius-md": "10px",
      "--radius-lg": "12px",
      "--radius-xl": "16px",
      "--radius-2xl": "20px",
    } as CSSProperties,
  },
};

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-20 flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-title font-semibold tracking-tight text-fg-default">{title}</h2>
        <p className="text-label text-fg-muted">{description}</p>
      </div>
      <div className="flex flex-col gap-6 rounded-xl bg-card p-5 shadow-raised">
        {children}
      </div>
    </section>
  );
}

function SubGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="text-label font-medium text-fg-muted">{title}</div>
      {children}
    </div>
  );
}

export function KitchenSinkClient() {
  const { theme, setTheme } = useThemeContext();
  const PlusIcon = useIcon("plus");
  const SearchIcon = useIcon("search");
  const BellIcon = useIcon("bell");
  const InfoIcon = useIcon("info");
  const CheckIcon = useIcon("check");
  const ShieldIcon = useIcon("shield");
  const ErrorIcon = useIcon("circle-x");
  const SettingsIcon = useIcon("settings");

  const [selectValue, setSelectValue] = useState("linear");
  const [checkedA, setCheckedA] = useState(true);
  const [checkedB, setCheckedB] = useState(false);
  const [switchA, setSwitchA] = useState(true);
  const [switchB, setSwitchB] = useState(false);
  const [radioValue, setRadioValue] = useState("pro");
  const [commandOpen, setCommandOpen] = useState(false);
  const [dropdownChoice, setDropdownChoice] = useState("active");
  const [sliderValue, setSliderValue] = useState<number>(60);
  const [radiusPreset, setRadiusPreset] = useState<RadiusPresetId>("default");

  const alertIcons: Record<AlertStatus, typeof BellIcon> = {
    default: BellIcon,
    neutral: InfoIcon,
    info: InfoIcon,
    success: CheckIcon,
    warning: ShieldIcon,
    danger: ErrorIcon,
  };

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-surface-base text-fg-default">
        <Toaster position="bottom-right" />

        {/* Sticky Header */}
        <header className="sticky top-0 z-raised border-b border-border bg-surface-floating/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-3">
            <div className="flex items-center gap-2.5">
              <span className="text-subtitle font-semibold tracking-tight text-fg-default">
                Zeron UI Kitchen Sink
              </span>
              <Badge size="sm" status="warning" variant="solid">
                Internal Only
              </Badge>
            </div>

            <nav className="flex flex-wrap items-center gap-1">
              {SECTIONS.map((section) => (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  className="rounded-md px-2 py-1 text-label font-medium text-fg-muted transition-colors duration-fast hover:bg-hover hover:text-fg-default"
                >
                  {section.label}
                </a>
              ))}
            </nav>

            <ButtonGroup>
              {(["light", "dark", "system"] as const).map((mode) => (
                <Button
                  key={mode}
                  size="xs"
                  variant={theme === mode ? "primary" : "tertiary"}
                  onClick={() => setTheme(mode)}
                >
                  {mode}
                </Button>
              ))}
            </ButtonGroup>
          </div>
        </header>

        {/* Main Content */}
        <main className="mx-auto flex max-w-7xl flex-col gap-10 px-6 py-8">
          {/* 1. Tokens & Surfaces */}
          <Section
            id="tokens"
            title="1. Surfaces, Shadows & Typography"
            description="验证暗色模式单调表面层级（base < raised < floating < overlay < top）、边光阴影与全量字号标尺。"
          >
            <SubGroup title="Surface Elevation Ladder">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-5">
                {[
                  { name: "surface-base", meta: "0.5px hairline · canvas", cls: "border-hairline border-border bg-surface-base" },
                  { name: "surface-raised", meta: "shadow-raised (0.5px edge)", cls: "bg-surface-raised shadow-raised" },
                  { name: "surface-floating", meta: "shadow-floating (0.5px edge)", cls: "bg-surface-floating shadow-floating" },
                  { name: "surface-overlay", meta: "shadow-overlay (0.5px edge)", cls: "bg-surface-overlay shadow-overlay" },
                  { name: "surface-top", meta: "0.5px hairline + drop", cls: "border-hairline border-border bg-surface-top shadow-floating-drop" },
                ].map((surface) => (
                  <div
                    key={surface.name}
                    className={`flex flex-col justify-between gap-4 rounded-xl p-4 ${surface.cls}`}
                  >
                    <span className="text-label font-medium text-fg-default">{surface.name}</span>
                    <span className="text-micro text-fg-subtle">{surface.meta}</span>
                  </div>
                ))}
              </div>
            </SubGroup>

            <SubGroup title="Typography Scale">
              <div className="flex flex-col gap-2 rounded-lg border border-border bg-surface-base p-4">
                <div className="text-micro text-fg-muted">micro (11px/16px) — Kbd, metadata & badges</div>
                <div className="text-label text-fg-muted">label (12px/16px) — Field labels & compact controls</div>
                <div className="text-ui text-fg-default">ui (13px/18px) — High-density Linear workspace list & sidebar</div>
                <div className="font-mono text-code text-fg-default">code (13px/24px) — const ratio = 4.5;</div>
                <div className="text-body text-fg-default">body (14px/20px) — Default prose & form values</div>
                <div className="text-subtitle font-semibold text-fg-default">subtitle (15px/22px) — Dialog & section titles</div>
                <div className="text-title font-semibold text-fg-default">title (18px/26px) — Panel heading</div>
                <div className="text-heading font-semibold text-fg-default">heading (24px/32px) — Page heading</div>
                <div className="text-display font-semibold tabular-nums text-fg-default">display (40px) — 12,840.50</div>
              </div>
            </SubGroup>

            <SubGroup title="Concentric Radius Live Demo (R_inner = max(0, R_outer - padding))">
              <div className="flex flex-col gap-4 rounded-xl border-hairline border-border bg-surface-base p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <ButtonGroup>
                    {(Object.keys(RADIUS_PRESETS) as RadiusPresetId[]).map((presetKey) => (
                      <Button
                        key={presetKey}
                        size="xs"
                        variant={radiusPreset === presetKey ? "primary" : "tertiary"}
                        onClick={() => setRadiusPreset(presetKey)}
                      >
                        {RADIUS_PRESETS[presetKey].label}
                      </Button>
                    ))}
                  </ButtonGroup>
                  <span className="font-mono text-micro text-fg-muted">
                    {RADIUS_PRESETS[radiusPreset].summary}
                  </span>
                </div>

                <div
                  style={RADIUS_PRESETS[radiusPreset].vars}
                  className="grid grid-cols-1 gap-4 lg:grid-cols-2"
                >
                  <Container>
                    <ContainerHeader className="py-1">
                      <span className="text-label font-medium text-fg-default">
                        concentric-2xl → ContainerBody
                      </span>
                      <Badge size="sm" status="neutral">2xl - 4px</Badge>
                    </ContainerHeader>
                    <ContainerBody className="flex flex-col gap-3 p-3">
                      <Tabs variant="pill" color="default" defaultValue="live">
                        <TabsList>
                          <TabItem value="live" label="concentric-xl" />
                          <TabItem value="calc" label="CSS calc()" />
                          <TabItem value="zero" label="Zero JS" />
                        </TabsList>
                      </Tabs>
                      <div className="flex flex-wrap items-center gap-2">
                        <InlineNotice variant="subtle" badge="concentric-lg">
                          <InlineNoticeContent>Badge auto-derives inner radius</InlineNoticeContent>
                        </InlineNotice>
                        <InlineNotice variant="emphasized" tone="info" badge="Info">
                          <InlineNoticeContent>Stays concentric at any theme radius</InlineNoticeContent>
                        </InlineNotice>
                      </div>
                    </ContainerBody>
                  </Container>

                  <div className="overflow-hidden rounded-xl border-hairline border-border bg-surface-floating shadow-floating-drop">
                    <Command>
                      <CommandInput placeholder="concentric-xl → CommandItem..." />
                      <CommandList>
                        <CommandGroup heading="Dynamic Inner Radius">
                          <CommandItem><PlusIcon /><span>New Concentric Surface</span></CommandItem>
                          <CommandItem><SettingsIcon /><span>Override --radius-* Theme</span></CommandItem>
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </div>
                </div>
              </div>
            </SubGroup>
          </Section>

          {/* 2. Buttons */}
          <Section
            id="buttons"
            title="2. Button & ButtonGroup"
            description="覆盖 7 种变体 + 警告态（warning）× 5 种尺寸 × 全交互状态与 ButtonGroup 组合。"
          >
            <SubGroup title="All Variants & Warning × States">
              <div className="flex flex-col gap-3">
                {BUTTON_VARIANTS.map((variant) => (
                  <div key={variant} className="flex flex-wrap items-center gap-2.5">
                    <span className="w-28 text-label text-fg-muted">{variant}</span>
                    <Button variant={variant}>Default</Button>
                    <Button variant={variant} leadingIcon={PlusIcon}>Leading</Button>
                    <Button variant={variant} trailingIcon={CheckIcon}>Trailing</Button>
                    <Button variant={variant} active>Active</Button>
                    <Button variant={variant} loading>Loading</Button>
                    <Button variant={variant} disabled>Disabled</Button>
                    <Button variant={variant} iconOnly aria-label={`${variant} icon`}>
                      <PlusIcon size={16} />
                    </Button>
                  </div>
                ))}
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="w-28 text-label text-fg-muted">warning</span>
                  <Button tone="warning">Default</Button>
                  <Button tone="warning" leadingIcon={ShieldIcon}>Leading</Button>
                  <Button tone="warning" trailingIcon={CheckIcon}>Trailing</Button>
                  <Button tone="warning" active>Active</Button>
                  <Button tone="warning" loading>Loading</Button>
                  <Button tone="warning" disabled>Disabled</Button>
                  <Button tone="warning" iconOnly aria-label="warning icon">
                    <ShieldIcon size={16} />
                  </Button>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <span className="w-28 text-label text-fg-muted">dashed</span>
                  <Button variant="tertiary" dashed leadingIcon={PlusIcon}>Dashed Filter</Button>
                  <Button variant="tertiary" dashed size="sm" leadingIcon={PlusIcon}>Add Rule</Button>
                  <Button variant="tertiary" dashed disabled leadingIcon={PlusIcon}>Disabled Dashed</Button>
                </div>
              </div>
            </SubGroup>

            <SubGroup title="All Control Sizes (xs → xl)">
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="w-28 text-label text-fg-muted">primary</span>
                  {CONTROL_SIZES.map((size) => (
                    <Button key={size} size={size} variant="primary" leadingIcon={PlusIcon}>
                      Size {size}
                    </Button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="w-28 text-label text-fg-muted">tertiary</span>
                  {CONTROL_SIZES.map((size) => (
                    <Button key={`t-${size}`} size={size} variant="tertiary">
                      Size {size}
                    </Button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="w-28 text-label text-fg-muted">warning</span>
                  {CONTROL_SIZES.map((size) => (
                    <Button key={`w-${size}`} size={size} tone="warning" leadingIcon={ShieldIcon}>
                      Size {size}
                    </Button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="w-28 text-label text-fg-muted">iconOnly</span>
                  {CONTROL_SIZES.map((size) => (
                    <Button key={`i-${size}`} size={size} variant="tertiary" iconOnly aria-label={`icon ${size}`}>
                      <PlusIcon size={16} />
                    </Button>
                  ))}
                </div>
              </div>
            </SubGroup>

            <SubGroup title="ButtonGroup (Horizontal / Split / Text / Vertical)">
              <div className="flex flex-wrap items-center gap-4">
                <ButtonGroup>
                  <Button variant="tertiary" size="sm">Day</Button>
                  <Button variant="tertiary" size="sm" active>Week</Button>
                  <Button variant="tertiary" size="sm">Month</Button>
                </ButtonGroup>
                <ButtonGroup>
                  <Button variant="primary" size="sm">Deploy</Button>
                  <ButtonGroupSeparator />
                  <Button variant="primary" size="sm" iconOnly aria-label="Deploy options">
                    <SettingsIcon size={14} />
                  </Button>
                </ButtonGroup>
                <ButtonGroup>
                  <ButtonGroupText className="text-label">Region</ButtonGroupText>
                  <Button variant="tertiary" size="md">us-east-1</Button>
                </ButtonGroup>
                <ButtonGroup orientation="vertical">
                  <Button variant="tertiary" size="xs">Top</Button>
                  <Button variant="tertiary" size="xs" active>Middle</Button>
                  <Button variant="tertiary" size="xs">Bottom</Button>
                </ButtonGroup>
              </div>
            </SubGroup>
          </Section>

          {/* 3. Inputs & Fields */}
          <Section
            id="inputs"
            title="3. Input, Textarea, Field & InputCopy"
            description="验证 Input 变体/尺寸/阴影与 Select 对齐、2px Focus Ring、aria-invalid 单光晕与 Field 零缩进网格。"
          >
            <SubGroup title="Input Variants × States">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {INPUT_VARIANTS.map((variant) => (
                  <div key={variant} className="flex flex-col gap-2">
                    <span className="text-label text-fg-muted">variant=&quot;{variant}&quot;</span>
                    <Input variant={variant} placeholder={`Enter ${variant} value...`} />
                    <Input variant={variant} aria-invalid="true" defaultValue="Invalid value" />
                    <Input variant={variant} disabled defaultValue="Disabled value" />
                  </div>
                ))}
              </div>
            </SubGroup>

            <SubGroup title="Input Sizes (xs → xl)">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
                {CONTROL_SIZES.map((size) => (
                  <Input key={size} size={size} placeholder={`size=${size}`} />
                ))}
              </div>
            </SubGroup>

            <SubGroup title="Textarea Variants & Densities">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <Textarea variant="outline" density="compact" rows={2} placeholder="Outline compact..." />
                <Textarea variant="secondary" density="regular" rows={2} placeholder="Secondary regular..." />
                <Textarea variant="outline" density="comfortable" rows={2} aria-invalid="true" defaultValue="Invalid textarea content" />
              </div>
            </SubGroup>

            <SubGroup title="Field Composition & InputCopy (px-0 left-axis alignment)">
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <Fieldset>
                  <FieldsetLegend>Workspace Identity</FieldsetLegend>
                  <FieldGroup>
                    <Field>
                      <FieldLabel>Project Slug</FieldLabel>
                      <Input defaultValue="zeron-linear-review" />
                      <FieldDescription>Used in API endpoints and deployment URLs.</FieldDescription>
                    </Field>
                    <Field invalid>
                      <FieldLabel>Webhook URL</FieldLabel>
                      <Input aria-invalid="true" defaultValue="http://invalid-url" />
                      <FieldError match>Must start with https://</FieldError>
                    </Field>
                  </FieldGroup>
                </Fieldset>
                <div className="flex flex-col gap-3">
                  <Field>
                    <FieldLabel>API Token (InputCopy)</FieldLabel>
                    <InputCopy value="zn_live_9f8a7c6b5e4d3a2c1b0f" />
                    <FieldDescription>Click to copy token to clipboard.</FieldDescription>
                  </Field>
                  <Field>
                    <FieldLabel>Search Filter (InputGroup — aligned with Input)</FieldLabel>
                    <InputGroup>
                      <InputGroupAddon>
                        <SearchIcon />
                      </InputGroupAddon>
                      <InputGroupInput placeholder="Filter workspace resources..." />
                      <InputGroupAddon align="inline-end">
                        <Kbd>⌘F</Kbd>
                      </InputGroupAddon>
                    </InputGroup>
                  </Field>
                </div>
              </div>
            </SubGroup>
          </Section>

          {/* 4. Selection Controls */}
          <Section
            id="selection"
            title="4. Select, Checkbox, RadioGroup & Switch"
            description="验证 Select 零延迟即时关闭、Checkbox 16px/4px 方角、Radio 16px 圆形、Switch 暗色白色滑块。"
          >
            <SubGroup title="Select Variants & Sizes">
              <div className="flex flex-wrap items-start gap-3">
                {SELECT_VARIANTS.map((variant) => (
                  <Select key={variant} value={selectValue} onValueChange={setSelectValue}>
                    <SelectTrigger variant={variant} icon={SearchIcon} placeholder="Select preset">
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="linear">Linear High-Density</SelectItem>
                      <SelectItem value="compact">Compact Workspace</SelectItem>
                      <SelectItem value="comfortable">Comfortable Docs</SelectItem>
                    </SelectContent>
                  </Select>
                ))}
                <Select value={selectValue} onValueChange={setSelectValue}>
                  <SelectTrigger error="Selection required" placeholder="With error" />
                  <SelectContent>
                    <SelectItem value="linear">Linear High-Density</SelectItem>
                    <SelectItem value="compact">Compact Workspace</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {CONTROL_SIZES.map((size) => (
                  <Select key={size} size={size} value={selectValue} onValueChange={setSelectValue}>
                    <SelectTrigger placeholder={`Size ${size}`} />
                    <SelectContent>
                      <SelectItem value="linear">Size {size}</SelectItem>
                      <SelectItem value="compact">Option B</SelectItem>
                    </SelectContent>
                  </Select>
                ))}
              </div>
            </SubGroup>

            <SubGroup title="Checkbox, RadioGroup & Switch">
              <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                <div className="flex flex-col gap-3">
                  <span className="text-label text-fg-muted">Checkbox (16px, rounded-sm)</span>
                  <label className="flex items-center gap-2 text-body">
                    <Checkbox checked={checkedA} onCheckedChange={(v) => setCheckedA(Boolean(v))} />
                    Checked
                  </label>
                  <label className="flex items-center gap-2 text-body">
                    <Checkbox checked={checkedB} onCheckedChange={(v) => setCheckedB(Boolean(v))} />
                    Unchecked
                  </label>
                  <label className="flex items-center gap-2 text-body">
                    <Checkbox checked="indeterminate" />
                    Indeterminate
                  </label>
                  <label className="flex items-center gap-2 text-body">
                    <Checkbox aria-invalid="true" />
                    Invalid
                  </label>
                  <label className="flex items-center gap-2 text-body text-fg-muted">
                    <Checkbox checked disabled />
                    Disabled
                  </label>
                </div>

                <div className="flex flex-col gap-3">
                  <span className="text-label text-fg-muted">RadioGroup (16px, rounded-full)</span>
                  <RadioGroup value={radioValue} onValueChange={setRadioValue} className="flex flex-col gap-2.5">
                    <label className="flex items-center gap-2 text-body">
                      <RadioGroupItem value="starter" />
                      Starter Plan
                    </label>
                    <label className="flex items-center gap-2 text-body">
                      <RadioGroupItem value="pro" />
                      Pro Workspace
                    </label>
                    <label className="flex items-center gap-2 text-body text-fg-muted">
                      <RadioGroupItem value="enterprise" disabled />
                      Enterprise (Disabled)
                    </label>
                  </RadioGroup>
                </div>

                <div className="flex flex-col gap-1">
                  <span className="text-label text-fg-muted">Switch (White thumb in dark mode)</span>
                  <Switch label="Auto-deploy previews" checked={switchA} onCheckedChange={setSwitchA} />
                  <Switch label="Strict focus ring mode" checked={switchB} onCheckedChange={setSwitchB} />
                  <Switch label="Disabled switch" checked disabled />
                </div>
              </div>
              <div className="max-w-sm pt-2">
                <Slider
                  label="Concurrency Limit"
                  value={sliderValue}
                  onChange={(v) => setSliderValue(typeof v === "number" ? v : v[0])}
                  min={0}
                  max={100}
                />
              </div>
            </SubGroup>
          </Section>

          {/* 5. Overlays & Command */}
          <Section
            id="overlays"
            title="5. Dialog, Popover, Dropdown, Tooltip & Command (⌘K)"
            description="验证居中 Dialog 内部滚动、Tooltip z-tooltip 顶层防遮挡、Dropdown GPU 悬浮追踪与 CommandDialog 结构。"
          >
            <div className="flex flex-wrap items-center gap-3">
              {(["sm", "md", "lg", "xl"] as const).map((size) => (
                <Dialog key={size}>
                  <DialogTrigger render={<Button variant="tertiary" size="sm">Dialog {size}</Button>} />
                  <DialogContent size={size}>
                    <DialogHeader>
                      <DialogTitle>Dialog Size: {size.toUpperCase()} — Long Title Overlap Check</DialogTitle>
                      <DialogDescription>
                        居中弹窗现在具备最大高度滚动限制与右侧 pr-8 留白，并可在内部安全悬停 Tooltip。
                      </DialogDescription>
                    </DialogHeader>
                    <div className="flex flex-col gap-3 py-2">
                      <Tooltip content="Tooltip inside Dialog uses z-tooltip (60)">
                        <Button variant="secondary" size="sm" className="w-fit">
                          Hover Tooltip Inside Dialog
                        </Button>
                      </Tooltip>
                      <Input placeholder="Focus inside dialog..." />
                    </div>
                    <DialogFooter>
                      <DialogClose render={<Button variant="tertiary">Cancel</Button>} />
                      <DialogClose render={<Button variant="primary">Confirm</Button>} />
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              ))}

              <Dialog>
                <DialogTrigger render={<Button variant="tertiary" size="sm">Right Drawer</Button>} />
                <DialogContent placement="right" size="md">
                  <DialogHeader>
                    <DialogTitle>Inspector Drawer</DialogTitle>
                    <DialogDescription>Edge-docked dialog panel.</DialogDescription>
                  </DialogHeader>
                  <p className="text-body text-fg-muted">Inspect properties and metadata here.</p>
                </DialogContent>
              </Dialog>

              <Popover>
                <PopoverTrigger render={<Button variant="tertiary" size="sm">Popover (offset 6)</Button>} />
                <PopoverContent className="w-64 p-3">
                  <div className="flex flex-col gap-2">
                    <div className="text-label font-medium text-fg-default">Quick Filter</div>
                    <Input size="sm" placeholder="Filter items..." />
                  </div>
                </PopoverContent>
              </Popover>

              <DropdownMenu>
                <DropdownTrigger render={<Button variant="tertiary" size="sm" leadingIcon={SettingsIcon}>Dropdown Menu</Button>} />
                <DropdownContent>
                  <MenuItem
                    index={0}
                    icon={CheckIcon}
                    label="Active Items"
                    checked={dropdownChoice === "active"}
                    onSelect={() => setDropdownChoice("active")}
                  />
                  <MenuItem
                    index={1}
                    icon={BellIcon}
                    label="Archived Items"
                    checked={dropdownChoice === "archived"}
                    onSelect={() => setDropdownChoice("archived")}
                  />
                  <MenuItem index={2} icon={ErrorIcon} label="Disabled Action" disabled />
                </DropdownContent>
              </DropdownMenu>

              <Tooltip content="Dark mode uses elevated surface-top + crisp border">
                <Button variant="secondary" size="sm">Hover Tooltip</Button>
              </Tooltip>

              <Button variant="primary" size="sm" leadingIcon={SearchIcon} onClick={() => setCommandOpen(true)}>
                Open Command ⌘K
              </Button>
            </div>

            <CommandDialog open={commandOpen} onOpenChange={setCommandOpen}>
              <CommandInput placeholder="Type a command or search..." />
              <CommandList>
                <CommandEmpty>No results found.</CommandEmpty>
                <CommandGroup heading="Workspace Actions">
                  <CommandItem onSelect={() => setCommandOpen(false)}>
                    <PlusIcon />
                    <span>Create New Issue</span>
                  </CommandItem>
                  <CommandItem onSelect={() => setCommandOpen(false)}>
                    <SettingsIcon />
                    <span>Open Workspace Settings</span>
                  </CommandItem>
                </CommandGroup>
                <CommandSeparator />
                <CommandGroup heading="Theme">
                  <CommandItem onSelect={() => { setTheme("dark"); setCommandOpen(false); }}>
                    <span>Switch to Dark Mode</span>
                  </CommandItem>
                  <CommandItem onSelect={() => { setTheme("light"); setCommandOpen(false); }}>
                    <span>Switch to Light Mode</span>
                  </CommandItem>
                </CommandGroup>
              </CommandList>
            </CommandDialog>

            <SubGroup title="Inline Command Surface">
              <div className="max-w-md overflow-hidden rounded-xl border-hairline border-border bg-surface-floating shadow-floating-drop">
                <Command>
                  <CommandInput placeholder="Inline command search..." />
                  <CommandList>
                    <CommandGroup heading="Suggestions">
                      <CommandItem><PlusIcon /><span>New Deployment</span></CommandItem>
                      <CommandItem><SearchIcon /><span>Search Logs</span></CommandItem>
                    </CommandGroup>
                  </CommandList>
                </Command>
              </div>
            </SubGroup>
          </Section>

          {/* 6. Tabs, Breadcrumb & Accordion */}
          <Section
            id="tabs"
            title="6. Tabs, Breadcrumb & Accordion"
            description="验证 Tabs 默认中性抬升面、brand 高对比 primary-action、Breadcrumb 2px 焦点环与 Accordion。"
          >
            <SubGroup title="Breadcrumb">
              <Breadcrumb>
                <BreadcrumbList>
                  <BreadcrumbItem>
                    <BreadcrumbLink href="#tokens">Workspace</BreadcrumbLink>
                  </BreadcrumbItem>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    <BreadcrumbLink href="#buttons">Design System</BreadcrumbLink>
                  </BreadcrumbItem>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    <BreadcrumbPage>Kitchen Sink</BreadcrumbPage>
                  </BreadcrumbItem>
                </BreadcrumbList>
              </Breadcrumb>
            </SubGroup>

            <SubGroup title="Tabs (pill / segment / underline × default / brand / neutral)">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {TABS_VARIANTS.map((variant) => (
                <div key={variant} className="flex flex-col gap-4">
                  <span className="text-label font-medium text-fg-muted">variant=&quot;{variant}&quot;</span>
                  {TABS_COLORS.map((color) => (
                    <Tabs key={`${variant}-${color}`} variant={variant} color={color} defaultValue="overview">
                      <TabsList>
                        <TabItem value="overview" label="Overview" />
                        <TabItem value="metrics" label="Metrics" badge={12} />
                        <TabItem value="settings" label="Settings" />
                      </TabsList>
                      <TabPanel value="overview" className="pt-2 text-label text-fg-muted">
                        {variant} / {color}
                      </TabPanel>
                      <TabPanel value="metrics" className="pt-2 text-label text-fg-muted">
                        Metrics panel
                      </TabPanel>
                      <TabPanel value="settings" className="pt-2 text-label text-fg-muted">
                        Settings panel
                      </TabPanel>
                    </Tabs>
                  ))}
                </div>
              ))}
            </div>
            </SubGroup>

            <SubGroup title="Accordion">
              <Accordion defaultValue={["elevation"]} className="max-w-xl">
                <AccordionItem value="elevation">
                  <AccordionTrigger>Surface Elevation & Hairlines</AccordionTrigger>
                  <AccordionContent>
                    Dark surfaces rise monotonically from base to top with 0.5px hairline edges.
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="focus">
                  <AccordionTrigger>Unified 2px Focus Ring Contract</AccordionTrigger>
                  <AccordionContent>
                    Interactive controls and form fields share consistent keyboard focus indicators.
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </SubGroup>
          </Section>

          {/* 7. Feedback & Status */}
          <Section
            id="feedback"
            title="7. Alert, InlineNotice, Badge, Toast, Kbd, Avatar & Skeleton"
            description="验证 Alert 补齐 success 6 态、Toast 补齐 warning/danger、Badge 按尺寸圆角与图标缩放、Kbd 4px 键帽。"
          >
            <SubGroup title="Alert (All 6 Statuses)">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {ALERT_STATUSES.map((status) => {
                  const Icon = alertIcons[status];
                  return (
                    <Alert key={status} status={status}>
                      <AlertIcon>
                        <Icon size={16} strokeWidth={1.75} />
                      </AlertIcon>
                      <AlertTitle>Alert status: {status}</AlertTitle>
                      <AlertDescription>
                        Supporting context copy with balanced secondary contrast.
                      </AlertDescription>
                      <AlertAction>
                        <Button size="xs" variant="tertiary">Action</Button>
                      </AlertAction>
                    </Alert>
                  );
                })}
              </div>
            </SubGroup>

            <SubGroup title="InlineNotice (always paired with status Badge)">
              <div className="flex flex-wrap items-center gap-2">
                <InlineNotice variant="subtle">
                  <Badge size="sm" status="info">Beta</Badge>
                  <InlineNoticeContent>Subtle with explicit status Badge</InlineNoticeContent>
                </InlineNotice>
                <InlineNotice variant="subtle" badge="Note">
                  <InlineNoticeContent>Subtle via badge prop</InlineNoticeContent>
                </InlineNotice>
                {NOTICE_TONES.map((tone) => (
                  <InlineNotice key={tone} variant="emphasized" tone={tone}>
                    <Badge size="sm" variant="strong" status={tone}>
                      {tone}
                    </Badge>
                    <InlineNoticeContent>Emphasized {tone} notice</InlineNoticeContent>
                  </InlineNotice>
                ))}
              </div>
            </SubGroup>

            <SubGroup title="Badge (4 Variants × 5 Statuses × 3 Sizes)">
              <div className="flex flex-col gap-3">
                {BADGE_VARIANTS.map((variant) => (
                  <div key={variant} className="flex flex-wrap items-center gap-2">
                    <span className="w-16 text-label text-fg-muted">{variant}</span>
                    {BADGE_STATUSES.map((status) => (
                      <Badge key={`${variant}-${status}`} variant={variant} status={status}>
                        {status}
                      </Badge>
                    ))}
                  </div>
                ))}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="w-16 text-label text-fg-muted">sizes</span>
                  {BADGE_SIZES.map((size) => (
                    <Badge
                      key={size}
                      size={size}
                      status="success"
                      leadingIcon={<CheckIcon />}
                    >
                      Size {size}
                    </Badge>
                  ))}
                </div>
              </div>
            </SubGroup>

            <SubGroup title="Toast Triggers (6 Statuses)">
              <div className="flex flex-wrap items-center gap-2">
                {(["neutral", "info", "loading", "success", "warning", "danger"] as const).map((status) => (
                  <Button
                    key={status}
                    size="sm"
                    variant="tertiary"
                    onClick={() =>
                      toast(`Toast: ${status}`, {
                        status,
                        description: `Triggered ${status} notification preview.`,
                      })
                    }
                  >
                    Toast {status}
                  </Button>
                ))}
              </div>
            </SubGroup>

            <SubGroup title="Kbd, Avatar & Skeleton">
              <div className="flex flex-wrap items-center gap-6">
                <KbdGroup>
                  <Kbd>⌘</Kbd>
                  <Kbd>K</Kbd>
                </KbdGroup>
                <KbdGroup>
                  <Kbd>⇧</Kbd>
                  <Kbd>⌘</Kbd>
                  <Kbd>P</Kbd>
                </KbdGroup>
                <Separator orientation="vertical" className="h-5" />
                <div className="flex items-center gap-2">
                  <Avatar size="sm"><AvatarFallback>SM</AvatarFallback></Avatar>
                  <Avatar size="md"><AvatarFallback>MD</AvatarFallback></Avatar>
                  <Avatar size="lg" shape="rounded"><AvatarFallback>LG</AvatarFallback></Avatar>
                </div>
                <Separator orientation="vertical" className="h-5" />
                <div className="flex items-center gap-2">
                  <Skeleton className="size-8 rounded-full" />
                  <div className="flex flex-col gap-1.5">
                    <Skeleton className="h-3 w-28" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                </div>
              </div>
            </SubGroup>
          </Section>

          {/* 8. Data & Layout */}
          <Section
            id="layout"
            title="8. Table, DataTable, DataGrid, Card, Container & PageLayout"
            description="验证 Table、DataTable 与 DataGrid 视觉一致性，以及 Container 同心圆角与 PageTitle。"
          >
            <SubGroup title="Table (bordered, md — aligned with DataTable)">
              <Table variant="bordered" size="md">
                <TableHeader>
                  <TableRow>
                    <TableHead>Service</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">P99 Latency</TableHead>
                    <TableHead className="text-right">Requests / min</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {SERVICE_ROWS.map((row, idx) => (
                    <TableRow key={row.id} index={idx}>
                      <TableCell className="font-medium text-fg-default">{row.name}</TableCell>
                      <TableCell>
                        <Badge size="sm" status={row.status}>{row.status}</Badge>
                      </TableCell>
                      <TableCell className="text-right">{row.p99}</TableCell>
                      <TableCell className="text-right text-fg-default">{row.rpm}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </SubGroup>

            <SubGroup title="DataTable (baseline — toolbar, selection, sorting & pagination)">
              <KitchenSinkDataTable />
            </SubGroup>

            <SubGroup title="DataGrid (editable spreadsheet grid — text, select, number, checkbox & date)">
              <KitchenSinkDataGrid />
            </SubGroup>

            <SubGroup title="CardGroup (separated & outlined)">
              <CardGroup columns={3} separated border="outlined">
                {["Design Tokens", "Form Controls", "Overlay Surfaces"].map((item) => (
                  <Card key={item}>
                    <CardHeader>
                      <CardTitle>{item}</CardTitle>
                      <CardDescription>Linear-aligned surface & contrast check.</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <p className="text-label text-fg-muted">Hover across cards to verify proximity highlight.</p>
                    </CardContent>
                    <CardFooter>
                      <Button size="xs" variant="ghost">Inspect</Button>
                    </CardFooter>
                  </Card>
                ))}
              </CardGroup>
            </SubGroup>

            <SubGroup title="Container (concentric rounded-2xl p-1 + rounded-xl)">
              <Container>
                <ContainerHeader className="py-1.5">
                  <span className="text-label font-medium text-fg-default">Raised Container Shell</span>
                  <Badge size="sm" status="neutral">Concentric 16px / 12px</Badge>
                </ContainerHeader>
                <ContainerBody>
                  <p className="text-body text-fg-muted">
                    Inner ContainerBody now sits on a strictly brighter floating surface in dark mode.
                  </p>
                </ContainerBody>
                <ContainerFooter>
                  <Button size="xs" variant="tertiary">Reset</Button>
                  <Button size="xs" variant="primary">Apply</Button>
                </ContainerFooter>
              </Container>
            </SubGroup>

            <SubGroup title="PageLayout & PageTitle (compact vs heading + truncate safety)">
              <div className="rounded-xl border border-border bg-surface-base p-2">
                <PageLayout gutter="default">
                  <PageHeader>
                    <PageHeaderContent icon={SettingsIcon}>
                      <PageTitle className="truncate">Compact PageTitle with truncate class</PageTitle>
                    </PageHeaderContent>
                    <Button size="xs" variant="primary">New Item</Button>
                  </PageHeader>
                  <PageContent>
                    <PageBody className="flex flex-col gap-2 p-4">
                      <PageTitle size="heading">Explicit Heading Size PageTitle</PageTitle>
                      <p className="text-label text-fg-muted">
                        Passing utility classes like truncate no longer mutates PageTitle font size.
                      </p>
                    </PageBody>
                  </PageContent>
                </PageLayout>
              </div>
            </SubGroup>
          </Section>
        </main>
      </div>
    </TooltipProvider>
  );
}
