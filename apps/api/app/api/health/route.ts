import { readCalls, readQuota } from "@lib/quota";
import "server-only";

// Never prerendered: the quota changes with every upstream request.
export const dynamic = "force-dynamic";

/**
 * Public status check: the quota upstream last reported and the upstream calls this API made in the
 * last day. Reads the cache only, so it never spends upstream quota. When `remaining` drops by more
 * than `calls.last24Hours` explains, something else is using the same upstream subscription.
 */
export async function GET() {
	const [quota, calls] = await Promise.all([readQuota(), readCalls()]);
	return Response.json({ status: "ok", quota, calls });
}
