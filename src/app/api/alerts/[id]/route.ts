import { requireUser } from "@/lib/auth/guard";
import { getAlertForUser } from "@/lib/alerts/queries";
import { ApiError, handleRouteError, jsonOk } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const alert = getAlertForUser(user.id, id);
    if (!alert) throw new ApiError(404, "NOT_FOUND", "Alert not found.");
    return jsonOk({ alert });
  } catch (error) {
    return handleRouteError(error);
  }
}
