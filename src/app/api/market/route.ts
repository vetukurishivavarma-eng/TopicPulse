import { cacheRemember } from "@/lib/cache";
import { handleRouteError, jsonOk } from "@/lib/http";
import { getQuotesByTopic } from "@/lib/market/quotes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const payload = await cacheRemember("market:snapshot", 20, () => ({
      quotes: getQuotesByTopic(),
      updatedAt: Date.now(),
    }));
    return jsonOk(payload, {
      headers: { "Cache-Control": "public, max-age=15, s-maxage=20, stale-while-revalidate=30" },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
