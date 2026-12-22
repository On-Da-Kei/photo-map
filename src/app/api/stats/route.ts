import { getSession } from "@/lib/auth/current";
import { countStats } from "@/lib/photos/repo";
import { unauthorized } from "@/lib/photos/validate";

export async function GET() {
  if (!(await getSession())) return unauthorized();
  return Response.json(await countStats());
}
