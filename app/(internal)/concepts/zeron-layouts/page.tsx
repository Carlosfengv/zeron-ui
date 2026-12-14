import type { Metadata } from "next";
import { ConnectDemo } from "./connect-demo";

export const metadata: Metadata = {
  title: "Zentrix Connect · Zeron UI 布局预览",
};

export default function LayoutDemoPage() {
  return <ConnectDemo />;
}
