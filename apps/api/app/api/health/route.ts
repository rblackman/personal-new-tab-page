import { readQuota } from "../../../api/quota";
import "server-only";

// Never prerendered: the quota changes with every upstream request.
export const dynamic = "force-dynamic";

/** Public status check. Reads the cache only, so it never spends upstream quota. */
export async function GET() {
	const quota = await readQuota();
	return Response.json({ status: "ok", quota });
}
