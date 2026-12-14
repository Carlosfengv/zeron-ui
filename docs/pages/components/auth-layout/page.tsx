"use client";

import {
  AuthLayout,
  AuthLayoutBody,
  AuthLayoutContent,
  AuthLayoutFooter,
  AuthLayoutHeader,
  type AuthLayoutSize,
} from "@zeron/ui/auth-layout";
import { ComponentPreview } from "@docs/components/content/ComponentPreview";
import { SlotPlaceholder } from "@docs/components/content/SlotPlaceholder";
import { DocPage, DocSection } from "@docs/components/content/DocPage";
import { PropsTable, type PropDef } from "@docs/components/content/PropsTable";
import { VariantPlayground } from "@docs/components/playground/variant-playground";

const compositionCode = `import {
  AuthLayout,
  AuthLayoutBody,
  AuthLayoutContent,
  AuthLayoutFooter,
  AuthLayoutHeader,
} from "@zeron/ui/auth-layout";

<AuthLayout>
  <AuthLayoutContent size="sm">
    <AuthLayoutHeader>{/* Brand or tenant header */}</AuthLayoutHeader>
    <AuthLayoutBody>{/* Card or authentication form */}</AuthLayoutBody>
    <AuthLayoutFooter>{/* Legal and help links */}</AuthLayoutFooter>
  </AuthLayoutContent>
</AuthLayout>`;

const sizeSpecs: Record<AuthLayoutSize, string> = {
  sm: "max-w: 24rem (384px)",
  md: "max-w: 28rem (448px)",
  lg: "max-w: 36rem (576px)",
};

const props: PropDef[] = [
  {
    name: "AuthLayout",
    type: "main props & { landmark?: boolean }",
    default: "landmark: true",
    description:
      "Full-height authentication frame. Set landmark to false only in an embedded preview or another main landmark.",
  },
  {
    name: "AuthLayoutContent",
    type: 'div props & { size?: "sm" | "md" | "lg" }',
    default: 'size: "sm"',
    description:
      "Centered vertical stack. Width presets are 24rem, 28rem, and 36rem.",
  },
  {
    name: "AuthLayoutHeader",
    type: "header props",
    description: "Optional centered product identity or tenant context.",
  },
  {
    name: "AuthLayoutBody",
    type: "div props",
    description:
      "Surface-neutral flow region. Add Card or another surface in the consuming authentication block.",
  },
  {
    name: "AuthLayoutFooter",
    type: "footer props",
    description: "Optional legal, help, locale, or secondary-navigation region.",
  },
];

function AuthLayoutBlueprint({ size = "sm" }: { size?: AuthLayoutSize }) {
  return (
    <AuthLayout
      landmark={false}
      className="min-h-[26rem] w-full group-data-[fullscreen=true]/preview-content:h-full group-data-[fullscreen=true]/preview-content:min-h-0"
    >
      <AuthLayoutContent size={size}>
        <AuthLayoutHeader className="w-full">
          <SlotPlaceholder
            slot="AuthLayoutHeader"
            label="Brand / tenant slot"
            specs={["optional", "centered"]}
            density="compact"
            className="w-full"
          />
        </AuthLayoutHeader>

        <AuthLayoutBody>
          <SlotPlaceholder
            slot="AuthLayoutBody"
            label="Surface-neutral flow slot"
            description="Owns width and vertical rhythm only. Supply Card, form fields, or step controls in the consuming page."
            specs={[`size="${size}"`, sizeSpecs[size], "gap: 24px (gap-6)"]}
            className="min-h-[12rem] w-full"
          />
        </AuthLayoutBody>

        <AuthLayoutFooter className="w-full">
          <SlotPlaceholder
            slot="AuthLayoutFooter"
            label="Auxiliary footer slot"
            specs={["optional", "legal / locale / help"]}
            density="compact"
            className="w-full"
          />
        </AuthLayoutFooter>
      </AuthLayoutContent>
    </AuthLayout>
  );
}

export default function AuthLayoutDoc() {
  return (
    <DocPage
      title="AuthLayout"
      slug="auth-layout"
      description="A theme-aware, full-height composition for login, registration, recovery, and verification flows."
    >
      <DocSection title="Playground">
        <VariantPlayground
          padding="none"
          minHeightClass="min-h-[420px]"
          variants={[
            {
              value: "sm",
              label: "Small (24rem)",
              code: '<AuthLayoutContent size="sm">...</AuthLayoutContent>',
              preview: <AuthLayoutBlueprint size="sm" />,
            },
            {
              value: "md",
              label: "Medium (28rem)",
              code: '<AuthLayoutContent size="md">...</AuthLayoutContent>',
              preview: <AuthLayoutBlueprint size="md" />,
            },
            {
              value: "lg",
              label: "Large (36rem)",
              code: '<AuthLayoutContent size="lg">...</AuthLayoutContent>',
              preview: <AuthLayoutBlueprint size="lg" />,
            },
          ]}
        />
      </DocSection>

      <DocSection title="Composition">
        <p className="text-body text-fg-muted">
          AuthLayout owns viewport placement and responsive width only. Authentication
          blocks supply their own surfaces, copy, fields, actions, and integration logic.
        </p>
        <ComponentPreview
          code={compositionCode}
          padding="none"
          minHeightClass="min-h-[440px]"
          fullScreenable
          coverSource
          className="mt-4"
        >
          <AuthLayoutBlueprint size="sm" />
        </ComponentPreview>
      </DocSection>

      <DocSection title="API Reference">
        <PropsTable props={props} />
      </DocSection>
    </DocPage>
  );
}
