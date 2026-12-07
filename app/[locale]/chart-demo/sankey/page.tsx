import { setRequestLocale } from "next-intl/server";
import { assertLocale } from "@/app/_i18n/locale";
import { SankeyDemo } from "@docs/components/charts/sankey-demo";

export default async function SankeyChartDemoPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  assertLocale(locale);
  setRequestLocale(locale);
  return <div className="flex min-h-dvh items-center justify-center bg-surface-base p-3 sm:p-8"><SankeyDemo /></div>;
}
