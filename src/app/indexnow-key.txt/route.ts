import { getIndexNowKey } from "@/lib/indexnow";

// IndexNow engines fetch this to check the key in each submission is ours.
export function GET() {
    const key = getIndexNowKey();
    if (!key) return new Response("not found", { status: 404 });
    return new Response(key, {
        headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
}
