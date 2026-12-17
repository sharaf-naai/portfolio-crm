"use client";
import { useParams } from "next/navigation";
import { Details } from "@/features/pipeline";

export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <Details section="leads" id={id} key={id} />;
}
