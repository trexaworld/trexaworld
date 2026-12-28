import type { Metadata } from "next";

import { ModerationPanel } from "@/components/ModerationPanel";

export const metadata: Metadata = {
  title: "Chat moderation",
  robots: { index: false, follow: false },
};

export default function ModeratePage() {
  return <ModerationPanel />;
}
