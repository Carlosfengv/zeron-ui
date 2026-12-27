import { createTranslator, type AbstractIntlMessages } from "next-intl";
import type { AppLocale } from "@/app/_i18n/routing";
import { loadPageMessages } from "@docs/i18n/content-loaders.generated";
import { DeferredDataGridDemo } from "@docs/components/shell/site/deferred-data-grid-demo";
import { ComponentPreview } from "@docs/components/content/ComponentPreview";
import { VariantPlayground } from "@docs/components/playground/variant-playground";
import { DocPage, DocSection } from "@docs/components/content/DocPage";
import { PropsTable, type PropDef } from "@docs/components/content/PropsTable";

const exampleCode = `import type { ColumnDef } from "@tanstack/react-table";
import { DataGrid, useDataGrid } from "@zeron/ui/data-grid";

const columns: ColumnDef<Release>[] = [
  {
    accessorKey: "title",
    header: "Title",
    meta: { cell: { variant: "short-text" } },
  },
  {
    accessorKey: "status",
    header: "Status",
    meta: {
      cell: {
        variant: "select",
        options: [
          { label: "Planned", value: "planned", color: "gray" },
          { label: "Active", value: "active", color: "blue" },
        ],
      },
    },
  },
];

function ReleaseGrid() {
  const [data, setData] = useState(initialReleases);
  const { table, ...grid } = useDataGrid({
    columns,
    data,
    enablePaste: true,
    enableSearch: true,
    getRowId: (row) => row.id,
    onDataChange: setData,
  });

  return <DataGrid {...grid} table={table} height={360} />;
}`;

function getGridProps(t: (key: string) => string): PropDef[] {
  return [
    { name: "table", type: "Table<TData>", description: t("tableDescription") },
    { name: "height", type: "number", default: "600", description: t("heightDescription") },
    { name: "dir", type: '"ltr" | "rtl"', default: '"ltr"', description: t("directionDescription") },
    { name: "stretchColumns", type: "boolean", default: "false", description: t("stretchColumnsDescription") },
  ];
}

function getHookProps(t: (key: string) => string): PropDef[] {
  return [
    { name: "data", type: "TData[]", description: t("dataDescription") },
    { name: "columns", type: "ColumnDef<TData>[]", description: t("columnsDescription") },
    { name: "onDataChange", type: "(data: TData[]) => void", description: t("dataChangeDescription") },
    { name: "onRowAdd", type: "() => CellPosition | void", description: t("rowAddDescription") },
    { name: "enablePaste", type: "boolean", default: "false", description: t("pasteDescription") },
    { name: "readOnly", type: "boolean", default: "false", description: t("readOnlyDescription") },
    { name: "interactionRef", type: "RefObject<HTMLElement | null>", description: t("interactionRefDescription") },
    { name: "rowHeight", type: '"short" | "medium" | "tall" | "extra-tall"', default: '"short"', description: t("rowHeightDescription") },
    { name: "initialState", type: "InitialTableState", description: t("initialStateDescription") },
  ];
}

function getCellMetaProps(t: (key: string) => string): PropDef[] {
  return [
    { name: "variant", type: '"short-text" | "long-text" | "number" | "select" | "multi-select" | "checkbox" | "date" | "url" | "file"', description: t("cellVariantDescription") },
    { name: "options", type: "CellSelectOption[]", description: t("optionsDescription") },
    { name: "column.meta.leading", type: "(row: TData) => ReactNode", description: t("leadingDescription") },
    { name: "hideProtocol", type: "boolean (url)", default: "false", description: t("hideProtocolDescription") },
    { name: "min / max", type: "number", description: t("boundsDescription") },
    { name: "readOnly", type: "boolean", default: "false", description: t("columnReadOnlyDescription") },
  ];
}

export default async function DataGridDoc({ locale }: { locale: AppLocale }) {
  const messages = await loadPageMessages(locale, "components/data-grid");
  const t = createTranslator({ locale, messages: messages as AbstractIntlMessages, namespace: "dataGrid" });
  const common = createTranslator({ locale, messages: messages as AbstractIntlMessages, namespace: "common" });
  const labels = createTranslator({ locale, messages: messages as AbstractIntlMessages, namespace: "propsTable" });
  const propLabels = { prop: labels("prop"), type: labels("type"), default: labels("default"), description: labels("description") };
  return (
    <DocPage
      title="DataGrid"
      installationLabel={common("installation")}
      slug="data-grid"
      description={messages.docMeta.descriptions["data-grid"] ?? t("description")}
    >
      <DocSection title="Playground">
        <VariantPlayground
          inspectable={false}
          minHeightClass="min-h-[420px]"
          padding="responsive"
          variants={[
            { value: "planner", label: "Release planner", code: exampleCode, preview: <DeferredDataGridDemo height={360} shortcuts /> },
            { value: "compact", label: "Compact grid", code: exampleCode.replace("height={360}", "height={280}"), preview: <DeferredDataGridDemo height={280} /> },
          ]}
        />
      </DocSection>

      <DocSection title={t("releasePlanner")}>
        <ComponentPreview
          code={exampleCode}
          inspectable={false}
          minHeightClass="min-h-[420px]"
          padding="responsive"
        >
          <DeferredDataGridDemo height={360} shortcuts nearViewport />
        </ComponentPreview>
      </DocSection>

      <DocSection title={t("interactionModel")}>
        <div className="grid gap-3 text-fg-muted sm:grid-cols-2">
          <div className="border border-border-subtle bg-surface-raised p-4 rounded-xl">
            <p className="doc-prose">{t("moveAndEdit")}</p>
          </div>
          <div className="border border-border-subtle bg-surface-raised p-4 rounded-xl">
            <p className="doc-prose">{t("rangeControls")}</p>
          </div>
        </div>
      </DocSection>

      <DocSection title={t("apiReference")}>
        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-3">
            <h3 className="text-body text-fg-default">DataGrid</h3>
            <PropsTable labels={propLabels} props={getGridProps(t)} />
          </div>
          <div className="flex flex-col gap-3">
            <h3 className="text-body text-fg-default">useDataGrid</h3>
            <PropsTable labels={propLabels} props={getHookProps(t)} />
          </div>
          <div className="flex flex-col gap-3">
            <h3 className="text-body text-fg-default">{t("cellMetadata")}</h3>
            <PropsTable labels={propLabels} props={getCellMetaProps(t)} />
          </div>
        </div>
      </DocSection>
    </DocPage>
  );
}
