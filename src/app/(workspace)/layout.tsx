import { redirect } from "next/navigation";
import { preview } from "@/server/mode";
import { sampleViewer } from "@/contracts/access";

import { Shell } from "@/features/shell";

export default async function Workspace({
  children,
}: {
  children: React.ReactNode;
}) {
  if (preview) return <Shell viewer={sampleViewer}>{children}</Shell>;
  const { viewer } = await import("@/server/team");
  const { RequestError } = await import("@/server/core");
  let current;
  try {
    current = await viewer();
  } catch (e) {
    if (e instanceof RequestError)
      redirect(e.status === 401 ? "/login" : "/login?choose=1");
    throw e;
  }
  return <Shell viewer={current}>{children}</Shell>;
}
