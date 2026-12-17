import { handle } from "@/server/core";
import { crm } from "@/server/crm";

async function route(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  const create = request.method === "POST" && path.length === 1;
  return handle(
    request,
    (tx, a) => crm(tx, a, request, path),
    create ? 201 : 200,
  );
}
export { route as GET, route as POST, route as PATCH, route as DELETE };
