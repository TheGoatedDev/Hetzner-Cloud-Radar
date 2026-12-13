import { type Manifest, manifest, type Snipe } from "hcloud-snipe";
import { z } from "zod";

export const MAX_ACTIVE_SNIPES = 3;
export const MAX_COUNT = 5;

/** Statuses that hold one of a user's MAX_ACTIVE_SNIPES slots. */
export const ACTIVE_STATUSES = ["checking", "watching", "paused"] as const;

const list = z.array(z.string().trim().min(1)).default([]);
const ref = z.union([z.string().trim().min(1), z.number().int().positive()]);

/** What the snipe form sends. `server` mirrors an hcloud-snipe Snipe's server block. */
export const hostedSnipeInput = z.object({
    connectionId: z.string().min(1, "Pick a Hetzner connection."),
    name: z.string().trim(),
    count: z
        .number()
        .int()
        .min(1)
        .max(MAX_COUNT, `At most ${MAX_COUNT} servers per snipe.`),
    target: z
        .array(z.string().trim().toLowerCase())
        .min(1, "Add at least one type and datacentre."),
    dryRun: z.boolean().default(false),
    confirmBilling: z.boolean(),
    server: z.object({
        name: z.string().trim().optional(),
        image: ref,
        ssh_keys: list,
        firewalls: list,
        networks: list,
        placement_group: ref.optional(),
        labels: z.record(z.string(), z.string()).default({}),
        public_net: z
            .object({ enable_ipv4: z.boolean(), enable_ipv6: z.boolean() })
            .default({ enable_ipv4: true, enable_ipv6: true }),
        user_data: z.string().optional(),
    }),
});
export type HostedSnipeInput = z.input<typeof hostedSnipeInput>;

/** Label value naming one Hosted snipe's Claims in the user's project. */
export const manifestName = (snipeId: string) =>
    `radar-${snipeId.replaceAll("-", "").slice(0, 20)}`;

/**
 * Builds the hcloud-snipe Manifest for one Hosted snipe and parses it with hcloud-snipe's own
 * schema, so Radar accepts exactly what the CLI would. Throws a readable message on failure.
 */
export function toManifest(
    snipeId: string,
    snipe: {
        name: string;
        count: number;
        target: string[];
        server: Record<string, unknown>;
    },
): { manifest: Manifest; snipe: Snipe } {
    const server = { ...snipe.server };
    if (server.user_data === "" || server.user_data === undefined)
        delete server.user_data;
    if (server.name === "" || server.name === undefined) delete server.name;
    const result = manifest.safeParse({
        name: manifestName(snipeId),
        snipes: [
            {
                name: snipe.name,
                count: snipe.count,
                target: snipe.target,
                server,
            },
        ],
    });
    if (!result.success) {
        const issue = result.error.issues[0];
        const where = issue?.path.slice(2).join(".");
        throw new Error(
            `${where ? `${where}: ` : ""}${issue?.message ?? "invalid snipe"}`,
        );
    }
    const parsed = result.data;
    return { manifest: parsed, snipe: parsed.snipes[0] as Snipe };
}
