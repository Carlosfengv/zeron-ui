"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Counter, type CounterSize, type CounterTone, type CounterVariant } from "@zeron/ui/counter";
import type { BadgeStatus } from "@zeron/ui/badge";
import { Button } from "@zeron/ui/button";
import { Tabs, TabsList, TabItem } from "@zeron/ui/tabs";
import { ComponentPreview } from "@docs/components/content/ComponentPreview";
import { PropsTable, type PropDef } from "@docs/components/content/PropsTable";
import { DocPage, DocSection } from "@docs/components/content/DocPage";

const variantsCode = `import { Counter } from "@/components/ui/counter";

<Counter value={12} variant="soft" />
<Counter value={3} variant="strong" status="danger" />
<Counter value={42} variant="plain" tone="brand" />`;

const statusesCode = `import { Counter } from "@/components/ui/counter";

<Counter value={3} status="danger" />
<Counter value={8} status="warning" />
<Counter value={14} status="success" />
<Counter value={24} status="info" />
<Counter value={6} status="neutral" />

<Counter value={3} status="danger" variant="strong" />
<Counter value={8} status="warning" variant="strong" />
<Counter value={14} status="success" variant="strong" />
<Counter value={24} status="info" variant="strong" />
<Counter value={6} status="neutral" variant="strong" />`;

const sizesCode = `import { Counter } from "@/components/ui/counter";

<Counter value={3} size="xs" variant="strong" status="danger" />
<Counter value={12} size="sm" />
<Counter value={128} max={99} size="md" />
<Counter value={0} showZero size="sm" />`;

const compositionCode = `import { Tabs, TabsList, TabItem } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Counter } from "@/components/ui/counter";

<Tabs defaultValue="alerts" variant="pill" color="brand">
  <TabsList aria-label="告警状态">
    <TabItem value="alerts" label="待处理" badge={12} />
    <TabItem value="checks" label="配置检查" badge={{ children: 3, status: "warning" }} />
    <TabItem value="resolved" label="已解决" badge={48} />
  </TabsList>
</Tabs>

<Button variant="neutral" size="sm">
  严重告警 <Counter value={3} size="sm" tone="inherit" />
</Button>`;

const statuses: readonly BadgeStatus[] = ["danger", "warning", "success", "info", "neutral"];

