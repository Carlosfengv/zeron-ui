import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { KitchenSinkClient } from "./kitchen-sink-client";

export const metadata: Metadata = {
  title: "Zeron UI — Internal Component Kitchen Sink",
  description: "Internal design review preview page for all Zeron UI base components and variants.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function ComponentKitchenSinkPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return <KitchenSinkClient />;
}
