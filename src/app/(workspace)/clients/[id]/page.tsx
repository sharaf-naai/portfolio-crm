"use client";
import { useParams } from "next/navigation";
import { Details } from "@/features/pipeline";

export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <Details section="clients" id={id} key={id} />;
}
