import { SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

// Route handler, not robots.ts: MetadataRoute.Robots can't emit the llms.txt lines.
// robots.txt has no llms.txt directive, so they go in as comments crawlers ignore.
export function GET() {
    const body = [
        "User-Agent: *",
        "Allow: /",
        "Disallow: /api/",
        "Disallow: /unsubscribe",
        "",
        `Host: ${SITE_URL}`,
        `Sitemap: ${SITE_URL}/sitemap.xml`,
        "",
        `# LLMs: ${SITE_URL}/llms.txt`,
        `# LLMs full: ${SITE_URL}/llms-full.txt`,
        "",
    ].join("\n");
    return new Response(body, {
        headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
}
