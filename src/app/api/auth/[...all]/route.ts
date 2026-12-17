import { preview } from "@/server/mode";
import { auth } from "@/server/auth";

export function POST(request: Request) {
  if (preview)
    return Response.json(
      { error: { message: "The API is disabled in sample mode." } },
      { status: 503 },
    );
  if (
    !["/api/auth/sign-in/email", "/api/auth/sign-out"].includes(
      new URL(request.url).pathname,
    )
  )
    return new Response(null, { status: 404 });
  return auth().handler(request);
}
