import { SignIn } from "@/features/sign-in";
import { session } from "@/server/session";

export default async function Join() {
  const current = await session();
  return <SignIn join email={current?.user.email} />;
}
