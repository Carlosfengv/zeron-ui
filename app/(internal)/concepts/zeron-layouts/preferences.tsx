"use client";

import { useState } from "react";
import { useIcon } from "@zeron/icons/context";
import { AuthLayout, AuthLayoutBody, AuthLayoutContent, AuthLayoutFooter, AuthLayoutHeader } from "@zeron/ui/auth-layout";
import { Button } from "@zeron/ui/button";
import { Card, CardContent } from "@zeron/ui/card";
import { Field, FieldError, FieldLabel } from "@zeron/ui/field";
import { Input } from "@zeron/ui/input";
import { NavMenu } from "@zeron/ui/nav-menu";
import { PageBody, PageContent, PageLayout, PageSidebar, PageTitle } from "@zeron/ui/page-layout";
import { Separator } from "@zeron/ui/separator";
import { Switch } from "@zeron/ui/switch";
import { Tabs, TabItem, TabsList } from "@zeron/ui/tabs";
import { openView, type Workspace } from "./catalog";
import { Glyph, Heading, Logo, NavLink } from "./navigation";
import { Visibility } from "./resource";

const sections = [
  { id: "general", name: "基本设置", icon: "settings" },
  { id: "alerts", name: "消息通知", icon: "bell" },
] as const;

export function Settings({ workspace, onSave }: { workspace: Workspace; onSave: (next: Workspace) => void }) {
  const [section, setSection] = useState<(typeof sections)[number]>(sections[0]);
  const [draft, setDraft] = useState(workspace);
  const flags = section.id === "alerts" ? [
    { id: "notifications", label: "异常提醒", help: "连接器出现连续调用失败时通知管理员。" },
    { id: "weekly", label: "每周用量摘要", help: "每周一汇总上周的调用量和成功率。" },
  ] as const : [
    { id: "review", label: "接入审核", help: "团队成员新建的连接器先保存为草稿，由管理员启用。" },
  ] as const;
  const changed = Object.entries(workspace).some(([key, value]) => draft[key as keyof Workspace] !== value);
  return <>
    <div className="pt-3"><Heading view="settings" /></div>
    <PageLayout size="full" gutter="default" className="max-lg:grid-rows-[auto_minmax(0,1fr)]!">
      <PageSidebar width="200px" aria-label="设置导航" className="p-3">
        <NavMenu aria-label="设置项" activeValue={section.id} className="max-lg:hidden">
          {sections.map(option => <NavLink key={option.id} name={option.name} value={option.id}
            leading={<Glyph name={option.icon} />} onSelect={() => setSection(option)} />)}
        </NavMenu>
        <div className="lg:hidden">
          <Tabs aria-label="设置项" variant="pill" color="neutral" value={section.id}
            onValueChange={key => setSection(sections.find(option => option.id === key)!)}>
            <TabsList>{sections.map(option => <TabItem key={option.id} value={option.id} label={option.name} />)}</TabsList>
          </Tabs>
        </div>
      </PageSidebar>
      <PageContent>
        <PageBody className="p-4">
          <div className="mx-auto flex max-w-2xl flex-col gap-6 py-3 sm:py-8">
            <PageTitle size="heading">{section.name}</PageTitle>
            <form className="flex flex-col gap-6"
              onSubmit={event => { event.preventDefault(); if (draft.name.trim()) onSave({ ...draft, name: draft.name.trim() }); }}>
              {section.id === "general" && <>
                <div className="flex items-center gap-3">
                  <Logo large /><div className="min-w-0"><h2 className="text-subtitle font-semibold [overflow-wrap:anywhere]">{draft.name || "未命名工作区"}</h2>
                    <p className="text-label text-fg-muted">Zentrix Connect</p></div>
                </div>
                <Field>
                  <FieldLabel>工作区名称</FieldLabel>
                  <Input value={draft.name} maxLength={28} required onChange={e => setDraft({ ...draft, name: e.target.value })} />
                </Field>
                <Visibility value={draft.access} onChange={access => setDraft({ ...draft, access })} />
              </>}
              {flags.map(flag => <div key={flag.id} className="flex items-center justify-between gap-4">
                <div><h3 className="text-body font-medium">{flag.label}</h3><p className="mt-1 text-label text-fg-muted">{flag.help}</p></div>
                <Switch label={flag.label} labelVisibility="sr-only" checked={draft[flag.id]}
                  onCheckedChange={value => setDraft({ ...draft, [flag.id]: value })} />
              </div>)}
              <Separator />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="tertiary" disabled={!changed} onClick={() => setDraft(workspace)}>还原</Button>
                <Button type="submit" disabled={!changed || !draft.name.trim()}>保存设置</Button>
              </div>
            </form>
          </div>
        </PageBody>
      </PageContent>
    </PageLayout>
  </>;
}

export function Login({ signedIn, onLogin }: { signedIn: boolean; onLogin: (email: string) => void }) {
  const [email, setEmail] = useState("lin@example.com");
  const [verify, setVerify] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState(false);
  const Arrow = useIcon("arrow-right");
  return <AuthLayout landmark={false}>
    <AuthLayoutContent size="sm">
      <AuthLayoutHeader><Logo large /></AuthLayoutHeader>
      <AuthLayoutBody>
        <Card className="border-hairline border-border p-6">
          <CardContent className="flex flex-col gap-6 p-0">
            <div className="space-y-2 text-center">
              <h1 className="text-heading font-semibold tracking-tight">{verify ? "验证邮箱" : "登录 Zentrix Connect"}</h1>
              <p className="break-words text-body text-fg-muted">{verify ? email : "使用工作邮箱进入连接器工作台"}</p>
            </div>
            <form className="flex flex-col gap-4" onSubmit={event => {
              event.preventDefault();
              if (!verify) setVerify(true);
              else if (code === "246810") onLogin(email.trim());
              else setError(true);
            }}>
              {verify ? <Field key="code" invalid={error}>
                <FieldLabel>演示验证码 · 246810</FieldLabel>
                <Input size="lg" required inputMode="numeric" maxLength={6} placeholder="输入六位验证码" value={code}
                  onChange={e => { setCode(e.target.value); setError(false); }} />
                {error && <FieldError match>验证码不正确，请使用上方演示验证码。</FieldError>}
              </Field> : <Field key="email">
                <FieldLabel>工作邮箱</FieldLabel>
                <Input type="email" required size="lg" value={email} onChange={e => setEmail(e.target.value)} />
              </Field>}
              <Button type="submit" size="lg" trailingIcon={Arrow}>{verify ? "登录工作台" : "继续"}</Button>
              {verify && <Button type="button" variant="ghost" onClick={() => { setVerify(false); setCode(""); setError(false); }}>更换邮箱</Button>}
            </form>
          </CardContent>
        </Card>
      </AuthLayoutBody>
      <AuthLayoutFooter>
        <div className="flex flex-col items-center gap-2">
          <p className="text-label text-fg-muted">本地演示，不会发送邮件或保存邮箱</p>
          {signedIn && <Button variant="ghost" onClick={() => openView("list")}>返回工作台</Button>}
        </div>
      </AuthLayoutFooter>
    </AuthLayoutContent>
  </AuthLayout>;
}
