"use client";

import { useEffect } from "react";

import { Trouble } from "@/components/Trouble";

export default function ErrorPage({ error }: { error: unknown }) {
  useEffect(() => console.error(error), [error]);
  return <Trouble />;
}
