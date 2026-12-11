"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { BadgeStatus } from "@zeron/ui/badge";
import { Badge } from "@zeron/ui/badge";
import { Button } from "@zeron/ui/button";
import { Counter } from "@zeron/ui/counter";
import {
  NotificationBell,
  type NotificationBellIndicator,
  type NotificationBellSize,
  type NotificationBellVariant,
} from "@zeron/ui/notification-bell";
import { Popover, PopoverContent, PopoverTrigger } from "@zeron/ui/popover";
import { SurfaceProvider } from "@zeron/ui/system/surface-context";
import { ComponentPreview } from "@docs/components/content/ComponentPreview";
import { PropsTable, type PropDef } from "@docs/components/content/PropsTable";
import { DocPage, DocSection } from "@docs/components/content/DocPage";

const severitiesCode = `import { NotificationBell } from "@/components/ui/notification-bell";

<NotificationBell count={3} status="danger" aria-label="监控告警，3 条严重告警" />
<NotificationBell count={12} status="warning" aria-label="监控告警，12 条警告告警" />
<NotificationBell count={99} status="info" aria-label="监控告警，99 条一般通知" />
<NotificationBell count={128} status="danger" aria-label="监控告警，128 条严重告警" />`;

const indicatorsCode = `import { NotificationBell } from "@/components/ui/notification-bell";

<NotificationBell count={5} status="danger" indicator="count" aria-label="5 条严重告警" />
<NotificationBell count={5} status="warning" indicator="dot" aria-label="存在警告告警" />
<NotificationBell hasUnread status="info" aria-label="存在新通知" />
<NotificationBell count={4} muted aria-label="告警已静音，4 条未读" />
<NotificationBell count={0} aria-label="暂无告警" />`;

const surfacesCode = `import { NotificationBell } from "@/components/ui/notification-bell";
import { SurfaceProvider } from "@/components/ui/system/surface-context";

<SurfaceProvider role="base">
  <NotificationBell count={3} status="danger" variant="ghost" aria-label="3 条严重告警" />
</SurfaceProvider>
<SurfaceProvider role="floating">
  <NotificationBell count={8} status="warning" variant="tertiary" aria-label="8 条警告" />
</SurfaceProvider>
<SurfaceProvider role="raised">
  <NotificationBell count={12} status="info" variant="ghost" size="lg" aria-label="12 条通知" />
</SurfaceProvider>`;

const popoverCode = `import { NotificationBell } from "@/components/ui/notification-bell";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Counter } from "@/components/ui/counter";

<Popover>
  <PopoverTrigger
    render={
      <NotificationBell
        count={7}
        status="danger"
        variant="tertiary"
        aria-label="监控告警，共 7 条，最高严重级别 P0"
      />
    }
  />
  <PopoverContent align="end" className="w-80 p-3">
    <div className="flex items-center justify-between pb-2 border-b border-border">
      <span className="text-body font-medium">活跃告警</span>
      <div className="flex items-center gap-1.5">
        <Counter value={2} status="danger" size="sm" />
        <Counter value={5} status="warning" size="sm" />
      </div>
    </div>
  </PopoverContent>
</Popover>`;

const alertItems = [
  { id: "p0-1", level: "P0", status: "danger" as const, title: "DB-CORE-03 主从复制延迟 > 90s", time: "2 分钟前" },
  { id: "p0-2", level: "P0", status: "danger" as const, title: "PROD-HOST-07 Bond 链路降级", time: "8 分钟前" },
  { id: "p1-1", level: "P1", status: "warning" as const, title: "GW-API-02 5xx 错误率升至 2.4%", time: "14 分钟前" },
];

const statusOptions: readonly BadgeStatus[] = ["danger", "warning", "info", "success", "neutral"];

