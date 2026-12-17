"use client";
import { Suspense } from "react";
import { Directory } from "@/features/pipeline";
import { Skeleton } from "@/components/ui";

export default function Page() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Directory section="clients" />
    </Suspense>
  );
}
