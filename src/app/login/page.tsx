import { session, entry } from "@/server/session";
import { SignIn } from "@/features/sign-in";

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ choose?: string }>;
}) {
  const current = await session();
  if (current && !(await searchParams).choose) return entry();
  return <SignIn choose={!!current} />;
}
