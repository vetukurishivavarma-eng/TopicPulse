import { requireUser } from "@/lib/auth/guard";
import { handleRouteError, jsonOk } from "@/lib/http";
import { getVapidKeys } from "@/lib/notify/push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireUser();
    return jsonOk({ publicKey: getVapidKeys().publicKey });
  } catch (error) {
    return handleRouteError(error);
  }
}