export default function NotificationBellDoc() {
  const t = useTranslations("notification-bell");
  const [count, setCount] = useState(3);
  const [status, setStatus] = useState<BadgeStatus>("danger");
  const [indicator, setIndicator] = useState<NotificationBellIndicator>("auto");
  const [variant, setVariant] = useState<NotificationBellVariant>("tertiary");
  const [size, setSize] = useState<NotificationBellSize>("md");
  const [muted, setMuted] = useState(false);
  const [pulse, setPulse] = useState(false);
  const [open, setOpen] = useState(false);

  const playgroundCode = `<NotificationBell count={${count}} status="${status}" indicator="${indicator}" variant="${variant}" size="${size}"${
    muted ? " muted" : ""
  }${pulse ? " pulse" : ""} aria-label="监控告警，${count} 条${status}告警" />`;

  const propsList: PropDef[] = [
    { name: "count", type: "number", description: t("countProp") },
    { name: "status", type: '"danger" | "warning" | "success" | "info" | "neutral"', default: '"danger"', description: t("statusProp") },
    { name: "indicator", type: '"count" | "dot" | "auto"', default: '"auto"', description: t("indicatorProp") },
    { name: "hasUnread", type: "boolean", default: "false", description: t("hasUnreadProp") },
    { name: "max", type: "number", default: "99", description: t("maxProp") },
    { name: "muted", type: "boolean", default: "false", description: t("mutedProp") },
    { name: "pulse", type: "boolean", default: "false", description: t("pulseProp") },
    { name: "cutoutSurface", type: '"base" | "raised" | "floating" | "overlay" | "top"', description: t("cutoutSurfaceProp") },
    { name: "variant", type: '"ghost" | "tertiary" | "secondary"', default: '"ghost"', description: t("variantProp") },
    { name: "size", type: '"sm" | "md" | "lg"', default: '"md"', description: t("sizeProp") },
    { name: "icon", type: "ReactNode", description: t("iconProp") },
    { name: "aria-label", type: "string", description: t("ariaLabelProp") },
  ];

  return (
    <DocPage title="NotificationBell" slug="notification-bell" description={t("description")}>
      <DocSection title={t("playground")}>
        <p className="mb-4 text-body text-fg-muted">{t("playgroundDescription")}</p>
        <ComponentPreview code={playgroundCode}>
          <div className="flex w-full flex-col gap-5">
            <SurfaceProvider role="base">
              <div className="flex min-h-20 items-center justify-center gap-6 rounded-xl border border-border-subtle bg-surface-base p-4">
                <NotificationBell
                  count={count}
                  status={status}
                  indicator={indicator}
                  variant={variant}
                  size={size}
                  muted={muted}
                  pulse={pulse}
                  aria-label={`监控告警，${count} 条 ${status} 告警`}
                />
              </div>
            </SurfaceProvider>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="xs" variant="tertiary" onClick={() => setCount((c) => Math.max(0, c - 1))}>-1</Button>
              <Button size="xs" variant="tertiary" onClick={() => setCount((c) => c + 1)}>+1</Button>
              <Button size="xs" variant="tertiary" onClick={() => setCount(3)}>3</Button>
              <Button size="xs" variant="tertiary" onClick={() => setCount(12)}>12</Button>
              <Button size="xs" variant="tertiary" onClick={() => setCount(128)}>128</Button>
              <Button size="xs" variant="tertiary" onClick={() => setCount(0)}>0</Button>
              <Button size="xs" variant={muted ? "neutral" : "tertiary"} onClick={() => setMuted((v) => !v)}>
                {muted ? "muted: on" : "muted: off"}
              </Button>
              <Button size="xs" variant={pulse ? "neutral" : "tertiary"} onClick={() => setPulse((v) => !v)}>
                {pulse ? "pulse: on" : "pulse: off"}
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex flex-wrap items-center gap-1">
                {statusOptions.map((item) => (
                  <Button
                    key={item}
                    size="xs"
                    variant={status === item ? "neutral" : "tertiary"}
                    onClick={() => setStatus(item)}
                  >
                    {item}
                  </Button>
                ))}
              </div>
              <div className="flex items-center gap-1">
                {(["auto", "count", "dot"] as const).map((item) => (
                  <Button
                    key={item}
                    size="xs"
                    variant={indicator === item ? "neutral" : "tertiary"}
                    onClick={() => setIndicator(item)}
                  >
                    {item}
                  </Button>
                ))}
              </div>
              <div className="flex items-center gap-1">
                {(["ghost", "tertiary", "secondary"] as const).map((item) => (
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
                {(["sm", "md", "lg"] as const).map((item) => (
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
            </div>
          </div>
        </ComponentPreview>
      </DocSection>

      <DocSection title={t("severities")}>
        <p className="mb-4 text-body text-fg-muted">{t("severitiesDescription")}</p>
        <ComponentPreview code={severitiesCode} coverSource>
          <SurfaceProvider role="floating">
            <div className="flex flex-wrap items-center gap-6">
              <NotificationBell count={3} status="danger" variant="tertiary" aria-label="监控告警，3 条严重告警" />
              <NotificationBell count={12} status="warning" variant="tertiary" aria-label="监控告警，12 条警告告警" />
              <NotificationBell count={24} status="info" variant="tertiary" aria-label="监控告警，24 条一般通知" />
              <NotificationBell count={128} status="danger" variant="tertiary" aria-label="监控告警，128 条严重告警" />
              <NotificationBell count={5} status="warning" indicator="dot" variant="tertiary" aria-label="监控告警，存在警告告警" />
              <NotificationBell count={2} status="danger" indicator="dot" pulse variant="tertiary" aria-label="监控告警，有新的严重告警" />
            </div>
          </SurfaceProvider>
        </ComponentPreview>
      </DocSection>

      <DocSection title={t("indicators")}>
        <p className="mb-4 text-body text-fg-muted">{t("indicatorsDescription")}</p>
        <ComponentPreview code={indicatorsCode}>
          <SurfaceProvider role="floating">
            <div className="flex flex-wrap items-center gap-6">
              <NotificationBell count={5} status="danger" indicator="count" aria-label="5 条严重告警" />
              <NotificationBell count={5} status="warning" indicator="dot" aria-label="存在警告告警" />
              <NotificationBell hasUnread status="info" aria-label="存在新通知" />
              <NotificationBell count={4} muted aria-label="告警已静音，4 条未读" />
              <NotificationBell count={0} aria-label="暂无告警" />
            </div>
          </SurfaceProvider>
        </ComponentPreview>
      </DocSection>

      <DocSection title={t("surfaces")}>
        <p className="mb-4 text-body text-fg-muted">{t("surfacesDescription")}</p>
        <ComponentPreview code={surfacesCode}>
          <div className="grid w-full gap-3 sm:grid-cols-3">
            <SurfaceProvider role="base">
              <div className="flex items-center justify-between rounded-xl border border-border bg-surface-base px-4 py-3">
                <span className="text-label text-fg-muted">surface-base</span>
                <NotificationBell count={3} status="danger" variant="ghost" size="sm" aria-label="base 平面 3 条严重告警" />
              </div>
            </SurfaceProvider>
            <SurfaceProvider role="floating">
              <div className="flex items-center justify-between rounded-xl border border-border bg-surface-floating px-4 py-3">
                <span className="text-label text-fg-muted">surface-floating</span>
                <NotificationBell count={8} status="warning" variant="tertiary" size="md" aria-label="floating 平面 8 条警告" />
              </div>
            </SurfaceProvider>
            <SurfaceProvider role="raised">
              <div className="flex items-center justify-between rounded-xl border border-border bg-surface-raised px-4 py-3">
                <span className="text-label text-fg-muted">surface-raised</span>
                <NotificationBell count={12} status="info" variant="ghost" size="lg" aria-label="raised 平面 12 条通知" />
              </div>
            </SurfaceProvider>
          </div>
        </ComponentPreview>
      </DocSection>

      <DocSection title={t("popoverComposition")}>
        <p className="mb-4 text-body text-fg-muted">{t("popoverCompositionDescription")}</p>
        <ComponentPreview code={popoverCode}>
          <SurfaceProvider role="floating">
            <Popover open={open} onOpenChange={setOpen}>
              <PopoverTrigger
                render={
                  <NotificationBell
                    count={7}
                    status="danger"
                    variant="tertiary"
                    active={open}
                    aria-label="监控告警，共 7 条，含 2 条严重与 5 条警告"
                  />
                }
              />
              <PopoverContent align="end" side="bottom" sideOffset={8} className="w-80 p-3">
                <div className="flex items-center justify-between border-b border-border pb-2">
                  <span className="text-body font-medium text-fg-default">活跃告警</span>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-label text-fg-muted">
                      P0 <Counter value={2} status="danger" size="sm" />
                    </span>
                    <span className="inline-flex items-center gap-1 text-label text-fg-muted">
                      P1 <Counter value={5} status="warning" size="sm" />
                    </span>
                  </div>
                </div>
                <div className="mt-2 space-y-2">
                  {alertItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-2 rounded-lg p-2 transition-colors duration-fast hover:bg-hover"
                    >
                      <div className="flex min-w-0 items-start gap-2">
                        <Badge size="sm" variant="strong" status={item.status}>
                          {item.level}
                        </Badge>
                        <p className="truncate text-label font-medium text-fg-default">{item.title}</p>
                      </div>
                      <span className="shrink-0 text-micro text-fg-muted">{item.time}</span>
                    </div>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
          </SurfaceProvider>
        </ComponentPreview>
      </DocSection>

      <DocSection title={t("apiReference")}>
        <PropsTable props={propsList} />
      </DocSection>
    </DocPage>
  );
}
