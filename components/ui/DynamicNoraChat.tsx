"use client";

import dynamic from "next/dynamic";

const NoraChat = dynamic(() => import("@/components/ui/NoraChat"), {
  ssr: false,
});

export default function DynamicNoraChat() {
  return <NoraChat />;
}