export default function CounterDoc() {
  const t = useTranslations("counter");
  const [value, setValue] = useState(12);
  const [variant, setVariant] = useState<CounterVariant>("soft");
  const [size, setSize] = useState<CounterSize>("sm");
  const [statusChoice, setStatusChoice] = useState<BadgeStatus | "none">("danger");
  const [tone, setTone] = useState<CounterTone>("muted");

  const resolvedStatus = statusChoice === "none" ? undefined : statusChoice;
  const playgroundCode = `<Counter value={${value}} variant="${variant}" size="${size}"${
    resolvedStatus ? ` status="${resolvedStatus}"` : ` tone="${tone}"`
  } />`;

  const propsList: PropDef[] = [
    { name: "value", type: "number", description: t("valueProp") },
    { name: "max", type: "number | null", default: "99", description: t("maxProp") },
    { name: "showZero", type: "boolean", default: "false", description: t("showZeroProp") },
    { name: "status", type: '"danger" | "warning" | "success" | "info" | "neutral"', description: t("statusProp") },
    { name: "tone", type: '"muted" | "inherit" | "brand"', default: '"muted"', description: t("toneProp") },
    { name: "variant", type: '"soft" | "strong" | "plain"', default: '"soft"', description: t("variantProp") },
    { name: "size", type: '"xs" | "sm" | "md"', default: '"sm"', description: t("sizeProp") },
    { name: "formatValue", type: "(value: number, max: number | null) => string", description: t("formatValueProp") },
  ];

  return (
    <DocPage title="Counter" slug="counter" description={t("description")}>
      <DocSection title={t("playground")}>
        <ComponentPreview code={playgroundCode}>
          <div className="flex w-full flex-col gap-5">
            <div className="flex min-h-16 items-center justify-center gap-4 rounded-xl border border-border-subtle bg-surface-base p-4">
              <Counter
                value={value}
                showZero
                variant={variant}
                size={size}
                status={resolvedStatus}
                tone={tone}
              />
              <span className="text-label tabular-nums text-fg-muted">
                raw={value}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="xs" variant="tertiary" onClick={() => setValue((v) => Math.max(0, v - 1))}>-1</Button>
              <Button size="xs" variant="tertiary" onClick={() => setValue((v) => v + 1)}>+1</Button>
              <Button size="xs" variant="tertiary" onClick={() => setValue(3)}>3</Button>
              <Button size="xs" variant="tertiary" onClick={() => setValue(99)}>99</Button>
              <Button size="xs" variant="tertiary" onClick={() => setValue(128)}>128</Button>
              <Button size="xs" variant="tertiary" onClick={() => setValue(0)}>0</Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1">
                {(["soft", "strong", "plain"] as const).map((item) => (
                  <Button
                    key={item}
                    size="xs"
                    variant={variant === item ? "neutral" : "tertiary"}
                    onClick={() => setVariant(item)}
                  >
                    {item}
                  </Button>
                ))}
              </div>
              <div className="flex items-center gap-1">
                {(["xs", "sm", "md"] as const).map((item) => (
                  <Button
                    key={item}
                    size="xs"
                    variant={size === item ? "neutral" : "tertiary"}
                    onClick={() => setSize(item)}
                  >
                    {item}
                  </Button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {(["none", ...statuses] as const).map((item) => (
                  <Button
                    key={item}
                    size="xs"
                    variant={statusChoice === item ? "neutral" : "tertiary"}
                    onClick={() => setStatusChoice(item)}
                  >
                    {item === "none" ? "tone" : item}
                  </Button>
                ))}
              </div>
              {statusChoice === "none" && (
                <div className="flex items-center gap-1">
                  {(["muted", "inherit", "brand"] as const).map((item) => (
                    <Button
                      key={item}
                      size="xs"
                      variant={tone === item ? "neutral" : "tertiary"}
                      onClick={() => setTone(item)}
                    >
                      {item}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </ComponentPreview>
      </DocSection>

      <DocSection title={t("variants")}>
        <p className="mb-4 text-body text-fg-muted">{t("variantsDescription")}</p>
        <ComponentPreview code={variantsCode}>
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5 text-body text-fg-default">
              soft <Counter value={12} variant="soft" />
            </span>
            <span className="inline-flex items-center gap-1.5 text-body text-fg-default">
              strong <Counter value={3} variant="strong" status="danger" />
            </span>
            <span className="inline-flex items-center gap-1.5 text-body text-fg-default">
              plain <Counter value={42} variant="plain" tone="brand" />
            </span>
          </div>
        </ComponentPreview>
      </DocSection>

      <DocSection title={t("statuses")}>
        <p className="mb-4 text-body text-fg-muted">{t("statusesDescription")}</p>
        <ComponentPreview code={statusesCode} coverSource>
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Counter value={3} status="danger" />
              <Counter value={8} status="warning" />
              <Counter value={14} status="success" />
              <Counter value={24} status="info" />
              <Counter value={6} status="neutral" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Counter value={3} status="danger" variant="strong" />
              <Counter value={8} status="warning" variant="strong" />
              <Counter value={14} status="success" variant="strong" />
              <Counter value={24} status="info" variant="strong" />
              <Counter value={6} status="neutral" variant="strong" />
            </div>
          </div>
        </ComponentPreview>
      </DocSection>

      <DocSection title={t("sizes")}>
        <p className="mb-4 text-body text-fg-muted">{t("sizesDescription")}</p>
        <ComponentPreview code={sizesCode}>
          <div className="flex flex-wrap items-center gap-3">
            <Counter value={3} size="xs" variant="strong" status="danger" />
            <Counter value={12} size="xs" variant="strong" status="warning" />
            <Counter value={128} size="xs" variant="strong" status="danger" />
            <Counter value={5} size="sm" />
            <Counter value={128} size="sm" />
            <Counter value={9} size="md" />
            <Counter value={128} size="md" />
            <Counter value={0} showZero size="sm" />
          </div>
        </ComponentPreview>
      </DocSection>

      <DocSection title={t("composition")}>
        <p className="mb-4 text-body text-fg-muted">{t("compositionDescription")}</p>
        <ComponentPreview code={compositionCode}>
          <div className="flex flex-col items-start gap-4">
            <Tabs defaultValue="alerts" variant="pill" color="brand">
              <TabsList aria-label="告警状态">
                <TabItem value="alerts" label="待处理" badge={12} />
                <TabItem value="checks" label="配置检查" badge={{ children: 3, status: "warning" }} />
                <TabItem value="resolved" label="已解决" badge={48} />
              </TabsList>
            </Tabs>
            <Tabs defaultValue="all" variant="underline">
              <TabsList aria-label="视图筛选">
                <TabItem value="all" label="全部" badge={128} />
                <TabItem value="critical" label="严重告警" badge={{ children: 2, status: "danger" }} />
                <TabItem value="muted" label="已静音" badge={0} />
              </TabsList>
            </Tabs>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="neutral" size="sm">
                严重告警 <Counter value={3} size="sm" tone="inherit" />
              </Button>
              <Button variant="primary" size="sm">
                未读消息 <Counter value={12} size="sm" tone="inherit" />
              </Button>
              <Button variant="tertiary" size="sm">
                待审核 <Counter value={7} size="sm" tone="muted" />
              </Button>
            </div>
          </div>
        </ComponentPreview>
      </DocSection>

      <DocSection title={t("apiReference")}>
        <PropsTable props={propsList} />
      </DocSection>
    </DocPage>
  );
}
