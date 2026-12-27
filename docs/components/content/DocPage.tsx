import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { navigationDocEntries, type DocCollection } from "@docs/manifest";
import { DocPager } from "@docs/components/navigation/DocPager";
import { InstallCommand } from "@docs/components/content/InstallCommand";
import { AiDesignActions, RelatedBlocksSection } from "@docs/components/content/AiDesignActions";

const BASE_UI_BACKED_SLUGS = new Set([
  "avatar",
  "color-picker",
  "ask-user-questions",
  "input-group",
  "separator",
]);

interface DocPageProps {
  title: string;
  installationLabel?: string;
  description: ReactNode;
  slug?: string;
  installSlug?: string;
  showInstall?: boolean;
  collection?: DocCollection;
  children: ReactNode;
}

export function DocPage({
  title,
  installationLabel,
  description,
  slug,
  installSlug,
  showInstall = true,
  collection = "components",
  children,
}: DocPageProps) {
  const t = useTranslations("common");
  const meta = useTranslations("docMeta");
  const collectionEntries = navigationDocEntries.filter((entry) => entry.collection === collection);
  const currentIndex = slug ? collectionEntries.findIndex((component) => component.slug === slug) : -1;
  const prev = currentIndex > 0
    ? collectionEntries[currentIndex - 1]
    : currentIndex === 0
      ? { slug: "", name: collection, collection, pathname: `/docs/${collection}` }
      : null;
  const next = currentIndex >= 0 && currentIndex < collectionEntries.length - 1
    ? collectionEntries[currentIndex + 1]
    : null;
  const installItems = installSlug ?? slug;
  const registrySlug = installItems?.trim().split(/\s+/)[0];

  return (
    <div className="flex flex-col gap-8 px-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="mb-2 text-heading font-bold text-fg-default wrap-anywhere">
            {title}
          </h1>
          <p className="doc-prose text-fg-muted">
            {slug && meta.has(`descriptions.${slug}`) ? meta(`descriptions.${slug}`) : description}
          </p>
        </div>
        {slug && <DocPager prev={prev} next={next} />}
      </div>

      {slug && registrySlug && showInstall && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-title font-semibold text-fg-default">
              {installationLabel ?? t("installation")}
            </h2>
            {collection === "components" && (
              <AiDesignActions
                kind="component"
                installItems={installItems}
                registryName={registrySlug}
                title={title}
                description={typeof description === "string" ? description : undefined}
              />
            )}
          </div>
          <InstallCommand value={`npx zeron-ui add ${installItems}`} />
          {BASE_UI_BACKED_SLUGS.has(registrySlug) && (
            <p className="text-label text-fg-muted">{t("builtOnBaseUi")}</p>
          )}
        </div>
      )}

      {children}

      {slug && registrySlug && collection === "components" && (
        <RelatedBlocksSection componentSlug={registrySlug} />
      )}
    </div>
  );
}

export function DocSection({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <div id={id} className="doc-section flex scroll-mt-6 flex-col gap-3">
      <h2 className="text-title font-semibold text-fg-default">
        {title}
      </h2>
      {children}
    </div>
  );
}
