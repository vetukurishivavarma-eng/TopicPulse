import { getUsage } from "@/lib/account";
import { requireUser } from "@/lib/auth/guard";
import { handleRouteError, jsonOk } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireUser();
    return jsonOk({ user, usage: getUsage(user.id) });
  } catch (error) {
    return handleRouteError(error);
  }
}
