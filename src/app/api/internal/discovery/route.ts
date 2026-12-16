import { getHetznerEnv } from "@/env";
import { discoverServerFamilies } from "@/lib/availability/discovery";
import { revalidateAvailabilityPaths } from "@/lib/availability/revalidate";
import { captureServer } from "@/lib/posthog-server";
import { event } from "@/lib/telemetry/event";

export const maxDuration = 60;

export async function POST(req: Request) {
    event.set({ "app.cron.name": "server_family_discovery" });
    const secret = process.env.CRON_SECRET;
    const auth = req.headers.get("authorization");
    if (secret && auth !== `Bearer ${secret}`) {
        event.set({ "app.error.code": "unauthorized" });
        return new Response("unauthorized", { status: 401 });
    }
    try {
        getHetznerEnv();
    } catch {
        event.set({ "app.error.code": "missing_hetzner_token" });
        return Response.json(
            { error: "missing HETZNER_API_TOKEN" },
            { status: 500 },
        );
    }

    try {
        const result = await discoverServerFamilies();
        event.set({
            "app.discovery.discovered_count": result.discovered.length,
            "app.discovery.unknown_family_count": result.unknownFamilies.length,
        });

        if (result.discovered.length > 0) {
            await captureServer("server_families_discovered", {
                families: result.discovered,
            });
            revalidateAvailabilityPaths();
        }

        return Response.json(result);
    } catch (error) {
        await captureServer("server_family_discovery_failed", {
            error: error instanceof Error ? error.message : "discovery threw",
        });
        throw error;
    }
}

// Vercel Cron invokes with GET + `Authorization: Bearer $CRON_SECRET`.
export const GET = POST;
