import { SITE_URL } from "@/lib/site";

/** Public by design: search engines fetch it from /indexnow-key.txt to prove we own the host. */
export function getIndexNowKey() {
    return process.env.INDEXNOW_KEY;
}

export function indexNowUrls(changedServerCodes: string[]) {
    if (changedServerCodes.length === 0) return [];
    return [
        SITE_URL,
        `${SITE_URL}/dispatches`,
        ...[...new Set(changedServerCodes)].map(
            (code) => `${SITE_URL}/servers/${code.toLowerCase()}`,
        ),
    ];
}

/**
 * Tells IndexNow engines (Bing, Yandex, Seznam, Naver...) these URLs changed.
 * Never throws: indexing is best-effort and must not fail the poll.
 */
export async function submitIndexNow(urls: string[]) {
    const key = getIndexNowKey();
    if (!key || urls.length === 0) return { submitted: 0, skipped: true };
    try {
        const res = await fetch("https://api.indexnow.org/indexnow", {
            method: "POST",
            headers: { "Content-Type": "application/json; charset=utf-8" },
            body: JSON.stringify({
                host: new URL(SITE_URL).host,
                key,
                keyLocation: `${SITE_URL}/indexnow-key.txt`,
                urlList: urls,
            }),
            signal: AbortSignal.timeout(5000),
        });
        return { submitted: urls.length, status: res.status };
    } catch (error) {
        return {
            submitted: 0,
            error: error instanceof Error ? error.message : "indexnow failed",
        };
    }
}
