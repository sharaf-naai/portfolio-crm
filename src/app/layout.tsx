import { connection } from "next/server";
import { preview } from "@/server/mode";
import "@/styles/system.css";
import type { ReactNode } from "react";

export const metadata = { title: "ClientOS" };

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  await connection();
  return (
    <html lang="en" data-preview={preview ? "true" : undefined}>
      <body>{children}</body>
    </html>
  );
}
