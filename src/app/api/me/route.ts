import { respond } from "@/server/core";
import { viewer } from "@/server/team";

export function GET(request: Request) {
  return respond(request, viewer);
}
